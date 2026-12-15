from __future__ import annotations

import hashlib
import re
import time
from typing import Literal

from fastapi import Depends, Header, HTTPException, status
import httpx
from pydantic import BaseModel

from app.config import Settings, get_settings

UserRole = Literal["patient", "pharmacist"]


class AuthUser(BaseModel):
    id: str
    email: str = ""
    phone_number: str = ""
    full_name: str = ""
    role: UserRole = "patient"


# Short-lived in-memory token verification cache (30s TTL) to avoid redundant /auth/v1/user calls
_token_cache: dict[str, tuple[float, AuthUser]] = {}
_CACHE_TTL_SECONDS = 30.0


def normalize_phone(raw_phone: str) -> str:
    cleaned = re.sub(r"[^\d+]", "", (raw_phone or "").strip())
    if not cleaned:
        return ""
    if not cleaned.startswith("+") and len(cleaned) == 10:
        return f"+91{cleaned}"
    return cleaned


def phone_to_auth_email(phone_number: str, role: UserRole = "patient") -> str:
    digits = re.sub(r"\D", "", normalize_phone(phone_number))
    if len(digits) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A valid mobile number is required.",
        )
    prefix = "pharmacist" if role == "pharmacist" else "patient"
    return f"{prefix}.{digits}@medisense.auth"


def identifier_to_auth_email(identifier: str, role: UserRole = "patient") -> str:
    cleaned = (identifier or "").strip()
    if "@" in cleaned:
        return cleaned.lower()
    return phone_to_auth_email(cleaned, role=role)


def map_language_to_db(value: str | None) -> str:
    v = (value or "").strip().lower()
    if v in ("ta", "tamil"):
        return "Tamil"
    return "English"


def map_language_to_code(value: str | None) -> Literal["ta", "en"]:
    v = (value or "").strip().lower()
    if v in ("ta", "tamil"):
        return "ta"
    return "en"


def verify_supabase_token(token: str, settings: Settings) -> AuthUser:
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token is required.",
        )

    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    now = time.monotonic()
    cached = _token_cache.get(token_hash)
    if cached and cached[0] > now:
        return cached[1]

    if not settings.supabase_url or not (settings.supabase_anon_key or settings.supabase_service_role_key):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase authentication is not configured.",
        )

    api_key = settings.supabase_anon_key or settings.supabase_service_role_key
    try:
        resp = httpx.get(
            f"{settings.supabase_url.rstrip('/')}/auth/v1/user",
            headers={
                "Authorization": f"Bearer {token}",
                "apikey": api_key,
            },
            timeout=8.0,
        )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to reach authentication service.",
        ) from exc

    if resp.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session. Please sign in again.",
        )

    data = resp.json()
    meta = data.get("user_metadata") or {}
    raw_role = str(meta.get("role") or "patient").lower()
    role: UserRole = "pharmacist" if raw_role == "pharmacist" else "patient"

    user = AuthUser(
        id=str(data.get("id")),
        email=str(data.get("email") or ""),
        phone_number=str(meta.get("phone_number") or data.get("phone") or ""),
        full_name=str(meta.get("full_name") or meta.get("name") or ""),
        role=role,
    )

    if len(_token_cache) > 256:
        _token_cache.clear()
    _token_cache[token_hash] = (now + _CACHE_TTL_SECONDS, user)
    return user


def get_current_user(
    authorization: str | None = Header(default=None),
    settings: Settings = Depends(get_settings),
) -> AuthUser:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    token = authorization.split(" ", 1)[1].strip()
    return verify_supabase_token(token, settings)


def require_pharmacist(user: AuthUser = Depends(get_current_user)) -> AuthUser:
    if user.role != "pharmacist":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Pharmacist authorization required.",
        )
    return user


def require_patient_or_pharmacist(
    patient_id: str,
    user: AuthUser = Depends(get_current_user),
) -> AuthUser:
    if user.role == "pharmacist":
        return user
    if str(user.id) != str(patient_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access another patient's record.",
        )
    return user
