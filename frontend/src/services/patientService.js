import { apiRequest } from './apiClient.js';

export function mapLanguageToCode(val) {
  const s = String(val || '').trim().toLowerCase();
  return s === 'ta' || s === 'tamil' ? 'ta' : 'en';
}

export function mapLanguageToDb(val) {
  return mapLanguageToCode(val) === 'ta' ? 'Tamil' : 'English';
}

export function normalizePatientProfile(raw) {
  if (!raw) return null;
  const langCode = mapLanguageToCode(raw.preferred_language);
  return {
    ...raw,
    preferred_language: langCode,
    preferred_language_db: mapLanguageToDb(raw.preferred_language),
    caregiver_phone: raw.caretaker_number || raw.caregiver_phone || '',
    family_phone: raw.family_contact_number || raw.family_phone || '',
    emergency_phone: raw.ambulance_contact_number || raw.emergency_phone || '108',
    audio_enabled: raw.audio_enabled ?? true,
    voice_speed: raw.voice_speed ?? 0.9,
  };
}

export const patientService = {
  async listPatients() {
    const rows = await apiRequest('/patients');
    return Array.isArray(rows) ? rows.map(normalizePatientProfile) : [];
  },

  async getProfile(patientId) {
    const data = await apiRequest(`/patients/${encodeURIComponent(patientId)}`);
    return normalizePatientProfile(data.patient || data);
  },

  async getContacts(patientId) {
    const data = await apiRequest(`/patients/${encodeURIComponent(patientId)}/contacts`);
    return data.contacts;
  },

  async updatePreferences(patientId, updates) {
    const body = { ...updates };
    if (body.preferred_language !== undefined) {
      body.preferred_language = mapLanguageToDb(body.preferred_language);
    }
    if (body.caregiver_phone !== undefined && body.caretaker_number === undefined) {
      body.caretaker_number = body.caregiver_phone;
    }
    if (body.family_phone !== undefined && body.family_contact_number === undefined) {
      body.family_contact_number = body.family_phone;
    }
    if (body.emergency_phone !== undefined && body.ambulance_contact_number === undefined) {
      body.ambulance_contact_number = body.emergency_phone;
    }

    const data = await apiRequest(`/patients/${encodeURIComponent(patientId)}/preferences`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    return normalizePatientProfile(data.patient || data);
  },
};
