import { env } from '../config/env.js';
import { mockStore, persistMockStore } from './mockStore.js';

/**
 * Repository abstraction switching between mock data and the Supabase backend.
 * Never silently falls back to mock data when DATA_MODE is not 'mock'.
 */
function assertDataModeSupported() {
  if (env.dataMode === 'mock') return;
  if (env.dataMode === 'supabase') {
    throw new Error(
      'DATA_MODE=supabase requires the external Supabase repository adapter to be connected. Refusing to silently fall back to mock data.'
    );
  }
  throw new Error(`Unsupported DATA_MODE: ${env.dataMode}`);
}

export const dataRepository = {
  findUserByCredentials({ role, phone, pin }) {
    assertDataModeSupported();
    const list = role === 'pharmacist' ? mockStore.pharmacists : mockStore.patients;
    return list.find((user) => user.phone === phone && user.mock_pin === pin) || null;
  },

  findUserById(id) {
    assertDataModeSupported();
    return (
      mockStore.patients.find((p) => p.id === id) ||
      mockStore.pharmacists.find((ph) => ph.id === id) ||
      null
    );
  },

  findPatientById(patientId) {
    assertDataModeSupported();
    return mockStore.patients.find((p) => p.id === patientId) || null;
  },

  createPatient(patientData) {
    assertDataModeSupported();
    const id = `patient-${String(mockStore.patients.length + 1).padStart(3, '0')}`;
    const newPatient = {
      id,
      role: 'patient',
      name: patientData.name,
      age: Number(patientData.age),
      phone: patientData.phone,
      preferred_language: patientData.preferred_language || 'en',
      caregiver_name: patientData.caregiver_name || '',
      caregiver_phone: patientData.caregiver_phone || '',
      family_phone: patientData.family_phone || '',
      emergency_phone: patientData.emergency_phone || '108',
      audio_enabled: true,
      voice_speed: 0.9,
      mock_pin: patientData.mock_pin || '1234',
      created_at: new Date().toISOString(),
    };

    mockStore.patients.push(newPatient);
    mockStore.contacts[id] = {
      patient_id: id,
      caregiver: {
        name: newPatient.caregiver_name || 'Caregiver',
        phone: newPatient.caregiver_phone || '',
        available: Boolean(newPatient.caregiver_phone),
      },
      family: {
        name: 'Family',
        phone: newPatient.family_phone || '',
        available: Boolean(newPatient.family_phone),
      },
      ambulance: {
        name: 'Emergency Ambulance',
        phone: newPatient.emergency_phone || '108',
        available: Boolean(newPatient.emergency_phone),
      },
    };
    persistMockStore();
    return newPatient;
  },

  getPatientContacts(patientId) {
    assertDataModeSupported();
    if (mockStore.contacts[patientId]) {
      return mockStore.contacts[patientId];
    }
    const patient = this.findPatientById(patientId);
    if (!patient) return null;
    return {
      patient_id: patientId,
      caregiver: {
        name: patient.caregiver_name || 'Caregiver',
        phone: patient.caregiver_phone || '',
        available: Boolean(patient.caregiver_phone),
      },
      family: {
        name: 'Family',
        phone: patient.family_phone || '',
        available: Boolean(patient.family_phone),
      },
      ambulance: {
        name: 'Emergency Ambulance',
        phone: patient.emergency_phone || '108',
        available: Boolean(patient.emergency_phone),
      },
    };
  },

  updatePatientPreferences(patientId, updates) {
    assertDataModeSupported();
    const patient = mockStore.patients.find((p) => p.id === patientId);
    if (!patient) return null;

    const allowedKeys = [
      'name',
      'age',
      'preferred_language',
      'caregiver_name',
      'caregiver_phone',
      'family_phone',
      'emergency_phone',
      'audio_enabled',
      'voice_speed',
    ];

    for (const key of allowedKeys) {
      if (updates[key] !== undefined) {
        if (key === 'preferred_language') {
          patient[key] = updates[key] === 'ta' ? 'ta' : 'en';
        } else {
          patient[key] = updates[key];
        }
      }
    }

    if (updates.preferred_language !== undefined) {
      for (const rem of mockStore.activeReminders) {
        if (rem.patient_id === patientId) {
          rem.preferred_language = patient.preferred_language;
        }
      }
    }

    if (mockStore.contacts[patientId]) {
      if (updates.caregiver_name !== undefined) {
        mockStore.contacts[patientId].caregiver.name = updates.caregiver_name;
      }
      if (updates.caregiver_phone !== undefined) {
        mockStore.contacts[patientId].caregiver.phone = updates.caregiver_phone;
        mockStore.contacts[patientId].caregiver.available = Boolean(updates.caregiver_phone);
      }
      if (updates.family_phone !== undefined) {
        mockStore.contacts[patientId].family.phone = updates.family_phone;
        mockStore.contacts[patientId].family.available = Boolean(updates.family_phone);
      }
      if (updates.emergency_phone !== undefined) {
        mockStore.contacts[patientId].ambulance.phone = updates.emergency_phone;
        mockStore.contacts[patientId].ambulance.available = Boolean(updates.emergency_phone);
      }
    }

    persistMockStore();
    return patient;
  },

  getMockExtractionTemplate() {
    assertDataModeSupported();
    return JSON.parse(JSON.stringify(mockStore.extractedTemplates[0]));
  },

  saveApprovedPrescription(approvedPayload) {
    assertDataModeSupported();
    const record = {
      prescription_id: `rx-verified-${String(mockStore.prescriptions.length + 1).padStart(3, '0')}`,
      ...approvedPayload,
      status: 'approved',
      approved_at: new Date().toISOString(),
    };
    mockStore.prescriptions.push(record);
    persistMockStore();
    return record;
  },

  getPrescriptionsByPatient(patientId) {
    assertDataModeSupported();
    return mockStore.prescriptions.filter((rx) => rx.patient_id === patientId);
  },

  getRemindersByPatient(patientId) {
    assertDataModeSupported();
    return mockStore.activeReminders.filter(
      (rem) => rem.patient_id === patientId && rem.confirmation_status !== 'confirmed'
    );
  },

  confirmDose(doseId) {
    assertDataModeSupported();
    const nowIso = new Date().toISOString();
    let updatedItem = null;

    const reminder = mockStore.activeReminders.find((r) => r.dose_id === doseId);
    if (reminder) {
      reminder.confirmation_status = 'confirmed';
      reminder.confirmed_at = nowIso;
      reminder.confirmation_source = 'patient_reported';
      updatedItem = { ...reminder };
    }

    const scheduled = mockStore.scheduledDoses.find((d) => d.dose_id === doseId);
    if (scheduled) {
      scheduled.confirmation_status = 'confirmed';
      scheduled.confirmed_at = nowIso;
      scheduled.confirmation_source = 'patient_reported';
    }

    const historyItem = mockStore.history.find((h) => h.dose_id === doseId);
    if (historyItem) {
      historyItem.confirmation_status = 'confirmed';
      historyItem.confirmed_at = nowIso;
      historyItem.confirmation_source = 'patient_reported';
      updatedItem = updatedItem || { ...historyItem };
    } else if (reminder) {
      const entry = {
        dose_id: reminder.dose_id,
        patient_id: reminder.patient_id,
        medication_id: reminder.medication_id,
        medicine_name: reminder.medicine_name,
        medicine_type: reminder.medicine_type,
        medicine_packaging_image_url: reminder.medicine_packaging_image_url,
        dosage_quantity: reminder.dosage_quantity,
        dosage_unit: reminder.dosage_unit,
        time_category: reminder.time_category,
        food_instruction: reminder.food_instruction,
        scheduled_at: reminder.scheduled_at,
        confirmed_at: nowIso,
        confirmation_status: 'confirmed',
        confirmation_source: 'patient_reported',
        reminder_count: reminder.reminder_count,
      };
      mockStore.history.unshift(entry);
      updatedItem = entry;
    }

    if (updatedItem) {
      persistMockStore();
    }
    return updatedItem;
  },

  getHistoryByPatient(patientId) {
    assertDataModeSupported();
    return mockStore.history.filter((item) => item.patient_id === patientId);
  },
};
