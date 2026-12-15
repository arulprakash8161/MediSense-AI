import { dataRepository } from '../repositories/dataRepository.js';

function sanitizePatient(patient) {
  if (!patient) return null;
  const { mock_pin, ...safe } = patient;
  return safe;
}

export const patientService = {
  getPatientById(patientId) {
    const patient = dataRepository.findPatientById(patientId);
    if (!patient) {
      const error = new Error(`Patient not found: ${patientId}`);
      error.statusCode = 404;
      throw error;
    }
    return sanitizePatient(patient);
  },

  getContacts(patientId) {
    const contacts = dataRepository.getPatientContacts(patientId);
    if (!contacts) {
      const error = new Error(`Contacts not found for patient: ${patientId}`);
      error.statusCode = 404;
      throw error;
    }
    return contacts;
  },

  updatePreferences(patientId, updates) {
    const updated = dataRepository.updatePatientPreferences(patientId, updates);
    if (!updated) {
      const error = new Error(`Patient not found: ${patientId}`);
      error.statusCode = 404;
      throw error;
    }
    return sanitizePatient(updated);
  },
};
