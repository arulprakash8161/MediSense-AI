from datetime import date, datetime, timedelta, timezone
import hashlib
from io import BytesIO
import json
import logging
import re
import time
from typing import Any, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from PIL import Image, ImageOps
from pydantic import BaseModel, Field

from app.auth import AuthUser, require_patient_or_pharmacist, require_pharmacist
from app.config import get_settings
from app.database import get_supabase_client
from app.scheduler import generate_daily_doses, resolve_timezone

logger = logging.getLogger("medisense.prescriptions")

router = APIRouter(prefix="/api", tags=["prescriptions"])

PRESCRIPTION_SYSTEM_INSTRUCTION = """
You are a clinical prescription transcription assistant performing strict, conservative OCR and structured extraction on medical prescription images.

FOR EVERY MEDICINE, FOCUS ON EXTRACTING THESE DETAILS WITHOUT GUESSING:
1. Medicine Name (`medicine_name`): exact medicine name as written.
2. Dosage (`dose`): written dosage / strength & quantity as written (e.g. "500 mg", "1 tablet", "500 mg - 1 tab").
3. Medicine Timing (`schedule.morning`, `schedule.afternoon`, `schedule.night`):
   - true ONLY if explicitly indicated for that time of day (Morning, Afternoon, Night).
   - false ONLY if explicitly excluded for that time of day.
   - null if unclear or not determinable.
4. Food Instructions (`food_instruction`):
   - "before_food" ONLY if explicitly written (e.g., AC, BF, before food, empty stomach).
   - "after_food" ONLY if explicitly written (e.g., PC, AF, after food, after meals).
   - "with_food" if explicitly written as with food.
   - null with status="not_present" or "unclear" if absent or illegible.

Also extract `strength`, `dosage_unit`, `route`, `brand_name`, `generic_name`, `frequency`, `duration`, `other_timing_instructions`, and `additional_instructions` ONLY if explicitly visible.
When setting status="unclear" or status="not_present", ALWAYS set value=null. Never assume missing values.
Always set review_required=true and list unclear or missing fields in uncertain_fields.
""".strip()

PRESCRIPTION_EXTRACTION_PROMPT = (
    "Analyze this prescription image carefully. For every medicine independently, "
    "extract Medicine Name, Dosage (`dose`), Medicine Timing "
    "(`schedule.morning`, `schedule.afternoon`, `schedule.night` as true/false/null), "
    "Food Instruction (`before_food`, `after_food`, `with_food`, or null), "
    "and `brand_name`, `generic_name`, `strength`, `dosage_unit`, `route`, `frequency`, `duration`, "
    "`other_timing_instructions`, `additional_instructions` ONLY if clearly readable "
    "(otherwise value=null, status='unclear' or 'not_present'). "
    "Return strictly valid JSON matching the schema."
)


class ExtractedFieldModel(BaseModel):
    value: str | None = None
    status: Literal["readable", "unclear", "not_present"] = "not_present"
    source_text: str | None = None


class FoodInstructionFieldModel(BaseModel):
    value: Literal["before_food", "after_food", "with_food", "unspecified"] | None = None
    status: Literal["readable", "unclear", "not_present"] = "not_present"
    source_text: str | None = None


class MealScheduleModel(BaseModel):
    morning: bool | None = None
    afternoon: bool | None = None
    night: bool | None = None


class PrescriptionInfoModel(BaseModel):
    doctor_name: ExtractedFieldModel = Field(default_factory=ExtractedFieldModel)
    clinic_or_hospital: ExtractedFieldModel = Field(default_factory=ExtractedFieldModel)
    prescription_date: ExtractedFieldModel = Field(default_factory=ExtractedFieldModel)
    patient_name: ExtractedFieldModel = Field(default_factory=ExtractedFieldModel)


class ExtractedMedicineModel(BaseModel):
    medicine_name: ExtractedFieldModel = Field(default_factory=ExtractedFieldModel)
    dose: ExtractedFieldModel = Field(default_factory=ExtractedFieldModel)
    schedule: MealScheduleModel = Field(default_factory=MealScheduleModel)
    food_instruction: FoodInstructionFieldModel = Field(default_factory=FoodInstructionFieldModel)
    frequency: ExtractedFieldModel = Field(default_factory=ExtractedFieldModel)
    duration: ExtractedFieldModel = Field(default_factory=ExtractedFieldModel)
    strength: ExtractedFieldModel = Field(default_factory=ExtractedFieldModel)
    dosage_unit: ExtractedFieldModel = Field(default_factory=ExtractedFieldModel)
    route: ExtractedFieldModel = Field(default_factory=ExtractedFieldModel)
    brand_name: ExtractedFieldModel = Field(default_factory=ExtractedFieldModel)
    generic_name: ExtractedFieldModel = Field(default_factory=ExtractedFieldModel)
    other_timing_instructions: ExtractedFieldModel = Field(default_factory=ExtractedFieldModel)
    additional_instructions: str | None = None


class GeminiPrescriptionExtractionModel(BaseModel):
    prescription_info: PrescriptionInfoModel = Field(default_factory=PrescriptionInfoModel)
    medicines: list[ExtractedMedicineModel] = Field(default_factory=list)
    review_required: bool = True
    uncertain_fields: list[str] = Field(default_factory=list)


class ExtractPreviewResponse(BaseModel):
    extraction: GeminiPrescriptionExtractionModel
    model_name: str
    review_required: bool = True
    uncertain_fields: list[str] = Field(default_factory=list)


def _normalize_field(
    field_name: str,
    field: ExtractedFieldModel | FoodInstructionFieldModel,
    uncertain: list[str],
    *,
    flag_not_present: bool = False,
) -> None:
    if isinstance(field.value, str) and not field.value.strip():
        field.value = None

    if field.status == "readable":
        if field.value is None:
            field.status = "unclear"
            uncertain.append(field_name)
    else:
        if field.value is not None:
            if not field.source_text:
                field.source_text = str(field.value)
            field.value = None
        if field.status == "unclear" or flag_not_present:
            uncertain.append(field_name)


def _normalize_extraction(raw_text: str) -> GeminiPrescriptionExtractionModel:
    cleaned = (raw_text or "").strip()
    if not cleaned:
        raise HTTPException(status_code=502, detail="Gemini returned an empty response.")

    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()

    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=502, detail="Gemini returned invalid JSON.") from exc

    extraction = GeminiPrescriptionExtractionModel.model_validate(parsed)
    uncertain: list[str] = []

    for fname in ("doctor_name", "clinic_or_hospital", "prescription_date", "patient_name"):
        _normalize_field(
            f"prescription_info.{fname}",
            getattr(extraction.prescription_info, fname),
            uncertain,
        )

    for idx, med in enumerate(extraction.medicines):
        prefix = f"medicines[{idx}]"
        _normalize_field(f"{prefix}.medicine_name", med.medicine_name, uncertain, flag_not_present=True)
        _normalize_field(f"{prefix}.dose", med.dose, uncertain, flag_not_present=True)
        _normalize_field(f"{prefix}.food_instruction", med.food_instruction, uncertain, flag_not_present=True)
        if med.food_instruction.value == "unspecified":
            med.food_instruction.value = None

        if med.schedule.morning is None and med.schedule.afternoon is None and med.schedule.night is None:
            uncertain.append(f"{prefix}.schedule")

        for sec in (
            "frequency",
            "duration",
            "strength",
            "dosage_unit",
            "route",
            "brand_name",
            "generic_name",
            "other_timing_instructions",
        ):
            _normalize_field(f"{prefix}.{sec}", getattr(med, sec), uncertain)

    extraction.review_required = True
    extraction.uncertain_fields = list(dict.fromkeys([*extraction.uncertain_fields, *uncertain]))
    return extraction


def _sanitize_image_upload(raw_bytes: bytes, max_bytes: int) -> tuple[bytes, str, str]:
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MB.",
        )

    try:
        with Image.open(BytesIO(raw_bytes)) as img:
            fmt = (img.format or "").upper()
            if fmt not in {"JPEG", "JPG", "PNG", "WEBP"}:
                raise HTTPException(status_code=400, detail="Unsupported image format. Use JPG, PNG, or WEBP.")
            normalized = ImageOps.exif_transpose(img).convert("RGB")
            buf = BytesIO()
            if fmt == "PNG":
                normalized.save(buf, format="PNG")
                return buf.getvalue(), "image/png", "png"
            normalized.save(buf, format="JPEG", quality=92)
            return buf.getvalue(), "image/jpeg", "jpg"
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid or corrupted image file.") from exc


@router.post("/prescriptions/extract-preview", response_model=ExtractPreviewResponse)
async def extract_prescription_preview(
    file: UploadFile = File(...),
    _pharmacist: AuthUser = Depends(require_pharmacist),
):
    """
    Authorized pharmacist-only Gemini prescription extraction endpoint.
    """
    settings = get_settings()
    api_key = settings.gemini_api_key.strip()
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is not configured in backend/.env.",
        )

    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    raw_bytes = await file.read(max_bytes + 1)
    clean_bytes, canonical_mime, _ = _sanitize_image_upload(raw_bytes, max_bytes)

    client = genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(timeout=settings.gemini_timeout_ms),
    )
    image_part = types.Part.from_bytes(data=clean_bytes, mime_type=canonical_mime)

    candidate_models = list(
        dict.fromkeys([
            settings.gemini_model,
            "gemini-2.5-flash",
            "gemini-3.6-flash",
        ])
    )
    response = None
    used_model = candidate_models[0]
    last_exc: Exception | None = None

    for model_name in candidate_models:
        used_model = model_name
        for attempt in range(1, 3):
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=[image_part, PRESCRIPTION_EXTRACTION_PROMPT],
                    config=types.GenerateContentConfig(
                        system_instruction=PRESCRIPTION_SYSTEM_INSTRUCTION,
                        response_mime_type="application/json",
                        response_schema=GeminiPrescriptionExtractionModel,
                        temperature=0.0,
                    ),
                )
                last_exc = None
                break
            except genai_errors.APIError as exc:
                last_exc = exc
                code = getattr(exc, "code", None)
                msg_lower = str(exc).lower()
                logger.warning("Gemini APIError attempt=%d model=%s code=%s", attempt, model_name, code)
                if code in (401, 403) or "api_key" in msg_lower or "api key" in msg_lower:
                    raise HTTPException(status_code=502, detail="Invalid GEMINI_API_KEY on backend.") from exc
                if code in (400, 404):
                    break
                if code in (429, 503) and attempt < 2:
                    time.sleep(1.0)
                    continue
                if code == 429:
                    raise HTTPException(status_code=429, detail="Gemini AI rate limit reached. Please wait.") from exc
            except Exception as exc:
                last_exc = exc
                logger.warning("Gemini unexpected extraction error model=%s: %s", model_name, type(exc).__name__)
                break
        if response is not None:
            break

    if response is None:
        raise HTTPException(status_code=503, detail="Gemini AI service temporarily unavailable.") from last_exc

    raw_text = getattr(response, "text", None) or ""
    extraction = _normalize_extraction(raw_text)

    return ExtractPreviewResponse(
        extraction=extraction,
        model_name=used_model,
        review_required=True,
        uncertain_fields=extraction.uncertain_fields,
    )


def _parse_dosage_qty(raw_qty: Any, raw_dose_str: str | None) -> float | None:
    if raw_qty is not None and str(raw_qty).strip() != "":
        try:
            return float(raw_qty)
        except Exception:
            pass
    if raw_dose_str:
        match = re.match(r"^\s*(\d+(?:\.\d+)?)", str(raw_dose_str).strip())
        if match:
            return float(match.group(1))
    return None


def _parse_duration_days(duration_str: str | None, start_date_str: str | None, end_date_str: str | None) -> int | None:
    if start_date_str and end_date_str:
        try:
            d1 = date.fromisoformat(start_date_str)
            d2 = date.fromisoformat(end_date_str)
            if d2 >= d1:
                return max(1, (d2 - d1).days + 1)
        except Exception:
            pass
    if duration_str:
        m = re.search(r"(\d+)", str(duration_str))
        if m:
            return max(1, int(m.group(1)))
    return None


TOPICAL_OR_UNSUPPORTED_TYPES = {
    "ointment",
    "cream",
    "gel",
    "lotion",
    "drops",
    "spray",
    "injection",
    "inhaler",
    "powder",
    "other",
}


def _resolve_food_state(med: dict[str, Any]) -> tuple[str, bool | None, bool | None, bool | None]:
    raw_food = str(med.get("food_instruction") or "").strip().lower()
    if raw_food in ("before_food", "after_food", "with_food", "not_applicable", "unspecified"):
        return (
            raw_food,
            True if raw_food == "before_food" else (None if raw_food == "unspecified" else False),
            True if raw_food == "after_food" else (None if raw_food == "unspecified" else False),
            True if raw_food == "with_food" else (None if raw_food == "unspecified" else False),
        )
    if med.get("before_food") is True:
        return ("before_food", True, False, False)
    if med.get("after_food") is True:
        return ("after_food", False, True, False)
    if med.get("with_food") is True:
        return ("with_food", False, False, True)
    return ("unspecified", None, None, None)


@router.post("/prescriptions/approve", status_code=201)
async def approve_prescription(
    request: Request,
    pharmacist: AuthUser = Depends(require_pharmacist),
):
    """
    Authorized pharmacist-only approval endpoint.
    Accepts multipart/form-data (`payload_json`, optional `prescription_image`, and per-medicine `medicine_image_{idx}`)
    or application/json. Uploads images to Supabase Storage, saves verified prescription + medications
    to Supabase, creates medication_schedules, and generates active doses.
    """
    settings = get_settings()
    client = get_supabase_client()
    max_bytes = settings.max_upload_size_mb * 1024 * 1024

    content_type = (request.headers.get("content-type") or "").lower()
    uploaded_med_images: dict[int, tuple[bytes, str, str]] = {}
    rx_image_tuple: tuple[bytes, str, str] | None = None

    if "multipart/form-data" in content_type:
        form = await request.form()
        raw_payload = form.get("payload_json")
        if not raw_payload or not isinstance(raw_payload, str):
            raise HTTPException(status_code=400, detail="payload_json is required.")
        try:
            payload = json.loads(raw_payload)
        except json.JSONDecodeError as exc:
            raise HTTPException(status_code=400, detail="Invalid payload_json.") from exc

        rx_file = form.get("prescription_image")
        if rx_file is not None and hasattr(rx_file, "read"):
            raw_rx = await rx_file.read(max_bytes + 1)
            if raw_rx:
                rx_image_tuple = _sanitize_image_upload(raw_rx, max_bytes)

        for field_name, field_val in form.items():
            if field_name.startswith("medicine_image_") and hasattr(field_val, "read"):
                try:
                    idx = int(field_name.replace("medicine_image_", ""))
                except ValueError:
                    continue
                raw_med = await field_val.read(max_bytes + 1)
                if raw_med:
                    uploaded_med_images[idx] = _sanitize_image_upload(raw_med, max_bytes)
    else:
        try:
            payload = await request.json()
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Invalid request body.") from exc

    patient_id = str(payload.get("patient_id") or "").strip()
    if not patient_id:
        raise HTTPException(status_code=400, detail="patient_id is required.")

    patient_rows = (
        client.table("patients")
        .select("id, timezone")
        .eq("id", patient_id)
        .limit(1)
        .execute()
        .data
        or []
    )
    if not patient_rows:
        raise HTTPException(status_code=404, detail="Selected patient not found in database.")
    patient = patient_rows[0]

    medicines = payload.get("medicines")
    if not isinstance(medicines, list) or len(medicines) == 0:
        raise HTTPException(status_code=400, detail="At least one verified medicine is required.")

    # Strict validation before any DB write
    for idx, med in enumerate(medicines):
        label = (med.get("medicine_name") or "").strip() or f"Medicine #{idx + 1}"
        if not (med.get("medicine_name") or "").strip():
            raise HTTPException(status_code=400, detail=f"{label}: medicine name is required.")
        med_type_val = (med.get("medicine_type") or "").strip().lower()
        if not med_type_val:
            raise HTTPException(status_code=400, detail=f"{label}: pharmacist must confirm medicine type.")
        has_upload = idx in uploaded_med_images
        has_url = bool((med.get("medicine_packaging_image_url") or "").strip())
        if not has_upload and not has_url:
            raise HTTPException(
                status_code=400,
                detail=f"{label}: please upload an actual medicine packaging photograph.",
            )
        if not med.get("treatment_start_date") or not med.get("treatment_end_date"):
            raise HTTPException(
                status_code=400,
                detail=f"{label}: treatment start date and end date are required.",
            )
        food_choice, _, _, _ = _resolve_food_state(med)
        is_topical_or_other = med_type_val in TOPICAL_OR_UNSUPPORTED_TYPES
        if not is_topical_or_other and food_choice == "unspecified":
            raise HTTPException(
                status_code=400,
                detail=f"{label}: please select food instruction (or Not Applicable).",
            )
        has_slot = bool(
            med.get("breakfast_timing")
            or med.get("lunch_timing")
            or med.get("dinner_timing")
            or med.get("other_time_instructions")
        )
        if not has_slot:
            raise HTTPException(
                status_code=400,
                detail=f"{label}: please select at least one reminder timing (Morning, Afternoon, or Night).",
            )

    new_rx_id = str(uuid4())
    now_iso = datetime.now(timezone.utc).isoformat()
    supabase_url = settings.supabase_url.rstrip("/")

    rx_storage_path = None
    rx_mime_type = None
    rx_sha256 = None
    original_image_url = payload.get("original_prescription_image_url")

    if rx_image_tuple is not None:
        rx_bytes, rx_mime_type, rx_ext = rx_image_tuple
        rx_sha256 = hashlib.sha256(rx_bytes).hexdigest()
        rx_storage_path = f"{patient_id}/{new_rx_id}/prescription.{rx_ext}"
        try:
            client.storage.from_("prescriptions").upload(
                path=rx_storage_path,
                file=rx_bytes,
                file_options={"content-type": rx_mime_type, "upsert": "true"},
            )
        except Exception as exc:
            logger.warning("Failed uploading prescription image to private bucket: %s", exc)

    try:
        rx_insert = (
            client.table("prescriptions")
            .insert(
                {
                    "id": new_rx_id,
                    "patient_id": patient_id,
                    "original_image_url": original_image_url if (isinstance(original_image_url, str) and not original_image_url.startswith("blob:")) else None,
                    "image_storage_path": rx_storage_path,
                    "image_mime_type": rx_mime_type,
                    "image_sha256": rx_sha256,
                    "status": "active",
                    "uploaded_at": now_iso,
                }
            )
            .execute()
            .data
            or []
        )
        if not rx_insert:
            raise HTTPException(status_code=500, detail="Failed saving prescription record.")

        # Save immutable extraction snapshot if provided
        if payload.get("raw_extracted_info") is not None:
            client.table("prescription_extractions").insert(
                {
                    "prescription_id": new_rx_id,
                    "ai_response_json": payload["raw_extracted_info"],
                    "model_name": str(payload.get("model_name") or settings.gemini_model),
                    "extraction_status": "success",
                }
            ).execute()

        # Record pharmacist verification
        client.table("pharmacist_verifications").insert(
            {
                "prescription_id": new_rx_id,
                "attested_by_account_id": pharmacist.id,
                "verification_mode": "authenticated_pharmacist",
                "attested_pharmacist_name": pharmacist.full_name or "Authorized Pharmacist",
                "attestation_confirmed": True,
                "attestation_statement": "Verified and approved by authorized pharmacist.",
                "verification_status": "approved",
                "approved_at": now_iso,
            }
        ).execute()

        schedules_to_upsert: list[dict[str, Any]] = []
        saved_medications: list[dict[str, Any]] = []

        for idx, med in enumerate(medicines):
            med_id = str(uuid4())
            med_name = str(med["medicine_name"]).strip()
            med_type = str(med["medicine_type"]).strip().lower()
            packaging_url = str(med.get("medicine_packaging_image_url") or "").strip()
            med_storage_path = None
            med_mime_type = None

            if idx in uploaded_med_images:
                img_bytes, img_mime, img_ext = uploaded_med_images[idx]
                med_mime_type = img_mime
                med_storage_path = f"{patient_id}/{new_rx_id}/{med_id}.{img_ext}"
                client.storage.from_("medicine-images").upload(
                    path=med_storage_path,
                    file=img_bytes,
                    file_options={"content-type": img_mime, "upsert": "true"},
                )
                packaging_url = f"{supabase_url}/storage/v1/object/public/medicine-images/{med_storage_path}"

            food_instruction_val, before_food, after_food, with_food = _resolve_food_state(med)
            # medication_schedules.food_relation CHECK only allows before_food/after_food/with_food.
            # Keep the actual food_instruction_val ('not_applicable'/'unspecified'/etc.) on medications.
            schedule_food_relation = (
                food_instruction_val
                if food_instruction_val in ("before_food", "after_food", "with_food")
                else "after_food"
            )

            morning_on = bool(med.get("breakfast_timing"))
            afternoon_on = bool(med.get("lunch_timing"))
            night_on = bool(med.get("dinner_timing"))

            dosage_qty = _parse_dosage_qty(med.get("dosage_quantity"), med.get("dosage"))
            duration_days = _parse_duration_days(
                med.get("duration"),
                med.get("treatment_start_date"),
                med.get("treatment_end_date"),
            )

            snapshot_payload = {
                "medicine_type": med_type,
                "food_instruction": food_instruction_val,
                "breakfast_timing_value": med.get("breakfast_timing"),
                "lunch_timing_value": med.get("lunch_timing"),
                "dinner_timing_value": med.get("dinner_timing"),
                "raw_field_review_metadata": med.get("field_review_metadata"),
            }

            med_insert = (
                client.table("medications")
                .insert(
                    {
                        "id": med_id,
                        "patient_id": patient_id,
                        "prescription_id": new_rx_id,
                        "sort_order": idx,
                        "medicine_name_written": med_name,
                        "brand_name": med.get("brand_name") or None,
                        "generic_name": med.get("generic_name") or None,
                        "strength": med.get("strength") or None,
                        "dosage_quantity": dosage_qty,
                        "dosage_unit": med.get("dosage_unit") or None,
                        "dosage": f"{dosage_qty:g} {med.get('dosage_unit') or ''}".strip() if dosage_qty is not None else None,
                        "route_of_administration": med.get("administration_route") or ("topical" if med_type in ("ointment", "cream", "gel", "lotion") else "oral"),
                        "frequency": med.get("frequency") or None,
                        "duration_days": duration_days,
                        "before_food": before_food,
                        "after_food": after_food,
                        "with_food": with_food,
                        "food_instruction": None if food_instruction_val == "not_applicable" else food_instruction_val,
                        "breakfast_timing": morning_on,
                        "lunch_timing": afternoon_on,
                        "dinner_timing": night_on,
                        "other_time_instructions": med.get("other_time_instructions") or None,
                        "additional_instructions": med.get("additional_instructions") or None,
                        "packaging_image_url": packaging_url,
                        "image_storage_path": med_storage_path,
                        "image_mime_type": med_mime_type,
                        "ai_extracted_snapshot": snapshot_payload,
                        "is_active": True,
                        "is_approved": True,
                        "pharmacist_edited": True,
                    }
                )
                .execute()
                .data
                or []
            )
            if med_insert:
                saved_medications.append(med_insert[0])

            start_date_str = str(med["treatment_start_date"])
            end_date_str = str(med["treatment_end_date"])
            for slot_name, enabled in (
                ("morning", morning_on),
                ("afternoon", afternoon_on),
                ("night", night_on),
            ):
                if enabled:
                    schedules_to_upsert.append(
                        {
                            "patient_id": patient_id,
                            "medicine_id": med_id,
                            "meal_slot": slot_name,
                            "food_relation": schedule_food_relation,
                            "start_date": start_date_str,
                            "end_date": end_date_str,
                            "is_active": True,
                        }
                    )

        schedules_created = 0
        if schedules_to_upsert:
            sched_res = (
                client.table("medication_schedules")
                .upsert(
                    schedules_to_upsert,
                    on_conflict="patient_id,medicine_id,meal_slot,food_relation",
                    ignore_duplicates=True,
                )
                .execute()
            )
            schedules_created = len(sched_res.data or [])

        if schedules_created <= 0:
            raise HTTPException(
                status_code=500,
                detail="Prescription could not be scheduled. Please verify timings and dates and retry.",
            )

        doses_generated = generate_daily_doses(client, patient_id=patient_id)
    except HTTPException:
        for tbl in ("medication_doses", "medication_schedules", "medications", "pharmacist_verifications", "prescription_extractions"):
            col = "prescription_id" if tbl in ("medications", "pharmacist_verifications", "prescription_extractions") else None
            if col:
                try:
                    client.table(tbl).delete().eq(col, new_rx_id).execute()
                except Exception:
                    pass
        for med_row in locals().get("saved_medications", []):
            try:
                client.table("medication_doses").delete().eq("medicine_id", med_row["id"]).execute()
                client.table("medication_schedules").delete().eq("medicine_id", med_row["id"]).execute()
            except Exception:
                pass
        try:
            client.table("prescriptions").delete().eq("id", new_rx_id).execute()
        except Exception:
            pass
        raise
    except Exception as exc:
        for med_row in locals().get("saved_medications", []):
            try:
                client.table("medication_doses").delete().eq("medicine_id", med_row["id"]).execute()
                client.table("medication_schedules").delete().eq("medicine_id", med_row["id"]).execute()
            except Exception:
                pass
        for tbl in ("medications", "pharmacist_verifications", "prescription_extractions"):
            try:
                client.table(tbl).delete().eq("prescription_id", new_rx_id).execute()
            except Exception:
                pass
        try:
            client.table("prescriptions").delete().eq("id", new_rx_id).execute()
        except Exception:
            pass
        logger.exception("Failed during prescription approval/scheduling: %s", exc)
        raise HTTPException(
            status_code=500,
            detail="Failed saving prescription and generating schedules. No partial prescription was saved; please retry.",
        ) from exc

    return {
        "approved": True,
        "storage_mode": "supabase",
        "prescription": {
            "prescription_id": new_rx_id,
            "patient_id": patient_id,
            "approved_by_pharmacist_id": pharmacist.id,
            "status": "active",
            "medicines": saved_medications,
        },
        "schedules_created": schedules_created,
        "doses_generated": doses_generated,
    }


@router.get("/patients/{patient_id}/prescriptions")
def list_patient_prescriptions(
    patient_id: UUID,
    _user: AuthUser = Depends(require_patient_or_pharmacist),
):
    client = get_supabase_client()
    rows = (
        client.table("prescriptions")
        .select("*, medications(*)")
        .eq("patient_id", str(patient_id))
        .order("created_at", desc=True)
        .execute()
        .data
        or []
    )
    return {"prescriptions": rows}
