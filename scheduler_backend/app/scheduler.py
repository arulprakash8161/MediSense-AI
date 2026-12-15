import asyncio
from datetime import date, datetime, time, timedelta, timezone
import logging
import re
from typing import Any, Callable
from uuid import uuid4
from zoneinfo import ZoneInfo

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from apscheduler.triggers.interval import IntervalTrigger
from supabase import Client

from app.config import Settings, get_settings
from app.twilio_service import build_medication_alert_message, send_whatsapp_message

logger = logging.getLogger("medisense.scheduler")

DEFAULT_MEAL_TIMES: dict[str, time] = {
    "morning": time(7, 30),
    "afternoon": time(12, 0),
    "night": time(19, 0),
}

# Final caretaker escalation rule: 3 unanswered reminders + final confirmation grace period.
MIN_CARETAKER_ALERT_THRESHOLD = 3
DEMO_STEP_SECONDS = 25

_scheduler: AsyncIOScheduler | None = None
_in_flight_dose_alerts: set[str] = set()
_active_demo_tasks: dict[str, asyncio.Task] = {}


def unwrap_one(value: Any) -> dict[str, Any] | None:
    """Safely normalize a PostgREST many-to-one embedded object."""
    if isinstance(value, list):
        return value[0] if value else None
    if isinstance(value, dict):
        return value
    return None


def parse_utc_timestamp(value: str | datetime | None) -> datetime | None:
    """Parse an ISO-8601 timestamp string from Supabase into a UTC-aware datetime."""
    if value is None:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    normalized = value.strip().replace("Z", "+00:00")
    normalized = re.sub(
        r"\.(\d+)(?=[+-]\d{2}:\d{2}|$)",
        lambda m: "." + m.group(1)[:6].ljust(6, "0"),
        normalized,
    )
    dt = datetime.fromisoformat(normalized)
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def parse_time_str(value: str | time | None, fallback: time) -> time:
    """Parse HH:MM or HH:MM:SS string into a time object."""
    if value is None:
        return fallback
    if isinstance(value, time):
        return value
    parts = [int(p) for p in str(value).split(":")]
    hour = parts[0] if len(parts) > 0 else fallback.hour
    minute = parts[1] if len(parts) > 1 else fallback.minute
    second = parts[2] if len(parts) > 2 else 0
    return time(hour, minute, second)


def normalize_time_str(value: str) -> str:
    """Normalize HH:MM or HH:MM:SS into HH:MM:SS for Postgres TIME."""
    parts = value.strip().split(":")
    if len(parts) == 2:
        return f"{parts[0].zfill(2)}:{parts[1].zfill(2)}:00"
    if len(parts) == 3:
        return f"{parts[0].zfill(2)}:{parts[1].zfill(2)}:{parts[2].zfill(2)}"
    return value


def resolve_timezone(tz_name: str | None) -> ZoneInfo:
    """Resolve a timezone string safely, falling back to configured default."""
    default_tz = get_settings().default_timezone
    try:
        return ZoneInfo(tz_name or default_tz)
    except Exception:
        return ZoneInfo(default_tz)


def get_patient_meal_time(patient: dict[str, Any], meal_slot: str) -> time:
    """Return personalized TIME for a meal_slot from patient profile."""
    col_map = {
        "morning": "morning_time",
        "afternoon": "afternoon_time",
        "night": "night_time",
    }
    fallback = DEFAULT_MEAL_TIMES[meal_slot]
    return parse_time_str(patient.get(col_map[meal_slot]), fallback)


def compute_dose_window_duration(patient: dict[str, Any]) -> timedelta:
    """
    Compute a window wide enough to allow all 3 reminders (interval = 30m default)
    plus the final confirmation grace period before expiry.
    """
    interval_mins = int(patient.get("reminder_interval_minutes") or 30)
    return timedelta(minutes=max(120, interval_mins * MIN_CARETAKER_ALERT_THRESHOLD + 30))


def compute_personalized_window_utc(
    local_date: date,
    meal_slot: str,
    patient: dict[str, Any],
) -> tuple[datetime, datetime]:
    """
    Compute UTC scheduled_time and window_end_time using the patient's personalized
    morning_time / afternoon_time / night_time and timezone.
    """
    tz = resolve_timezone(patient.get("timezone"))
    meal_t = get_patient_meal_time(patient, meal_slot)
    local_start = datetime.combine(local_date, meal_t, tzinfo=tz)
    local_end = local_start + compute_dose_window_duration(patient)
    return local_start.astimezone(timezone.utc), local_end.astimezone(timezone.utc)


def generate_daily_doses(client: Client, patient_id: str | None = None) -> int:
    """
    Idempotently generate today's medication_doses for active & approved medications
    belonging to active prescriptions and active schedules within [start_date, end_date].
    """
    now_utc = datetime.now(timezone.utc)

    query = (
        client.table("medication_schedules")
        .select(
            "id, patient_id, medicine_id, meal_slot, food_relation, start_date, end_date, is_active, "
            "patients(id, timezone, morning_time, afternoon_time, night_time, reminder_interval_minutes, reminder_threshold), "
            "medications(id, is_active, is_approved, prescription_id, prescriptions(id, status))"
        )
        .eq("is_active", True)
    )
    if patient_id is not None:
        query = query.eq("patient_id", str(patient_id))

    schedules = query.execute().data or []

    dose_rows: list[dict[str, Any]] = []
    for row in schedules:
        patient = unwrap_one(row.get("patients"))
        med = unwrap_one(row.get("medications"))
        if not patient or not med:
            continue

        if not med.get("is_active") or not med.get("is_approved"):
            continue
        rx = unwrap_one(med.get("prescriptions"))
        if rx is not None and rx.get("status") != "active":
            continue

        tz = resolve_timezone(patient.get("timezone"))
        local_today = now_utc.astimezone(tz).date()
        start_date = date.fromisoformat(row["start_date"])
        end_date = date.fromisoformat(row["end_date"]) if row.get("end_date") else None

        if local_today < start_date:
            continue
        if end_date is not None and local_today > end_date:
            continue

        scheduled_utc, window_end_utc = compute_personalized_window_utc(
            local_today, row["meal_slot"], patient
        )

        dose_rows.append(
            {
                "patient_id": row["patient_id"],
                "medicine_id": row["medicine_id"],
                "schedule_id": row["id"],
                "scheduled_date": local_today.isoformat(),
                "meal_slot": row["meal_slot"],
                "food_relation": row["food_relation"],
                "scheduled_time": scheduled_utc.isoformat(),
                "window_end_time": window_end_utc.isoformat(),
                "depends_on_before_food": False,
                "reminder_count": 0,
                "reminder_threshold": MIN_CARETAKER_ALERT_THRESHOLD,
                "status": "upcoming",
            }
        )

    if not dose_rows:
        logger.info("Idempotent daily dose generation complete: 0 eligible schedules.")
        return 0

    result = (
        client.table("medication_doses")
        .upsert(
            dose_rows,
            on_conflict="patient_id,medicine_id,scheduled_date,meal_slot,food_relation",
            ignore_duplicates=True,
        )
        .execute()
    )
    inserted_count = len(result.data or [])
    logger.info("Idempotent daily dose generation complete: %d new doses inserted.", inserted_count)
    return inserted_count


def sync_patient_upcoming_doses(client: Client, patient: dict[str, Any]) -> None:
    """
    When a patient updates their profile (timings), update today's untriggered doses
    to match the new personalized meal schedule and threshold.
    """
    now_utc = datetime.now(timezone.utc)
    tz = resolve_timezone(patient.get("timezone"))
    local_today = now_utc.astimezone(tz).date()

    doses = (
        client.table("medication_doses")
        .select("id, meal_slot, status, unlocked_at")
        .eq("patient_id", str(patient["id"]))
        .eq("scheduled_date", local_today.isoformat())
        .in_("status", ["upcoming", "waiting_before_food"])
        .execute()
        .data
        or []
    )

    for d in doses:
        update_payload: dict[str, Any] = {
            "reminder_threshold": MIN_CARETAKER_ALERT_THRESHOLD,
        }
        if d.get("unlocked_at") is None:
            scheduled_utc, window_end_utc = compute_personalized_window_utc(
                local_today, d["meal_slot"], patient
            )
            update_payload["scheduled_time"] = scheduled_utc.isoformat()
            update_payload["window_end_time"] = window_end_utc.isoformat()

        client.table("medication_doses").update(update_payload).eq("id", d["id"]).execute()


def format_scheduled_time_local(scheduled_iso: str, tz_name: str | None) -> str:
    dt = parse_utc_timestamp(scheduled_iso)
    if not dt:
        return str(scheduled_iso)
    local_dt = dt.astimezone(resolve_timezone(tz_name))
    return local_dt.strftime("%I:%M %p (%d %b)").lstrip("0")


def dispatch_caregiver_alert_for_dose(
    client: Client,
    dose_id: str,
    *,
    settings: Settings | None = None,
    transport_sender: Callable[..., dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """
    Immediately recheck Supabase confirmation status and duplicate guards for a dose,
    then send at most ONE Twilio WhatsApp alert to the registered caretaker number and
    record the outcome in notification_logs.
    """
    dose_key = str(dose_id)
    if dose_key in _in_flight_dose_alerts:
        return {"sent": False, "reason": "send_in_flight"}

    _in_flight_dose_alerts.add(dose_key)
    try:
        rows = (
            client.table("medication_doses")
            .select(
                "id, patient_id, medicine_id, scheduled_time, reminder_count, reminder_threshold, "
                "status, caretaker_alert_triggered, "
                "patients(name, caretaker_number, timezone), "
                "medications(medicine_name_written)"
            )
            .eq("id", dose_key)
            .limit(1)
            .execute()
            .data
            or []
        )
        if not rows:
            return {"sent": False, "reason": "dose_not_found"}

        dose = rows[0]
        if dose["status"] == "confirmed":
            return {"sent": False, "reason": "already_confirmed"}
        if dose["status"] not in ("due", "awaiting_confirmation"):
            return {"sent": False, "reason": f"status_{dose['status']}"}
        if dose.get("caretaker_alert_triggered"):
            return {"sent": False, "reason": "duplicate_alert_prevented"}
        if int(dose.get("reminder_count") or 0) < MIN_CARETAKER_ALERT_THRESHOLD:
            return {"sent": False, "reason": "threshold_not_reached"}

        existing_logs = (
            client.table("notification_logs")
            .select("id, delivery_status")
            .eq("dose_id", dose_key)
            .limit(1)
            .execute()
            .data
            or []
        )
        if existing_logs and existing_logs[0].get("delivery_status") in ("sent", "failed"):
            client.table("medication_doses").update({"caretaker_alert_triggered": True}).eq("id", dose_key).execute()
            return {"sent": False, "reason": "duplicate_alert_prevented"}

        patient = unwrap_one(dose.get("patients")) or {}
        med = unwrap_one(dose.get("medications")) or {}
        patient_name = patient.get("name") or "Patient"
        medicine_name = med.get("medicine_name_written") or "Medication"
        caretaker_number = str(patient.get("caretaker_number") or "").strip()
        if not caretaker_number:
            raise RuntimeError(f"Registered caretaker_number missing for patient {dose['patient_id']}")

        sched_display = format_scheduled_time_local(
            dose["scheduled_time"], patient.get("timezone")
        )
        body = build_medication_alert_message(
            patient_name=patient_name,
            medicine_name=medicine_name,
            scheduled_time_display=sched_display,
        )

        # Acquire DB-level pending_dispatch row before calling Twilio so concurrent workers cannot double-send
        log_row = {
            "patient_id": dose["patient_id"],
            "dose_id": dose_key,
            "medicine_id": dose["medicine_id"],
            "caretaker_number": caretaker_number,
            "patient_name": patient_name,
            "medicine_name": medicine_name,
            "scheduled_time": dose["scheduled_time"],
            "reminder_count": max(MIN_CARETAKER_ALERT_THRESHOLD, int(dose.get("reminder_count") or 3)),
            "delivery_status": "pending_dispatch",
        }
        client.table("notification_logs").upsert(
            log_row,
            on_conflict="dose_id",
            ignore_duplicates=False,
        ).execute()

        # Final synchronous recheck right before hitting external Twilio API
        recheck = (
            client.table("medication_doses")
            .select("status, caretaker_alert_triggered")
            .eq("id", dose_key)
            .limit(1)
            .execute()
            .data
            or []
        )
        if not recheck or recheck[0]["status"] == "confirmed" or recheck[0].get("caretaker_alert_triggered"):
            return {"sent": False, "reason": "confirmed_or_triggered_before_send"}

        delivery_status = "failed"
        send_meta: dict[str, Any] = {}
        try:
            send_meta = send_whatsapp_message(
                to_number=caretaker_number,
                body=body,
                settings=settings,
                transport_sender=transport_sender,
            )
            delivery_status = send_meta.get("delivery_status", "sent")
        except Exception as exc:
            logger.error("Twilio WhatsApp alert failed for dose_id=%s: %s", dose_key, exc)
            send_meta = {"error": str(exc)}

        client.table("notification_logs").update({"delivery_status": delivery_status}).eq("dose_id", dose_key).execute()
        client.table("medication_doses").update({"caretaker_alert_triggered": True}).eq("id", dose_key).execute()

        return {
            "sent": delivery_status == "sent",
            "delivery_status": delivery_status,
            **send_meta,
        }
    finally:
        _in_flight_dose_alerts.discard(dose_key)


def trigger_caregiver_alerts_if_needed(
    client: Client,
    dose_ids: list[str] | None = None,
    *,
    bypass_grace: bool = False,
    settings: Settings | None = None,
    transport_sender: Callable[..., dict[str, Any]] | None = None,
) -> int:
    """
    Dispatch Twilio WhatsApp alerts for unconfirmed doses that have reached 3 reminders
    and completed their confirmation grace period (or bypass_grace=True for explicit dev escalation).
    """
    now_utc = datetime.now(timezone.utc)
    query = (
        client.table("medication_doses")
        .select(
            "id, reminder_count, reminder_threshold, last_reminded_at, "
            "status, caretaker_alert_triggered, patients(reminder_interval_minutes)"
        )
        .in_("status", ["due", "awaiting_confirmation"])
        .eq("caretaker_alert_triggered", False)
    )
    if dose_ids is not None:
        if not dose_ids:
            return 0
        query = query.in_("id", dose_ids)

    candidates = query.execute().data or []
    sent_count = 0

    for d in candidates:
        if int(d.get("reminder_count") or 0) < MIN_CARETAKER_ALERT_THRESHOLD:
            continue

        if not bypass_grace:
            patient = unwrap_one(d.get("patients")) or {}
            interval_mins = int(patient.get("reminder_interval_minutes") or 30)
            last_reminded = parse_utc_timestamp(d.get("last_reminded_at"))
            if not last_reminded or (now_utc - last_reminded) < timedelta(minutes=interval_mins):
                continue

        res = dispatch_caregiver_alert_for_dose(
            client,
            d["id"],
            settings=settings,
            transport_sender=transport_sender,
        )
        if res.get("sent"):
            sent_count += 1

    return sent_count


def cancel_demo_task(dose_id: str) -> None:
    task = _active_demo_tasks.pop(str(dose_id), None)
    if task and not task.done():
        task.cancel()


async def run_demo_escalation_loop(
    client: Client,
    dose_id: str,
    step_seconds: int = DEMO_STEP_SECONDS,
) -> None:
    """
    Hackathon 75-second Demo Mode loop:
      - 0s:  Reminder #1 already active
      - 25s: Reminder #2 (if unconfirmed)
      - 50s: Reminder #3 (if unconfirmed)
      - 75s: Recheck DB; send Twilio WhatsApp alert if still unconfirmed
    """
    dose_key = str(dose_id)
    try:
        # 25s -> Reminder #2, then 50s -> Reminder #3
        for next_count in (2, 3):
            await asyncio.sleep(step_seconds)
            check = (
                client.table("medication_doses")
                .select("status")
                .eq("id", dose_key)
                .limit(1)
                .execute()
                .data
                or []
            )
            if not check or check[0]["status"] not in ("due", "awaiting_confirmation"):
                logger.info("Demo loop stopped early for dose_id=%s (confirmed/inactive).", dose_key)
                return
            now_iso = datetime.now(timezone.utc).isoformat()
            client.table("medication_doses").update(
                {
                    "status": "awaiting_confirmation",
                    "reminder_count": next_count,
                    "last_reminded_at": now_iso,
                }
            ).eq("id", dose_key).execute()
            logger.info("Demo reminder #%d/3 sent for dose_id=%s.", next_count, dose_key)

        # 75s -> Final confirmation grace window elapsed -> Escalate via Twilio if still unconfirmed
        await asyncio.sleep(step_seconds)
        res = dispatch_caregiver_alert_for_dose(client, dose_key)
        logger.info("Demo 75s escalation outcome for dose_id=%s: %s", dose_key, res)
    except asyncio.CancelledError:
        logger.info("Demo task cancelled for dose_id=%s.", dose_key)
    except Exception as exc:
        logger.exception("Demo escalation loop error for dose_id=%s: %s", dose_key, exc)
    finally:
        if _active_demo_tasks.get(dose_key) is asyncio.current_task():
            _active_demo_tasks.pop(dose_key, None)


def start_demo_escalation_task(
    client: Client,
    dose_id: str,
    step_seconds: int = DEMO_STEP_SECONDS,
) -> None:
    dose_key = str(dose_id)
    cancel_demo_task(dose_key)
    loop = asyncio.get_running_loop()
    _active_demo_tasks[dose_key] = loop.create_task(
        run_demo_escalation_loop(client, dose_key, step_seconds=step_seconds)
    )


def ensure_demo_dose_for_patient(client: Client, patient: dict[str, Any], meal_slot: str) -> str:
    """
    Return today's active/upcoming dose_id for the patient in `meal_slot`, or provision
    a single clean synthetic demo medication + schedule + dose if none exist yet.
    """
    tz = resolve_timezone(patient.get("timezone"))
    local_today = datetime.now(timezone.utc).astimezone(tz).date()
    today_str = local_today.isoformat()
    patient_id = str(patient["id"])

    generate_daily_doses(client, patient_id=patient_id)

    existing = (
        client.table("medication_doses")
        .select("id, meal_slot, medications(medicine_name_written)")
        .eq("patient_id", patient_id)
        .eq("scheduled_date", today_str)
        .execute()
        .data
        or []
    )
    if existing:
        matching = [d for d in existing if d.get("meal_slot") == meal_slot]
        return str((matching[0] if matching else existing[0])["id"])

    # Provision one clean synthetic demo tablet for this patient so Demo Mode always works
    rx_id = str(uuid4())
    med_id = str(uuid4())
    sched_id = str(uuid4())
    dose_id = str(uuid4())
    now_utc = datetime.now(timezone.utc)
    now_iso = now_utc.isoformat()

    client.table("prescriptions").insert(
        {
            "id": rx_id,
            "patient_id": patient_id,
            "status": "active",
            "uploaded_at": now_iso,
        }
    ).execute()

    client.table("medications").insert(
        {
            "id": med_id,
            "patient_id": patient_id,
            "prescription_id": rx_id,
            "sort_order": 0,
            "medicine_name_written": "Paracetamol 500mg (Demo)",
            "strength": "500 mg",
            "dosage_quantity": 1,
            "dosage_unit": "tablet",
            "dosage": "1 tablet",
            "route_of_administration": "oral",
            "duration_days": 1,
            "before_food": False,
            "after_food": True,
            "with_food": False,
            "food_instruction": "after_food",
            "breakfast_timing": True,
            "lunch_timing": False,
            "dinner_timing": False,
            "packaging_image_url": "/images/med-tablet-pack.svg",
            "ai_extracted_snapshot": {"medicine_type": "tablet", "food_instruction": "after_food"},
            "is_active": True,
            "is_approved": True,
            "pharmacist_edited": True,
        }
    ).execute()

    client.table("medication_schedules").insert(
        {
            "id": sched_id,
            "patient_id": patient_id,
            "medicine_id": med_id,
            "meal_slot": meal_slot,
            "food_relation": "after_food",
            "start_date": today_str,
            "end_date": today_str,
            "is_active": True,
        }
    ).execute()

    client.table("medication_doses").insert(
        {
            "id": dose_id,
            "patient_id": patient_id,
            "medicine_id": med_id,
            "schedule_id": sched_id,
            "scheduled_date": today_str,
            "meal_slot": meal_slot,
            "food_relation": "after_food",
            "scheduled_time": now_iso,
            "window_end_time": (now_utc + timedelta(minutes=15)).isoformat(),
            "depends_on_before_food": False,
            "reminder_count": 1,
            "reminder_threshold": MIN_CARETAKER_ALERT_THRESHOLD,
            "status": "awaiting_confirmation",
        }
    ).execute()

    return dose_id


def evaluate_reminders(client: Client) -> None:
    """
    1-minute scheduler tick (Normal Real-Time Mode — 30-min interval):
      1. Mark expired unconfirmed doses past window_end_time as 'unconfirmed'.
      2. Transition 'upcoming' doses inside their window to 'awaiting_confirmation' (reminder_count = 1).
      3. Increment reminder_count spaced by patients.reminder_interval_minutes up to 3.
      4. After 3 unanswered reminders + final grace period, send Twilio WhatsApp alert once.
    """
    now_utc = datetime.now(timezone.utc)
    now_iso = now_utc.isoformat()

    active_doses = (
        client.table("medication_doses")
        .select(
            "id, status, scheduled_time, window_end_time, reminder_count, reminder_threshold, "
            "last_reminded_at, patients(reminder_interval_minutes)"
        )
        .in_("status", ["upcoming", "due", "awaiting_confirmation"])
        .execute()
        .data
        or []
    )

    expired_ids: list[str] = []
    start_window_ids: list[str] = []
    repeat_doses: list[tuple[str, int]] = []

    for d in active_doses:
        # Skip doses currently managed by a live fast demo loop
        if str(d["id"]) in _active_demo_tasks:
            continue

        patient = unwrap_one(d.get("patients")) or {}
        interval_mins = int(patient.get("reminder_interval_minutes") or 30)
        repeat_delta = timedelta(minutes=interval_mins)

        scheduled_time = parse_utc_timestamp(d["scheduled_time"])
        window_end_time = parse_utc_timestamp(d["window_end_time"])
        last_reminded_at = parse_utc_timestamp(d.get("last_reminded_at"))
        status = d["status"]
        current_count = int(d.get("reminder_count") or 0)

        if window_end_time and window_end_time < now_utc:
            expired_ids.append(d["id"])
            continue

        if scheduled_time and window_end_time and scheduled_time <= now_utc <= window_end_time:
            if status == "upcoming":
                start_window_ids.append(d["id"])
            elif status in ("due", "awaiting_confirmation"):
                if (
                    current_count < MIN_CARETAKER_ALERT_THRESHOLD
                    and last_reminded_at is not None
                    and (now_utc - last_reminded_at) >= repeat_delta
                ):
                    repeat_doses.append((d["id"], current_count + 1))

    if expired_ids:
        client.table("medication_doses").update({"status": "unconfirmed"}).in_(
            "id", expired_ids
        ).execute()

    if start_window_ids:
        client.table("medication_doses").update(
            {
                "status": "awaiting_confirmation",
                "reminder_count": 1,
                "reminder_threshold": MIN_CARETAKER_ALERT_THRESHOLD,
                "last_reminded_at": now_iso,
            }
        ).in_("id", start_window_ids).execute()

    for dose_id, next_count in repeat_doses:
        client.table("medication_doses").update(
            {
                "status": "awaiting_confirmation",
                "reminder_count": next_count,
                "last_reminded_at": now_iso,
            }
        ).eq("id", dose_id).execute()

    sent_alerts = trigger_caregiver_alerts_if_needed(client)
    if sent_alerts > 0:
        logger.info("Dispatched %d Twilio caregiver WhatsApp alerts.", sent_alerts)


def start_scheduler(client: Client) -> AsyncIOScheduler:
    """Start APScheduler with Asia/Kolkata timezone for daily generation & 1-min evaluation."""
    global _scheduler
    if _scheduler is not None and _scheduler.running:
        return _scheduler

    tz = resolve_timezone(None)
    scheduler = AsyncIOScheduler(timezone=tz)

    scheduler.add_job(
        generate_daily_doses,
        trigger=CronTrigger(hour=0, minute=5, timezone=tz),
        args=[client],
        id="daily_dose_generation",
        replace_existing=True,
        coalesce=True,
        max_instances=1,
    )

    scheduler.add_job(
        evaluate_reminders,
        trigger=IntervalTrigger(minutes=1, timezone=tz),
        args=[client],
        id="reminder_evaluation",
        replace_existing=True,
        coalesce=True,
        max_instances=1,
    )

    scheduler.start()
    _scheduler = scheduler
    logger.info("APScheduler started in timezone %s.", tz.key)
    return scheduler


def stop_scheduler() -> None:
    """Stop APScheduler and cancel any running hackathon demo timers cleanly."""
    global _scheduler
    for dose_id in list(_active_demo_tasks.keys()):
        cancel_demo_task(dose_id)
    if _scheduler is not None and _scheduler.running:
        _scheduler.shutdown(wait=False)
        _scheduler = None
        logger.info("APScheduler stopped.")
