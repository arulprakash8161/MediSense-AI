export const mockScheduledDoses = [
  {
    dose_id: 'dose-101',
    patient_id: 'patient-001',
    medication_id: 'med-001',
    scheduled_at: '2026-12-15T08:30:00+05:30',
    time_category: 'morning',
    confirmation_status: 'pending',
    reminder_count: 2,
  },
  {
    dose_id: 'dose-102',
    patient_id: 'patient-001',
    medication_id: 'med-002',
    scheduled_at: '2026-12-15T13:30:00+05:30',
    time_category: 'afternoon',
    confirmation_status: 'pending',
    reminder_count: 1,
  },
  {
    dose_id: 'dose-103',
    patient_id: 'patient-001',
    medication_id: 'med-001',
    scheduled_at: '2026-12-15T20:30:00+05:30',
    time_category: 'night',
    confirmation_status: 'upcoming',
    reminder_count: 0,
  },
];
