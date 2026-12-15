from __future__ import annotations

from datetime import datetime
import logging
import re
from typing import Any, Callable
import httpx

from app.config import Settings, get_settings

logger = logging.getLogger("medisense.twilio")

WHATSAPP_PREFIX = "whatsapp:+"


def format_whatsapp_address(raw_phone: str | None, field_name: str = "caretaker_number") -> str:
    """
    Convert a stored E.164 or 10-digit phone number into Twilio's `whatsapp:+<digits>` format.
    """
    raw = str(raw_phone or "").strip()
    if not raw:
        raise ValueError(f"Missing required WhatsApp phone number: {field_name}")

    if raw.lower().startswith("whatsapp:"):
        raw = raw.split(":", 1)[1].strip()

    cleaned = re.sub(r"[\s\-()]+", "", raw)
    if cleaned.startswith("+"):
        digits = cleaned[1:]
    else:
        digits_only = re.sub(r"\D", "", cleaned)
        if len(digits_only) == 10:
            digits = f"91{digits_only}"
        elif digits_only.startswith("91") and len(digits_only) == 12:
            digits = digits_only
        else:
            digits = digits_only

    if not re.fullmatch(r"\d{7,15}", digits or ""):
        raise ValueError(f"Invalid WhatsApp recipient phone number in {field_name}")

    return f"{WHATSAPP_PREFIX}{digits}"


def validate_twilio_settings(settings: Settings | None = None) -> tuple[str, str, str]:
    """Validate Twilio Account SID, Auth Token, and WhatsApp From address without exposing secrets."""
    cfg = settings or get_settings()
    sid = (cfg.twilio_account_sid or "").strip()
    token = (cfg.twilio_auth_token or "").strip()
    raw_from = (cfg.twilio_whatsapp_from or "").strip()

    if not sid or not token or not raw_from:
        raise RuntimeError(
            "Twilio credentials are incomplete. Configure TWILIO_ACCOUNT_SID, "
            "TWILIO_AUTH_TOKEN, and TWILIO_WHATSAPP_FROM in scheduler_backend/.env."
        )
    if not sid.startswith("AC"):
        raise RuntimeError("Invalid TWILIO_ACCOUNT_SID format (must start with 'AC').")

    from_addr = format_whatsapp_address(raw_from, "TWILIO_WHATSAPP_FROM")
    return sid, token, from_addr


def get_twilio_config_status(settings: Settings | None = None) -> dict[str, bool]:
    cfg = settings or get_settings()
    return {
        "hasAccountSid": bool((cfg.twilio_account_sid or "").strip()),
        "hasAuthToken": bool((cfg.twilio_auth_token or "").strip()),
        "hasWhatsAppFrom": bool((cfg.twilio_whatsapp_from or "").strip()),
        "hasSandboxRecipient": bool((cfg.caregiver_whatsapp_to or "").strip()),
    }


def build_medication_alert_message(
    *,
    patient_name: str,
    medicine_name: str,
    scheduled_time_display: str,
) -> str:
    """Format the exact MediSense AI three-reminder escalation WhatsApp alert message."""
    return "\n\n".join(
        [
            "⚠️ MediSense AI — Medication Alert",
            f"Patient: {patient_name}\nMedicine: {medicine_name}\nScheduled Time: {scheduled_time_display}",
            "The patient has not confirmed taking this medication despite three reminders. Please contact the patient and check their well-being.",
            "— MediSense AI",
        ]
    )


def send_whatsapp_message(
    *,
    to_number: str,
    body: str,
    settings: Settings | None = None,
    transport_sender: Callable[..., dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """
    Send a WhatsApp message through Twilio's REST Messages API (or an injected mock sender in tests).
    Never prints or logs Twilio secrets.
    """
    to_addr = format_whatsapp_address(to_number, "caretaker_number")
    if not body or not body.strip():
        raise ValueError("WhatsApp alert message body must not be empty.")

    if transport_sender is not None:
        return transport_sender(to=to_addr, body=body)

    account_sid, auth_token, from_addr = validate_twilio_settings(settings)
    url = f"https://api.twilio.com/2010-04-01/Accounts/{account_sid}/Messages.json"

    resp = httpx.post(
        url,
        auth=(account_sid, auth_token),
        data={
            "From": from_addr,
            "To": to_addr,
            "Body": body,
        },
        timeout=15.0,
    )

    if resp.status_code not in (200, 201):
        try:
            err_json = resp.json()
            err_msg = err_json.get("message") or f"Twilio HTTP {resp.status_code}"
            err_code = err_json.get("code")
            detail = f"{err_msg} (Twilio code {err_code})" if err_code else err_msg
        except Exception:
            detail = f"Twilio HTTP {resp.status_code}"
        raise RuntimeError(detail)

    data = resp.json()
    sid = str(data.get("sid") or "")
    twilio_status = str(data.get("status") or "queued")
    logger.info(
        "Twilio WhatsApp alert submitted: sid=%s status=%s",
        sid,
        twilio_status,
    )
    return {
        "sid": sid,
        "twilio_status": twilio_status,
        "delivery_status": "sent",
        "delivered_confirmed": twilio_status == "delivered",
    }
