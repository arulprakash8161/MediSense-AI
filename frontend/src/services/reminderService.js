import { apiRequest } from './apiClient.js';
import { mapLanguageToCode } from './patientService.js';

function mapReminderItem(med, group, response) {
  const prefLang = mapLanguageToCode(response?.preferred_language);
  return {
    dose_id: med.dose_id,
    patient_id: response.patient_id,
    medication_id: med.medicine_id,
    medicine_name: med.medicine_name_written,
    strength: med.strength || null,
    medicine_type: med.medicine_type || null,
    medicine_packaging_image_url: med.packaging_image_url || '',
    dosage_quantity: med.dosage_quantity ?? null,
    dosage_unit: med.dosage_unit || null,
    administration_route: med.route_of_administration || null,
    scheduled_at: med.scheduled_time || null,
    time_category: group.meal_slot,
    meal_category: med.food_relation || group.food_stage,
    food_instruction: med.food_relation || group.food_stage,
    other_time_instructions: med.other_time_instructions || null,
    additional_instructions: med.additional_instructions || null,
    preferred_language: prefLang,
    reminder_count: med.reminder_count ?? 0,
    confirmation_status: med.status || 'awaiting_confirmation',
  };
}

export const reminderService = {
  async getPendingReminders(patientId) {
    const data = await apiRequest(`/reminders/active/${encodeURIComponent(patientId)}`);
    const queue = [];
    if (data?.before_food_reminder?.medicines?.length) {
      for (const med of data.before_food_reminder.medicines) {
        queue.push(mapReminderItem(med, data.before_food_reminder, data));
      }
    }
    if (data?.after_food_reminder?.medicines?.length) {
      for (const med of data.after_food_reminder.medicines) {
        queue.push(mapReminderItem(med, data.after_food_reminder, data));
      }
    }
    return queue;
  },

  async confirmDose(patientId, doseId) {
    return apiRequest('/reminders/confirm', {
      method: 'POST',
      body: JSON.stringify({
        patient_id: patientId,
        dose_ids: [doseId],
      }),
    });
  },

  async getHistory(patientId) {
    const items = await apiRequest(`/patients/${encodeURIComponent(patientId)}/history`);
    return Array.isArray(items) ? items : [];
  },

  async devTrigger(patientId, action, mealSlot = 'morning') {
    return apiRequest('/scheduler/dev/trigger', {
      method: 'POST',
      body: JSON.stringify({
        patient_id: patientId,
        action,
        meal_slot: mealSlot,
      }),
    });
  },
};
