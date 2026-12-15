import { dataRepository } from '../repositories/dataRepository.js';

export const reminderService = {
  getPendingReminders(patientId) {
    return dataRepository.getRemindersByPatient(patientId);
  },

  confirmDose(doseId) {
    if (!doseId) {
      const error = new Error('doseId is required.');
      error.statusCode = 400;
      throw error;
    }

    const updated = dataRepository.confirmDose(doseId);
    if (!updated) {
      const error = new Error(`Scheduled dose not found: ${doseId}`);
      error.statusCode = 404;
      throw error;
    }

    return {
      confirmed: true,
      dose_id: doseId,
      confirmation_status: 'confirmed',
      confirmation_source: 'patient_reported',
      confirmed_at: updated.confirmed_at,
      dose: updated,
    };
  },

  getHistory(patientId) {
    return dataRepository.getHistoryByPatient(patientId);
  },
};
