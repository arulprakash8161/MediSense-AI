from datetime import datetime
from typing import Literal
from uuid import UUID
from pydantic import BaseModel, Field


MealSlot = Literal["morning", "afternoon", "night"]
LanguageChoice = Literal["Tamil", "English"]
DevTriggerAction = Literal[
    "trigger_due",
    "trigger_before_food",
    "fast_forward_after_food",
    "increment_reminder",
    "reset_today",
    "start_demo",
]


class PatientProfile(BaseModel):
    id: UUID
    name: str
    age: int | None = None
    phone_number: str
    preferred_language: LanguageChoice
    caretaker_number: str
    family_contact_number: str | None = None
    ambulance_contact_number: str | None = None
    timezone: str
    morning_time: str
    afternoon_time: str
    night_time: str
    reminder_interval_minutes: int
    reminder_threshold: int


class PatientUpdateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    age: int | None = Field(default=None, ge=1, le=130)
    phone_number: str = Field(min_length=5, max_length=32)
    preferred_language: str
    caretaker_number: str = Field(min_length=5, max_length=40)
    family_contact_number: str | None = Field(default=None, max_length=40)
    ambulance_contact_number: str | None = Field(default=None, max_length=40)
    timezone: str = Field(default="Asia/Kolkata", min_length=3, max_length=64)
    morning_time: str = Field(pattern=r"^\d{2}:\d{2}(:\d{2})?$")
    afternoon_time: str = Field(pattern=r"^\d{2}:\d{2}(:\d{2})?$")
    night_time: str = Field(pattern=r"^\d{2}:\d{2}(:\d{2})?$")
    reminder_interval_minutes: int = Field(ge=1, le=240)
    reminder_threshold: int = Field(ge=1, le=20)


class PatientPreferencesPatchRequest(BaseModel):
    preferred_language: str | None = None
    name: str | None = None
    age: int | None = Field(default=None, ge=1, le=130)
    caretaker_number: str | None = None
    family_contact_number: str | None = None
    ambulance_contact_number: str | None = None
    morning_time: str | None = Field(default=None, pattern=r"^\d{2}:\d{2}(:\d{2})?$")
    afternoon_time: str | None = Field(default=None, pattern=r"^\d{2}:\d{2}(:\d{2})?$")
    night_time: str | None = Field(default=None, pattern=r"^\d{2}:\d{2}(:\d{2})?$")


class MedicineReminderItem(BaseModel):
    dose_id: UUID
    medicine_id: UUID
    medicine_name_written: str
    brand_name: str | None = None
    generic_name: str | None = None
    strength: str | None = None
    medicine_type: str | None = None
    packaging_image_url: str
    dosage_quantity: float | None = None
    dosage_unit: str | None = None
    route_of_administration: str | None = None
    scheduled_time: datetime | None = None
    other_time_instructions: str | None = None
    additional_instructions: str | None = None
    reminder_count: int
    status: str
    food_relation: str


class SampleAssetItem(BaseModel):
    id: UUID
    asset_type: str
    meal_slot: str
    label: str
    image_url: str


class SplitReminderGroup(BaseModel):
    meal_slot: MealSlot
    food_stage: Literal["before_food", "after_food"]
    medicines: list[MedicineReminderItem] = Field(default_factory=list)
    sample_tablet_image: SampleAssetItem | None = None
    food_image: SampleAssetItem | None = None
    dose_ids: list[UUID] = Field(default_factory=list)
    max_reminder_count: int = 0
    reminder_threshold: int = 3
    caretaker_alert_triggered: bool = False


class UpcomingAfterFood(BaseModel):
    meal_slot: MealSlot
    scheduled_time: datetime
    seconds_remaining: int
    dose_ids: list[UUID] = Field(default_factory=list)


class ActiveReminderResponse(BaseModel):
    patient_id: UUID
    patient_name: str
    preferred_language: str
    timezone: str
    reminder_interval_minutes: int
    reminder_threshold: int
    before_food_reminder: SplitReminderGroup | None = None
    after_food_reminder: SplitReminderGroup | None = None
    upcoming_after_food: UpcomingAfterFood | None = None


class ConfirmReminderRequest(BaseModel):
    patient_id: UUID
    dose_ids: list[UUID] = Field(min_length=1)


class ConfirmReminderResponse(BaseModel):
    confirmed_count: int
    confirmed_dose_ids: list[UUID]
    confirmed_at: datetime
    unlocked_after_food: UpcomingAfterFood | None = None


class DevTriggerRequest(BaseModel):
    patient_id: UUID
    action: DevTriggerAction
    meal_slot: MealSlot = "morning"


class DevTriggerResponse(BaseModel):
    action: DevTriggerAction
    patient_id: UUID
    meal_slot: MealSlot
    affected_dose_ids: list[UUID] = Field(default_factory=list)
    max_reminder_count: int = 0
    caretaker_alerts_created: int = 0
    message: str


class NotificationLogItem(BaseModel):
    id: UUID
    patient_id: UUID
    dose_id: UUID
    medicine_id: UUID
    caretaker_number: str
    patient_name: str
    medicine_name: str
    scheduled_time: datetime
    reminder_count: int
    delivery_status: str
    created_at: datetime


class PatientHistoryItem(BaseModel):
    dose_id: UUID
    patient_id: UUID
    medicine_id: UUID
    medicine_name: str
    medicine_type: str | None = None
    medicine_packaging_image_url: str
    dosage_quantity: float | None = None
    dosage_unit: str | None = None
    time_category: str
    food_instruction: str
    scheduled_at: datetime
    confirmed_at: datetime | None = None
    confirmation_status: str
    reminder_count: int
