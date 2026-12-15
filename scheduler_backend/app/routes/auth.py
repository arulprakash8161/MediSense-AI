from __future__ import annotations

import hashlib
import hmac
import logging
from fastapi import APIRouter, Depends, HTTPException, status
import httpx
from pydantic import BaseModel, Field

from app.auth import (
    AuthUser,
    get_current_user,
    identifier_to_auth_email,
    map_language_to_db,
    normalize_phone,
    phone_to_auth_email,
)
from app.config import Settings, get_settings
from app.database import get_supabase_client
from app.scheduler import normalize_time_str

logger = logging.getLogger("medisense.auth")

router = APIRouter(prefix="/api/auth", tags=["auth"])


class PatientRegisterRequest(BaseModel):
    phone_number: str = Field(min_length=6, max_length=32)
    password: str = Field(min_length=6, max_length=128)
    name: str = Field(min_length=1, max_length=120)
    age: int = Field(ge=1, le=130)
    caretaker_number: str = Field(min_length=6, max_length=40)
    preferred_language: str = "English"
    morning_time: str = Field(default="07:30", pattern=r"^\d{2}:\d{2}(:\d{2})?$")
    afternoon_time: str = Field(default="12:00", pattern=r"^\d{2}:\d{2}(:\d{2})?$")
    night_time: str = Field(default="19:00", pattern=r"^\d{2}:\d{2}(:\d{2})?$")
    family_contact_number: str | None = None
    ambulance_contact_number: str | None = None


class PharmacistRegisterRequest(BaseModel):
    identifier: str = Field(min_length=4, max_length=120)
    password: str = Field(min_length=6, max_length=128)
    name: str = Field(min_length=1, max_length=120)
    license_number: str | None = None


class LoginRequest(BaseModel):
    role: str = "patient"
    phone_number: str | None = None
    identifier: str | None = None
    email: str | None = None
    password: str = Field(min_length=1, max_length=128)


class PharmacistAuthorizeRequest(BaseModel):
    verification_code: str | None = Field(default=None, max_length=64)


def _supabase_password_signin(email: str, password: str, settings: Settings) -> dict:
    api_key = settings.supabase_anon_key or settings.supabase_service_role_key
    url = f"{settings.supabase_url.rstrip('/')}/auth/v1/token?grant_type=password"
    try:
        resp = httpx.post(
            url,
            headers={"apikey": api_key, "Content-Type": "application/json"},
            json={"email": email, "password": password},
            timeout=10.0,
        )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication service unreachable.",
        ) from exc

    if resp.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid mobile number/email or password.",
        )
    return resp.json()


def _create_supabase_auth_user(
    *,
    email: str,
    password: str,
    metadata: dict,
    settings: Settings,
) -> dict:
    url = f"{settings.supabase_url.rstrip('/')}/auth/v1/admin/users"
    try:
        resp = httpx.post(
            url,
            headers={
                "apikey": settings.supabase_service_role_key,
                "Authorization": f"Bearer {settings.supabase_service_role_key}",
                "Content-Type": "application/json",
            },
            json={
                "email": email,
                "password": password,
                "email_confirm": True,
                "user_metadata": metadata,
            },
            timeout=10.0,
        )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to create authentication account.",
        ) from exc

    if resp.status_code in (400, 422):
        msg = ""
        try:
            msg = str(resp.json().get("msg") or resp.json().get("message") or "")
        except Exception:
            pass
        if "already" in msg.lower() or "exists" in msg.lower() or "registered" in msg.lower():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account already exists with these credentials.",
            )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=msg or "Invalid registration details.",
        )
    if resp.status_code not in (200, 201):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to create Supabase Auth user.",
        )
    return resp.json()


def _delete_supabase_auth_user(user_id: str, settings: Settings) -> None:
    try:
        httpx.delete(
            f"{settings.supabase_url.rstrip('/')}/auth/v1/admin/users/{user_id}",
            headers={
                "apikey": settings.supabase_service_role_key,
                "Authorization": f"Bearer {settings.supabase_service_role_key}",
            },
            timeout=8.0,
        )
    except Exception:
        logger.warning("Failed cleanup of Supabase Auth user %s", user_id)


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_patient(
    payload: PatientRegisterRequest,
    settings: Settings = Depends(get_settings),
):
    client = get_supabase_client()
    norm_phone = normalize_phone(payload.phone_number)
    norm_caretaker = normalize_phone(payload.caretaker_number)
    auth_email = phone_to_auth_email(norm_phone, role="patient")
    db_lang = map_language_to_db(payload.preferred_language)

    existing = (
        client.table("patients")
        .select("id")
        .eq("phone_number", norm_phone)
        .limit(1)
        .execute()
        .data
        or []
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A patient profile with this mobile number already exists. Please sign in.",
        )

    created_auth = _create_supabase_auth_user(
        email=auth_email,
        password=payload.password,
        metadata={
            "role": "patient",
            "phone_number": norm_phone,
            "full_name": payload.name.strip(),
        },
        settings=settings,
    )
    auth_user_id = str(created_auth["id"])

    patient_row = {
        "id": auth_user_id,
        "name": payload.name.strip(),
        "age": payload.age,
        "phone_number": norm_phone,
        "preferred_language": db_lang,
        "caretaker_number": norm_caretaker,
        "family_contact_number": normalize_phone(payload.family_contact_number) if payload.family_contact_number else None,
        "ambulance_contact_number": payload.ambulance_contact_number.strip() if payload.ambulance_contact_number else "108",
        "timezone": settings.default_timezone,
        "morning_time": normalize_time_str(payload.morning_time),
        "afternoon_time": normalize_time_str(payload.afternoon_time),
        "night_time": normalize_time_str(payload.night_time),
        "reminder_interval_minutes": 30,
        "reminder_threshold": 3,
    }

    try:
        inserted = client.table("patients").insert(patient_row).execute().data or []
        if not inserted:
            raise RuntimeError("Patient row insert returned empty data")
        saved_patient = inserted[0]
    except Exception as exc:
        _delete_supabase_auth_user(auth_user_id, settings)
        logger.exception("Failed creating patient record in Supabase: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not save patient profile to database.",
        ) from exc

    token_data = _supabase_password_signin(auth_email, payload.password, settings)
    return {
        "auth_mode": "supabase",
        "token": token_data["access_token"],
        "access_token": token_data["access_token"],
        "refresh_token": token_data.get("refresh_token"),
        "user": {
            "id": auth_user_id,
            "role": "patient",
            "name": saved_patient["name"],
            "age": saved_patient.get("age"),
            "phone_number": saved_patient["phone_number"],
            "preferred_language": saved_patient["preferred_language"],
            "caretaker_number": saved_patient["caretaker_number"],
            "morning_time": str(saved_patient.get("morning_time") or "07:30:00")[:5],
            "afternoon_time": str(saved_patient.get("afternoon_time") or "12:00:00")[:5],
            "night_time": str(saved_patient.get("night_time") or "19:00:00")[:5],
        },
        "patient": saved_patient,
    }


@router.post("/register-pharmacist", status_code=status.HTTP_201_CREATED)
def register_pharmacist(
    payload: PharmacistRegisterRequest,
    settings: Settings = Depends(get_settings),
):
    auth_email = identifier_to_auth_email(payload.identifier, role="pharmacist")
    created_auth = _create_supabase_auth_user(
        email=auth_email,
        password=payload.password,
        metadata={
            "role": "pharmacist",
            "phone_number": payload.identifier if "@" not in payload.identifier else "",
            "full_name": payload.name.strip(),
            "license_number": payload.license_number or "",
        },
        settings=settings,
    )
    token_data = _supabase_password_signin(auth_email, payload.password, settings)
    return {
        "auth_mode": "supabase",
        "token": token_data["access_token"],
        "access_token": token_data["access_token"],
        "refresh_token": token_data.get("refresh_token"),
        "user": {
            "id": str(created_auth["id"]),
            "role": "pharmacist",
            "name": payload.name.strip(),
            "email": auth_email,
            "license_number": payload.license_number or "",
        },
    }


@router.post("/login")
def login(
    payload: LoginRequest,
    settings: Settings = Depends(get_settings),
):
    role = "pharmacist" if payload.role == "pharmacist" else "patient"
    raw_identifier = payload.phone_number or payload.identifier or payload.email or ""
    if not raw_identifier.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mobile number or email is required.",
        )

    auth_email = identifier_to_auth_email(raw_identifier, role=role)
    token_data = _supabase_password_signin(auth_email, payload.password, settings)
    auth_user = token_data.get("user") or {}
    meta = auth_user.get("user_metadata") or {}
    actual_role = str(meta.get("role") or "patient").lower()

    if role == "pharmacist" and actual_role != "pharmacist":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account does not have pharmacist permissions.",
        )
    if role == "patient" and actual_role == "pharmacist":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Please sign in using the Pharmacist tab.",
        )

    user_id = str(auth_user["id"])
    if role == "pharmacist":
        return {
            "auth_mode": "supabase",
            "token": token_data["access_token"],
            "access_token": token_data["access_token"],
            "refresh_token": token_data.get("refresh_token"),
            "user": {
                "id": user_id,
                "role": "pharmacist",
                "name": meta.get("full_name") or "Pharmacist",
                "email": auth_user.get("email") or auth_email,
                "license_number": meta.get("license_number") or "",
            },
        }

    client = get_supabase_client()
    rows = (
        client.table("patients")
        .select("*")
        .eq("id", user_id)
        .limit(1)
        .execute()
        .data
        or []
    )
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient profile not found for this account.",
        )
    patient = rows[0]
    return {
        "auth_mode": "supabase",
        "token": token_data["access_token"],
        "access_token": token_data["access_token"],
        "refresh_token": token_data.get("refresh_token"),
        "user": {
            "id": patient["id"],
            "role": "patient",
            "name": patient["name"],
            "age": patient.get("age"),
            "phone_number": patient["phone_number"],
            "preferred_language": patient["preferred_language"],
            "caretaker_number": patient["caretaker_number"],
            "morning_time": str(patient.get("morning_time") or "07:30:00")[:5],
            "afternoon_time": str(patient.get("afternoon_time") or "12:00:00")[:5],
            "night_time": str(patient.get("night_time") or "19:00:00")[:5],
        },
        "patient": patient,
    }


@router.get("/me")
def get_me(user: AuthUser = Depends(get_current_user)):
    return {"user": user}


def _shop_verifier_password(settings: Settings) -> str:
    digest = hmac.new(
        settings.supabase_service_role_key.encode("utf-8"),
        b"medisense-shop-pharmacist-verifier-v1",
        hashlib.sha256,
    ).hexdigest()
    return f"Ms!{digest[:28]}"


@router.post("/pharmacist-authorize")
def pharmacist_authorize(
    payload: PharmacistAuthorizeRequest | None = None,
    _user: AuthUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    """
    Issue a scoped Supabase Auth JWT with role='pharmacist' for the
    pharmacist-assisted session on the patient's device, without collecting
    pharmacist personal details (name, age, phone, email).
    """
    expected_code = (settings.pharmacist_verify_code or "").strip()
    provided_code = (payload.verification_code or "").strip() if payload else ""
    if provided_code and expected_code and not hmac.compare_digest(provided_code, expected_code):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid pharmacist verification code.",
        )

    verifier_email = "shop.verifier@medisense.auth"
    verifier_password = _shop_verifier_password(settings)

    try:
        token_data = _supabase_password_signin(verifier_email, verifier_password, settings)
    except HTTPException as exc:
        if exc.status_code != status.HTTP_401_UNAUTHORIZED:
            raise
        try:
            _create_supabase_auth_user(
                email=verifier_email,
                password=verifier_password,
                metadata={"role": "pharmacist", "full_name": "Authorized Pharmacist"},
                settings=settings,
            )
        except HTTPException as create_exc:
            if create_exc.status_code != status.HTTP_409_CONFLICT:
                raise
        token_data = _supabase_password_signin(verifier_email, verifier_password, settings)

    auth_user = token_data.get("user") or {}
    return {
        "auth_mode": "supabase",
        "token": token_data["access_token"],
        "access_token": token_data["access_token"],
        "user": {
            "id": str(auth_user.get("id") or ""),
            "role": "pharmacist",
            "name": "Authorized Pharmacist",
        },
    }
