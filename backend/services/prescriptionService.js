import { dataRepository } from '../repositories/dataRepository.js';

/**
 * Prescription service:
 * - Mock extraction clearly marked until the Gemini extraction developer connects.
 * - Strictly preserves null/unreadable fields; never silently defaults medical instructions.
 * - Requires pharmacist confirmation before scheduling approval.
 */
export const prescriptionService = {
  extractMockPrescription({ imageUrl, patientId }) {
    const template = dataRepository.getMockExtractionTemplate();
    return {
      ...template,
      patient_id: patientId || null,
      original_prescription_image_url: imageUrl || template.original_prescription_image_url,
      is_mock_extraction: true,
      notice:
        'Mock extraction response. Replace with external Gemini extraction integration.',
    };
  },

  approvePrescription({ pharmacistId, payload }) {
    if (!payload.patient_id) {
      const error = new Error('patient_id is required to approve a prescription.');
      error.statusCode = 400;
      throw error;
    }

    if (!Array.isArray(payload.medicines) || payload.medicines.length === 0) {
      const error = new Error('At least one verified medicine is required.');
      error.statusCode = 400;
      throw error;
    }

    // Validate that the pharmacist has explicitly confirmed all required scheduling fields
    // without silently filling missing values.
    for (const [idx, med] of payload.medicines.entries()) {
      const label = med.medicine_name || `Medicine #${idx + 1}`;
      if (!med.medicine_name) {
        const error = new Error(`${label}: medicine_name is required.`);
        error.statusCode = 400;
        throw error;
      }
      if (!med.medicine_type) {
        const error = new Error(`${label}: pharmacist must confirm medicine_type.`);
        error.statusCode = 400;
        throw error;
      }
      if (!med.medicine_packaging_image_url) {
        const error = new Error(
          `${label}: pharmacist must register actual medicine packaging photograph.`
        );
        error.statusCode = 400;
        throw error;
      }
      if (!med.treatment_start_date || !med.treatment_end_date) {
        const error = new Error(
          `${label}: treatment_start_date and treatment_end_date must be confirmed.`
        );
        error.statusCode = 400;
        throw error;
      }
      const hasAnyTiming = Boolean(
        med.breakfast_timing ||
          med.lunch_timing ||
          med.dinner_timing ||
          med.other_time_instructions
      );
      if (!hasAnyTiming) {
        const error = new Error(
          `${label}: pharmacist must confirm at least one exact reminder timing.`
        );
        error.statusCode = 400;
        throw error;
      }
    }

    const saved = dataRepository.saveApprovedPrescription({
      patient_id: payload.patient_id,
      approved_by_pharmacist_id: pharmacistId,
      original_prescription_image_url: payload.original_prescription_image_url || null,
      raw_extracted_info: payload.raw_extracted_info || null,
      medicines: payload.medicines,
    });

    return {
      approved: true,
      storage_mode: 'mock',
      scheduling_note:
        'Verified prescription stored in mock storage. External Supabase scheduler will generate active doses.',
      prescription: saved,
    };
  },

  getPatientPrescriptions(patientId) {
    return dataRepository.getPrescriptionsByPatient(patientId);
  },
};
