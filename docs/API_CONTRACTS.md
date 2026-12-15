# MediSense AI — Provisional API & Data Contracts

All endpoints are rooted at `/api` (default backend `http://localhost:5000/api`).

---

## Authentication

### `POST /api/auth/login`
Request:
```json
{
  "role": "patient",
  "phone": "+919840100001",
  "pin": "1234"
}
```
Response (`200`):
```json
{
  "auth_mode": "mock",
  "warning": "Development-only mock authentication. Do not use in production.",
  "token": "mock-token-patient-patient-001",
  "user": {
    "id": "patient-001",
    "role": "patient",
    "name": "Meenakshi Sundaram",
    "preferred_language": "ta"
  }
}
```

### `POST /api/auth/register`
Request:
```json
{
  "name": "Lakshmi Devi",
  "age": 70,
  "phone": "+919840100099",
  "preferred_language": "ta",
  "caregiver_name": "Suresh Kumar",
  "caregiver_phone": "+919840100088",
  "family_phone": "+919840100077",
  "emergency_phone": "108",
  "mock_pin": "1234"
}
```
Response (`201`): Returns `{ auth_mode, token, user }`.

---

## Patients & Contacts

### `GET /api/patients/:id`
Returns `{ patient }`.

### `GET /api/patients/:id/contacts`
Response (`200`):
```json
{
  "contacts": {
    "patient_id": "patient-001",
    "caregiver": { "name": "Karthik Sundaram", "phone": "+919840100002", "available": true },
    "family": { "name": "Lakshmi Narayanan (Daughter)", "phone": "+919840100003", "available": true },
    "ambulance": { "name": "Emergency Ambulance", "phone": "108", "available": true }
  }
}
```

### `PATCH /api/patients/:id/preferences`
Updates any of `name`, `age`, `preferred_language`, `caregiver_name`, `caregiver_phone`, `family_phone`, `emergency_phone`, `audio_enabled`, `voice_speed`. Returns `{ patient }`.

---

## Prescriptions (Pharmacist-Only)

Requires `Authorization: Bearer <pharmacist-token>` or pharmacist role header.

### `POST /api/prescriptions/extract`
Accepts `multipart/form-data` (`image`, `patient_id`) or JSON `{ imageUrl, patient_id }`.
Each extracted medicine preserves `null` values and supports:
- `medicine_name`
- `brand_name`
- `generic_name`
- `strength`
- `dosage_quantity`
- `dosage_unit`
- `administration_route`
- `frequency`
- `duration`
- `before_food`
- `after_food`
- `with_food`
- `breakfast_timing`
- `lunch_timing`
- `dinner_timing`
- `other_time_instructions`
- `additional_instructions`

Also preserves `original_prescription_image_url`, `raw_extracted_info`, `unreadable_fields`, `missing_fields`, and `field_review_metadata`.

### `POST /api/prescriptions/approve`
Requires pharmacist confirmation of:
- `patient_id`
- Per medicine: `medicine_name`, `medicine_type`, `medicine_packaging_image_url`, `treatment_start_date`, `treatment_end_date`, and at least one explicit reminder timing (`breakfast_timing`, `lunch_timing`, `dinner_timing`, or `other_time_instructions`).

### `GET /api/patients/:id/prescriptions`
Returns `{ prescriptions: [...] }`.

---

## Medication Reminders & History

### `GET /api/patients/:id/reminders`
Returns `{ reminders: [...] }`, where each reminder matches the Reminder Integration Data Contract:
```json
{
  "dose_id": "dose-101",
  "patient_id": "patient-001",
  "medication_id": "med-001",
  "medicine_name": "Dolo 650",
  "strength": "650 mg",
  "medicine_type": "tablet",
  "medicine_packaging_image_url": "/images/med-tablet-pack.svg",
  "dosage_quantity": 1,
  "dosage_unit": "tablet",
  "administration_route": "oral",
  "scheduled_at": "2026-12-15T08:30:00+05:30",
  "time_category": "morning",
  "meal_category": "after_food",
  "food_instruction": "after_food",
  "additional_instructions": "Take with warm water",
  "preferred_language": "ta",
  "reminder_count": 2,
  "confirmation_status": "pending"
}
```

### `POST /api/reminders/:doseId/confirm`
Confirms only `:doseId` as `patient_reported` without cancelling future doses or mutating unrelated reminder counts.
Response (`200`):
```json
{
  "confirmed": true,
  "dose_id": "dose-101",
  "confirmation_status": "confirmed",
  "confirmation_source": "patient_reported",
  "confirmed_at": "2026-12-15T08:35:00.000Z"
}
```

### `GET /api/patients/:id/history`
Returns `{ history: [...] }` with `confirmation_status` in `confirmed | pending | upcoming | unconfirmed`.

### `GET /api/health`
Returns backend health, `data_mode`, `allow_mock_auth`, and integration readiness flags.
