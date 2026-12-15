from datetime import datetime, timedelta, timezone
import random
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from app.auth import (
    AuthUser,
    get_current_user,
    map_language_to_db,
    require_patient_or_pharmacist,
    require_pharmacist,
)
from app.database import get_supabase_client
from app.scheduler import (
    MIN_CARETAKER_ALERT_THRESHOLD,
    cancel_demo_task,
    compute_dose_window_duration,
    ensure_demo_dose_for_patient,
    generate_daily_doses,
    normalize_time_str,
    parse_utc_timestamp,
    resolve_timezone,
    start_demo_escalation_task,
    sync_patient_upcoming_doses,
    trigger_caregiver_alerts_if_needed,
    unwrap_one,
)
from app.twilio_service import get_twilio_config_status
from app.schemas import (
    ActiveReminderResponse,
    ConfirmReminderRequest,
    ConfirmReminderResponse,
    DevTriggerRequest,
    DevTriggerResponse,
    MedicineReminderItem,
    NotificationLogItem,
    PatientHistoryItem,
    PatientPreferencesPatchRequest,
    PatientProfile,
    PatientUpdateRequest,
    SampleAssetItem,
    SplitReminderGroup,
    UpcomingAfterFood,
)

router = APIRouter(prefix="/api", tags=["reminders"])

PATIENT_SELECT_COLS = (
    "id, name, age, phone_number, preferred_language, caretaker_number, "
    "family_contact_number, ambulance_contact_number, timezone, "
    "morning_time, afternoon_time, night_time, reminder_interval_minutes, reminder_threshold"
)


def _format_patient(row: dict) -> PatientProfile:
    return PatientProfile(
        id=row["id"],
        name=row["name"],
        age=row.get("age"),
        phone_number=row["phone_number"],
        preferred_language=row["preferred_language"],
        caretaker_number=row["caretaker_number"],
        family_contact_number=row.get("family_contact_number"),
        ambulance_contact_number=row.get("ambulance_contact_number"),
        timezone=row["timezone"],
        morning_time=str(row.get("morning_time") or "07:30:00")[:5],
        afternoon_time=str(row.get("afternoon_time") or "12:00:00")[:5],
        night_time=str(row.get("night_time") or "19:00:00")[:5],
        reminder_interval_minutes=row["reminder_interval_minutes"],
        reminder_threshold=MIN_CARETAKER_ALERT_THRESHOLD,
    )


def _infer_medicine_type(med: dict) -> str | None:
    snapshot = med.get("ai_extracted_snapshot")
    if isinstance(snapshot, dict) and snapshot.get("medicine_type"):
        return str(snapshot["medicine_type"]).lower()
    unit = (med.get("dosage_unit") or "").strip().lower()
    if unit in ("tablet", "tablets", "tab", "tabs", "pill", "pills"):
        return "tablet"
    if unit in ("ml", "milliliter", "milliliters", "tsp", "teaspoon", "spoon", "tonic", "syrup"):
        return "tonic"
    if unit in ("capsule", "capsules", "cap", "caps"):
        return "capsule"
    if unit in ("drop", "drops"):
        return "drops"
    return None


def _pick_sample_assets(client, meal_slot: str) -> tuple[SampleAssetItem | None, SampleAssetItem | None]:
    assets = (
        client.table("sample_assets")
        .select("id, asset_type, meal_slot, label, image_url")
        .in_("asset_type", ["tablet", "food"])
        .execute()
        .data
        or []
    )
    tablets = [a for a in assets if a["asset_type"] == "tablet"]
    slot_foods = [a for a in assets if a["asset_type"] == "food" and a["meal_slot"] == meal_slot]
    any_foods = [a for a in assets if a["asset_type"] == "food" and a["meal_slot"] == "any"]

    chosen_tablet = random.choice(tablets) if tablets else None
    food_pool = slot_foods if slot_foods else (any_foods or [a for a in assets if a["asset_type"] == "food"])
    chosen_food = random.choice(food_pool) if food_pool else None

    return (
        SampleAssetItem(**chosen_tablet) if chosen_tablet else None,
        SampleAssetItem(**chosen_food) if chosen_food else None,
    )


def _build_split_group(client, rows: list[dict], food_stage: str, default_threshold: int) -> SplitReminderGroup | None:
    if not rows:
        return None
    rows.sort(
        key=lambda r: (
            parse_utc_timestamp(r.get("last_reminded_at")) or datetime.min.replace(tzinfo=timezone.utc),
            parse_utc_timestamp(r["scheduled_time"]) or datetime.min.replace(tzinfo=timezone.utc),
        ),
        reverse=True,
    )
    meal_slot = rows[0]["meal_slot"]
    slot_rows = [r for r in rows if r["meal_slot"] == meal_slot]
    slot_rows.sort(
        key=lambda r: (unwrap_one(r.get("medications")) or {}).get("medicine_name_written", "")
    )

    medicines: list[MedicineReminderItem] = []
    dose_ids: list[UUID] = []
    max_count = 0
    threshold = MIN_CARETAKER_ALERT_THRESHOLD
    alert_triggered = False

    for r in slot_rows:
        med = unwrap_one(r.get("medications")) or {}
        qty = med.get("dosage_quantity")
        snapshot = med.get("ai_extracted_snapshot") or {}
        resolved_food = snapshot.get("food_instruction") or med.get("food_instruction") or r["food_relation"]
        medicines.append(
            MedicineReminderItem(
                dose_id=r["id"],
                medicine_id=r["medicine_id"],
                medicine_name_written=med.get("medicine_name_written", "Medicine"),
                brand_name=med.get("brand_name"),
                generic_name=med.get("generic_name"),
                strength=med.get("strength"),
                medicine_type=_infer_medicine_type(med),
                packaging_image_url=med.get("packaging_image_url") or "",
                dosage_quantity=float(qty) if qty is not None else None,
                dosage_unit=med.get("dosage_unit"),
                route_of_administration=med.get("route_of_administration"),
                scheduled_time=r.get("scheduled_time"),
                other_time_instructions=med.get("other_time_instructions"),
                additional_instructions=med.get("additional_instructions"),
                reminder_count=r["reminder_count"],
                status=r["status"],
                food_relation=resolved_food,
            )
        )
        dose_ids.append(r["id"])
        max_count = max(max_count, int(r["reminder_count"] or 0))
        threshold = MIN_CARETAKER_ALERT_THRESHOLD
        alert_triggered = alert_triggered or bool(r.get("caretaker_alert_triggered"))

    tablet_asset, food_asset = _pick_sample_assets(client, meal_slot)

    return SplitReminderGroup(
        meal_slot=meal_slot,
        food_stage=food_stage,
        medicines=medicines,
        sample_tablet_image=tablet_asset,
        food_image=food_asset,
        dose_ids=dose_ids,
        max_reminder_count=max_count,
        reminder_threshold=threshold,
        caretaker_alert_triggered=alert_triggered,
    )


@router.get("/health")
def health_check():
    client = get_supabase_client()
    client.table("patients").select("id").limit(1).execute()
    return {
        "status": "ok",
        "service": "medisense-patient-scheduler",
        "data_mode": "supabase",
        "twilio": get_twilio_config_status(),
    }


@router.get("/patients", response_model=list[PatientProfile])
def list_patients(_user: AuthUser = Depends(require_pharmacist)):
    client = get_supabase_client()
    rows = client.table("patients").select(PATIENT_SELECT_COLS).order("created_at").execute().data or []
    return [_format_patient(r) for r in rows]


@router.get("/patients/{patient_id}", response_model=PatientProfile)
def get_patient(
    patient_id: UUID,
    _user: AuthUser = Depends(require_patient_or_pharmacist),
):
    client = get_supabase_client()
    rows = (
        client.table("patients")
        .select(PATIENT_SELECT_COLS)
        .eq("id", str(patient_id))
        .limit(1)
        .execute()
        .data
        or []
    )
    if not rows:
        raise HTTPException(status_code=404, detail="Patient not found")
    return _format_patient(rows[0])


@router.get("/patients/{patient_id}/contacts")
def get_patient_contacts(
    patient_id: UUID,
    _user: AuthUser = Depends(require_patient_or_pharmacist),
):
    client = get_supabase_client()
    rows = (
        client.table("patients")
        .select("id, caretaker_number, family_contact_number, ambulance_contact_number")
        .eq("id", str(patient_id))
        .limit(1)
        .execute()
        .data
        or []
    )
    if not rows:
        raise HTTPException(status_code=404, detail="Patient not found")
    p = rows[0]
    return {
        "contacts": {
            "patient_id": p["id"],
            "caregiver": {
                "name": "Caretaker",
                "phone": p.get("caretaker_number") or "",
                "available": BooleanString(p.get("caretaker_number")),
            },
            "family": {
                "name": "Family",
                "phone": p.get("family_contact_number") or "",
                "available": BooleanString(p.get("family_contact_number")),
            },
            "ambulance": {
                "name": "Emergency Ambulance",
                "phone": p.get("ambulance_contact_number") or "108",
                "available": BooleanString(p.get("ambulance_contact_number") or "108"),
            },
        }
    }


def BooleanString(val: str | None) -> bool:
    return bool(val and str(val).strip())


@router.put("/patients/{patient_id}", response_model=PatientProfile)
def update_patient(
    patient_id: UUID,
    payload: PatientUpdateRequest,
    _user: AuthUser = Depends(require_patient_or_pharmacist),
):
    client = get_supabase_client()
    resolve_timezone(payload.timezone)

    update_data = {
        "name": payload.name.strip(),
        "age": payload.age,
        "phone_number": payload.phone_number.strip(),
        "preferred_language": map_language_to_db(payload.preferred_language),
        "caretaker_number": payload.caretaker_number.strip(),
        "family_contact_number": payload.family_contact_number.strip() if payload.family_contact_number else None,
        "ambulance_contact_number": payload.ambulance_contact_number.strip() if payload.ambulance_contact_number else None,
        "timezone": payload.timezone,
        "morning_time": normalize_time_str(payload.morning_time),
        "afternoon_time": normalize_time_str(payload.afternoon_time),
        "night_time": normalize_time_str(payload.night_time),
        "reminder_interval_minutes": payload.reminder_interval_minutes,
        "reminder_threshold": max(MIN_CARETAKER_ALERT_THRESHOLD, payload.reminder_threshold),
    }

    updated = (
        client.table("patients")
        .update(update_data)
        .eq("id", str(patient_id))
        .execute()
        .data
        or []
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Patient not found")

    patient_row = updated[0]
    sync_patient_upcoming_doses(client, patient_row)
    return _format_patient(patient_row)


@router.patch("/patients/{patient_id}/preferences")
def patch_patient_preferences(
    patient_id: UUID,
    payload: PatientPreferencesPatchRequest,
    _user: AuthUser = Depends(require_patient_or_pharmacist),
):
    client = get_supabase_client()
    update_data: dict = {}

    if payload.preferred_language is not None:
        update_data["preferred_language"] = map_language_to_db(payload.preferred_language)
    if payload.name is not None:
        update_data["name"] = payload.name.strip()
    if payload.age is not None:
        update_data["age"] = payload.age
    if payload.caretaker_number is not None:
        update_data["caretaker_number"] = payload.caretaker_number.strip()
    if payload.family_contact_number is not None:
        update_data["family_contact_number"] = payload.family_contact_number.strip() or None
    if payload.ambulance_contact_number is not None:
        update_data["ambulance_contact_number"] = payload.ambulance_contact_number.strip() or None
    if payload.morning_time is not None:
        update_data["morning_time"] = normalize_time_str(payload.morning_time)
    if payload.afternoon_time is not None:
        update_data["afternoon_time"] = normalize_time_str(payload.afternoon_time)
    if payload.night_time is not None:
        update_data["night_time"] = normalize_time_str(payload.night_time)

    if not update_data:
        return get_patient(patient_id, _user)

    updated = (
        client.table("patients")
        .update(update_data)
        .eq("id", str(patient_id))
        .execute()
        .data
        or []
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Patient not found")

    patient_row = updated[0]
    if any(k in update_data for k in ("morning_time", "afternoon_time", "night_time")):
        sync_patient_upcoming_doses(client, patient_row)

    return {"patient": _format_patient(patient_row)}


@router.get("/reminders/active/{patient_id}", response_model=ActiveReminderResponse)
def get_active_reminders(
    patient_id: UUID,
    _user: AuthUser = Depends(require_patient_or_pharmacist),
):
    client = get_supabase_client()
    now_utc = datetime.now(timezone.utc)

    patient_rows = (
        client.table("patients")
        .select(PATIENT_SELECT_COLS)
        .eq("id", str(patient_id))
        .limit(1)
        .execute()
        .data
        or []
    )
    if not patient_rows:
        raise HTTPException(status_code=404, detail="Patient not found")
    patient = patient_rows[0]

    tz = resolve_timezone(patient.get("timezone"))
    local_today = now_utc.astimezone(tz).date().isoformat()

    rows = (
        client.table("medication_doses")
        .select(
            "id, medicine_id, meal_slot, food_relation, reminder_count, reminder_threshold, "
            "status, last_reminded_at, scheduled_time, unlocked_at, depends_on_before_food, "
            "caretaker_alert_triggered, "
            "medications(medicine_name_written, brand_name, generic_name, strength, "
            "packaging_image_url, dosage_quantity, dosage_unit, route_of_administration, "
            "other_time_instructions, additional_instructions, ai_extracted_snapshot)"
        )
        .eq("patient_id", str(patient_id))
        .eq("scheduled_date", local_today)
        .in_("status", ["due", "awaiting_confirmation", "upcoming"])
        .execute()
        .data
        or []
    )

    active_before = [
        r for r in rows
        if r["status"] in ("due", "awaiting_confirmation") and r["food_relation"] == "before_food"
    ]
    active_after = [
        r for r in rows
        if r["status"] in ("due", "awaiting_confirmation") and r["food_relation"] != "before_food"
    ]

    threshold = MIN_CARETAKER_ALERT_THRESHOLD
    before_group = _build_split_group(client, active_before, "before_food", threshold)
    after_group = _build_split_group(client, active_after, "after_food", threshold)

    upcoming_countdown: UpcomingAfterFood | None = None
    unlocked_upcoming = [
        r for r in rows
        if r["status"] == "upcoming"
        and r["food_relation"] != "before_food"
        and r.get("unlocked_at") is not None
    ]
    if unlocked_upcoming and after_group is None:
        unlocked_upcoming.sort(
            key=lambda r: parse_utc_timestamp(r["scheduled_time"]) or now_utc
        )
        target_slot = unlocked_upcoming[0]["meal_slot"]
        slot_unlocked = [r for r in unlocked_upcoming if r["meal_slot"] == target_slot]
        sched_dt = parse_utc_timestamp(slot_unlocked[0]["scheduled_time"]) or now_utc
        secs_left = max(0, int((sched_dt - now_utc).total_seconds()))
        upcoming_countdown = UpcomingAfterFood(
            meal_slot=target_slot,
            scheduled_time=sched_dt,
            seconds_remaining=secs_left,
            dose_ids=[r["id"] for r in slot_unlocked],
        )

    return ActiveReminderResponse(
        patient_id=patient["id"],
        patient_name=patient["name"],
        preferred_language=patient["preferred_language"],
        timezone=patient["timezone"],
        reminder_interval_minutes=patient["reminder_interval_minutes"],
        reminder_threshold=threshold,
        before_food_reminder=before_group,
        after_food_reminder=after_group,
        upcoming_after_food=upcoming_countdown,
    )


@router.post("/reminders/confirm", response_model=ConfirmReminderResponse)
def confirm_reminders(
    payload: ConfirmReminderRequest,
    user: AuthUser = Depends(get_current_user),
):
    if user.role != "pharmacist" and str(user.id) != str(payload.patient_id):
        raise HTTPException(
            status_code=403,
            detail="You are not authorized to confirm another patient's doses.",
        )

    client = get_supabase_client()
    now_utc = datetime.now(timezone.utc)
    now_iso = now_utc.isoformat()
    dose_id_strs = [str(d) for d in payload.dose_ids]

    updated_rows = (
        client.table("medication_doses")
        .update(
            {
                "status": "confirmed",
                "confirmed_at": now_iso,
            }
        )
        .eq("patient_id", str(payload.patient_id))
        .in_("id", dose_id_strs)
        .in_("status", ["upcoming", "due", "awaiting_confirmation"])
        .execute()
        .data
        or []
    )

    confirmed_ids = [r["id"] for r in updated_rows]
    for cid in confirmed_ids:
        cancel_demo_task(cid)
    if not confirmed_ids:
        raise HTTPException(
            status_code=404,
            detail="No pending doses found matching patient_id and dose_ids.",
        )

    # Preserve compatibility with any legacy paired waiting_before_food rows if present
    unlocked_after: UpcomingAfterFood | None = None
    before_slots = {
        (r["scheduled_date"], r["meal_slot"])
        for r in updated_rows
        if r["food_relation"] == "before_food"
    }

    if before_slots:
        patient_rows = (
            client.table("patients")
            .select("reminder_interval_minutes, reminder_threshold")
            .eq("id", str(payload.patient_id))
            .limit(1)
            .execute()
            .data
            or []
        )
        p_info = patient_rows[0] if patient_rows else {}
        window_dur = compute_dose_window_duration(p_info)
        after_start = now_utc + timedelta(minutes=30)
        after_end = after_start + window_dur

        for sched_date, meal_slot in before_slots:
            waiting_rows = (
                client.table("medication_doses")
                .select("id")
                .eq("patient_id", str(payload.patient_id))
                .eq("scheduled_date", sched_date)
                .eq("meal_slot", meal_slot)
                .eq("status", "waiting_before_food")
                .execute()
                .data
                or []
            )
            if waiting_rows:
                waiting_ids = [w["id"] for w in waiting_rows]
                client.table("medication_doses").update(
                    {
                        "status": "upcoming",
                        "unlocked_at": now_iso,
                        "scheduled_time": after_start.isoformat(),
                        "window_end_time": after_end.isoformat(),
                        "reminder_count": 0,
                        "last_reminded_at": None,
                        "caretaker_alert_triggered": False,
                    }
                ).in_("id", waiting_ids).execute()

                unlocked_after = UpcomingAfterFood(
                    meal_slot=meal_slot,
                    scheduled_time=after_start,
                    seconds_remaining=1800,
                    dose_ids=waiting_ids,
                )

    return ConfirmReminderResponse(
        confirmed_count=len(confirmed_ids),
        confirmed_dose_ids=confirmed_ids,
        confirmed_at=now_utc,
        unlocked_after_food=unlocked_after,
    )


@router.get("/patients/{patient_id}/history", response_model=list[PatientHistoryItem])
def get_patient_history(
    patient_id: UUID,
    _user: AuthUser = Depends(require_patient_or_pharmacist),
):
    client = get_supabase_client()
    rows = (
        client.table("medication_doses")
        .select(
            "id, patient_id, medicine_id, meal_slot, food_relation, scheduled_time, "
            "confirmed_at, status, reminder_count, "
            "medications(medicine_name_written, packaging_image_url, dosage_quantity, "
            "dosage_unit, ai_extracted_snapshot)"
        )
        .eq("patient_id", str(patient_id))
        .order("scheduled_time", desc=True)
        .limit(50)
        .execute()
        .data
        or []
    )

    items: list[PatientHistoryItem] = []
    for r in rows:
        med = unwrap_one(r.get("medications")) or {}
        raw_status = r.get("status") or "upcoming"
        if raw_status == "confirmed":
            norm_status = "confirmed"
        elif raw_status == "unconfirmed":
            norm_status = "unconfirmed"
        else:
            norm_status = "pending"

        qty = med.get("dosage_quantity")
        items.append(
            PatientHistoryItem(
                dose_id=r["id"],
                patient_id=r["patient_id"],
                medicine_id=r["medicine_id"],
                medicine_name=med.get("medicine_name_written") or "Medicine",
                medicine_type=_infer_medicine_type(med),
                medicine_packaging_image_url=med.get("packaging_image_url") or "",
                dosage_quantity=float(qty) if qty is not None else None,
                dosage_unit=med.get("dosage_unit"),
                time_category=r["meal_slot"],
                food_instruction=r["food_relation"],
                scheduled_at=r["scheduled_time"],
                confirmed_at=r.get("confirmed_at"),
                confirmation_status=norm_status,
                reminder_count=int(r.get("reminder_count") or 0),
            )
        )
    return items


@router.post("/scheduler/dev/trigger", response_model=DevTriggerResponse)
async def dev_trigger(
    payload: DevTriggerRequest,
    user: AuthUser = Depends(get_current_user),
):
    if user.role != "pharmacist" and str(user.id) != str(payload.patient_id):
        raise HTTPException(
            status_code=403,
            detail="You are not authorized to trigger another patient's reminders.",
        )

    client = get_supabase_client()
    now_utc = datetime.now(timezone.utc)
    now_iso = now_utc.isoformat()

    patient_rows = (
        client.table("patients")
        .select(PATIENT_SELECT_COLS)
        .eq("id", str(payload.patient_id))
        .limit(1)
        .execute()
        .data
        or []
    )
    if not patient_rows:
        raise HTTPException(status_code=404, detail="Patient not found")
    patient = patient_rows[0]

    tz = resolve_timezone(patient.get("timezone"))
    local_today = now_utc.astimezone(tz).date().isoformat()
    threshold = MIN_CARETAKER_ALERT_THRESHOLD
    window_dur = compute_dose_window_duration(patient)

    if payload.action == "start_demo":
        demo_dose_id = ensure_demo_dose_for_patient(client, patient, payload.meal_slot)
        cancel_demo_task(demo_dose_id)
        client.table("notification_logs").delete().eq("dose_id", demo_dose_id).execute()
        client.table("medication_doses").update(
            {
                "status": "awaiting_confirmation",
                "reminder_count": 1,
                "reminder_threshold": threshold,
                "confirmed_at": None,
                "caretaker_alert_triggered": False,
                "last_reminded_at": now_iso,
                "scheduled_time": now_iso,
                "window_end_time": (now_utc + timedelta(minutes=15)).isoformat(),
            }
        ).eq("id", demo_dose_id).execute()
        start_demo_escalation_task(client, demo_dose_id)
        return DevTriggerResponse(
            action=payload.action,
            patient_id=payload.patient_id,
            meal_slot=payload.meal_slot,
            affected_dose_ids=[demo_dose_id],
            max_reminder_count=1,
            caretaker_alerts_created=0,
            message="75s Hackathon Demo started: Reminder 1 at 0s, #2 at 25s, #3 at 50s, WhatsApp alert at 75s.",
        )

    if payload.action == "reset_today":
        today_doses = (
            client.table("medication_doses")
            .select("id")
            .eq("patient_id", str(payload.patient_id))
            .eq("scheduled_date", local_today)
            .execute()
            .data
            or []
        )
        dose_ids = [d["id"] for d in today_doses]
        for did in dose_ids:
            cancel_demo_task(did)
        if dose_ids:
            client.table("notification_logs").delete().in_("dose_id", dose_ids).execute()
            client.table("medication_doses").delete().in_("id", dose_ids).execute()
        created = generate_daily_doses(client, patient_id=str(payload.patient_id))
        return DevTriggerResponse(
            action=payload.action,
            patient_id=payload.patient_id,
            meal_slot=payload.meal_slot,
            affected_dose_ids=[],
            max_reminder_count=0,
            caretaker_alerts_created=0,
            message=f"Reset today's doses and regenerated {created} fresh doses.",
        )

    generate_daily_doses(client, patient_id=str(payload.patient_id))

    slot_doses = (
        client.table("medication_doses")
        .select("id, food_relation, status, reminder_count, depends_on_before_food")
        .eq("patient_id", str(payload.patient_id))
        .eq("scheduled_date", local_today)
        .eq("meal_slot", payload.meal_slot)
        .execute()
        .data
        or []
    )

    if payload.action == "trigger_due":
        if not slot_doses:
            # Fallback to any today dose if selected slot has none
            slot_doses = (
                client.table("medication_doses")
                .select("id, food_relation, status, reminder_count, depends_on_before_food")
                .eq("patient_id", str(payload.patient_id))
                .eq("scheduled_date", local_today)
                .execute()
                .data
                or []
            )
        if not slot_doses:
            raise HTTPException(
                status_code=400,
                detail="No scheduled doses found for today. Approve a prescription first.",
            )
        due_ids = [d["id"] for d in slot_doses]
        client.table("notification_logs").delete().in_("dose_id", due_ids).execute()
        client.table("medication_doses").update(
            {
                "status": "awaiting_confirmation",
                "reminder_count": 1,
                "reminder_threshold": threshold,
                "confirmed_at": None,
                "caretaker_alert_triggered": False,
                "last_reminded_at": now_iso,
                "scheduled_time": now_iso,
                "window_end_time": (now_utc + window_dur).isoformat(),
            }
        ).in_("id", due_ids).execute()
        return DevTriggerResponse(
            action=payload.action,
            patient_id=payload.patient_id,
            meal_slot=payload.meal_slot,
            affected_dose_ids=due_ids,
            max_reminder_count=1,
            caretaker_alerts_created=0,
            message=f"Triggered {len(due_ids)} {payload.meal_slot} dose(s) (attempt 1/{threshold}).",
        )

    if payload.action == "trigger_before_food":
        before_doses = [d for d in slot_doses if d["food_relation"] == "before_food"]
        if not before_doses:
            raise HTTPException(
                status_code=400,
                detail=f"No before_food medicines scheduled for '{payload.meal_slot}'.",
            )
        before_ids = [d["id"] for d in before_doses]
        client.table("notification_logs").delete().in_("dose_id", before_ids).execute()
        client.table("medication_doses").update(
            {
                "status": "awaiting_confirmation",
                "reminder_count": 1,
                "reminder_threshold": threshold,
                "confirmed_at": None,
                "caretaker_alert_triggered": False,
                "last_reminded_at": now_iso,
                "scheduled_time": now_iso,
                "window_end_time": (now_utc + window_dur).isoformat(),
            }
        ).in_("id", before_ids).execute()
        return DevTriggerResponse(
            action=payload.action,
            patient_id=payload.patient_id,
            meal_slot=payload.meal_slot,
            affected_dose_ids=before_ids,
            max_reminder_count=1,
            caretaker_alerts_created=0,
            message=f"Triggered {payload.meal_slot} Before-Food reminder (attempt 1/{threshold}).",
        )

    if payload.action == "fast_forward_after_food":
        after_doses = [d for d in slot_doses if d["food_relation"] != "before_food"]
        if not after_doses:
            raise HTTPException(
                status_code=400,
                detail=f"No after_food medicines scheduled for '{payload.meal_slot}'.",
            )
        after_ids = [d["id"] for d in after_doses]
        client.table("notification_logs").delete().in_("dose_id", after_ids).execute()
        client.table("medication_doses").update(
            {
                "status": "awaiting_confirmation",
                "unlocked_at": now_iso,
                "scheduled_time": now_iso,
                "window_end_time": (now_utc + window_dur).isoformat(),
                "reminder_count": 1,
                "reminder_threshold": threshold,
                "confirmed_at": None,
                "last_reminded_at": now_iso,
                "caretaker_alert_triggered": False,
            }
        ).in_("id", after_ids).execute()

        return DevTriggerResponse(
            action=payload.action,
            patient_id=payload.patient_id,
            meal_slot=payload.meal_slot,
            affected_dose_ids=after_ids,
            max_reminder_count=1,
            caretaker_alerts_created=0,
            message=f"{payload.meal_slot} After-Food reminder is now active (1/{threshold}).",
        )

    # increment_reminder
    active_today = (
        client.table("medication_doses")
        .select("id, meal_slot, food_relation, status, reminder_count, window_end_time")
        .eq("patient_id", str(payload.patient_id))
        .eq("scheduled_date", local_today)
        .in_("status", ["due", "awaiting_confirmation"])
        .execute()
        .data
        or []
    )
    if not active_today:
        raise HTTPException(
            status_code=400,
            detail="No active reminder right now. Trigger a reminder first.",
        )

    slot_matches = [d for d in active_today if d["meal_slot"] == payload.meal_slot]
    target_pool = slot_matches if slot_matches else active_today
    target_slot = target_pool[0]["meal_slot"]

    affected_ids: list[str] = []
    escalate_ids: list[str] = []
    max_count = 0
    for d in target_pool:
        if d["meal_slot"] != target_slot:
            continue
        cur_count = int(d.get("reminder_count") or 0)
        if cur_count < threshold:
            next_count = cur_count + 1
            existing_end = parse_utc_timestamp(d["window_end_time"]) or now_utc
            new_end = max(existing_end, now_utc + timedelta(minutes=60)).isoformat()
            client.table("medication_doses").update(
                {
                    "status": "awaiting_confirmation",
                    "reminder_count": next_count,
                    "reminder_threshold": threshold,
                    "last_reminded_at": now_iso,
                    "window_end_time": new_end,
                }
            ).eq("id", d["id"]).execute()
            max_count = max(max_count, next_count)
        else:
            escalate_ids.append(d["id"])
            max_count = max(max_count, cur_count)
        affected_ids.append(d["id"])

    alerts_created = (
        trigger_caregiver_alerts_if_needed(client, escalate_ids, bypass_grace=True)
        if escalate_ids
        else 0
    )

    return DevTriggerResponse(
        action=payload.action,
        patient_id=payload.patient_id,
        meal_slot=target_slot,
        affected_dose_ids=affected_ids,
        max_reminder_count=max_count,
        caretaker_alerts_created=alerts_created,
        message=(
            f"Reminder {max_count}/{threshold} active. Final grace elapsed -> Caregiver WhatsApp alerts sent: {alerts_created}."
            if escalate_ids
            else f"Incremented reminder to {max_count}/{threshold} (WhatsApp sends after final grace period following reminder 3)."
        ),
    )


@router.get("/notification-logs/{patient_id}", response_model=list[NotificationLogItem])
def get_notification_logs(
    patient_id: UUID,
    _user: AuthUser = Depends(require_patient_or_pharmacist),
):
    client = get_supabase_client()
    rows = (
        client.table("notification_logs")
        .select(
            "id, patient_id, dose_id, medicine_id, caretaker_number, patient_name, "
            "medicine_name, scheduled_time, reminder_count, delivery_status, created_at"
        )
        .eq("patient_id", str(patient_id))
        .order("created_at", desc=True)
        .limit(25)
        .execute()
        .data
        or []
    )
    return [NotificationLogItem(**r) for r in rows]
