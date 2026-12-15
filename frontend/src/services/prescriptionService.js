import { apiRequest } from './apiClient.js';

function normalizeExtractedMedicine(med, idx) {
  const sched = med.schedule || {};
  const food = med.food_instruction?.value || null;
  const doseStr = med.dose?.value || null;
  const qtyMatch = doseStr ? String(doseStr).match(/^\s*(\d+(?:\.\d+)?)/) : null;
  const unitVal = med.dosage_unit?.value || null;

  const unreadable = [];
  const missing = [];
  const reviewMeta = {};

  const checkField = (contractKey, fieldObj) => {
    if (!fieldObj) return;
    if (fieldObj.status === 'unclear') {
      unreadable.push(contractKey);
      reviewMeta[contractKey] = {
        status: 'unclear',
        source_text: fieldObj.source_text || null,
        note: fieldObj.source_text
          ? `Unclear handwriting: "${fieldObj.source_text}"`
          : 'Field marked unclear by Gemini extraction.',
      };
    } else if (fieldObj.status === 'not_present') {
      missing.push(contractKey);
    }
  };

  checkField('medicine_name', med.medicine_name);
  checkField('dosage_quantity', med.dose);
  checkField('strength', med.strength);
  checkField('dosage_unit', med.dosage_unit);
  checkField('administration_route', med.route);
  checkField('frequency', med.frequency);
  checkField('duration', med.duration);
  checkField('brand_name', med.brand_name);
  checkField('generic_name', med.generic_name);
  checkField('other_time_instructions', med.other_timing_instructions);

  if (med.food_instruction?.status === 'unclear') {
    unreadable.push('before_food', 'after_food', 'with_food');
  } else if (med.food_instruction?.status === 'not_present' || !food) {
    missing.push('before_food', 'after_food', 'with_food');
  }

  let inferredType = null;
  const routeOrUnit = `${unitVal || ''} ${med.route?.value || ''} ${med.medicine_name?.value || ''}`.toLowerCase();
  if (unitVal) {
    const u = unitVal.toLowerCase();
    if (u.includes('tab')) inferredType = 'tablet';
    else if (u.includes('ml') || u.includes('syrup') || u.includes('tonic')) inferredType = 'tonic';
    else if (u.includes('cap')) inferredType = 'capsule';
    else if (u.includes('drop')) inferredType = 'drops';
    else if (u.includes('ointment')) inferredType = 'ointment';
    else if (u.includes('cream')) inferredType = 'cream';
    else if (u.includes('inj')) inferredType = 'injection';
  } else if (routeOrUnit.includes('topical') || routeOrUnit.includes('ointment')) {
    inferredType = 'ointment';
  } else if (routeOrUnit.includes('cream')) {
    inferredType = 'cream';
  }

  const normalizedFood =
    food === 'before_food' || food === 'after_food' || food === 'with_food'
      ? food
      : 'unspecified';

  return {
    temp_id: `med-ext-${idx + 1}`,
    medicine_name: med.medicine_name?.value || null,
    brand_name: med.brand_name?.value || null,
    generic_name: med.generic_name?.value || null,
    strength: med.strength?.value || null,
    dosage: doseStr,
    dosage_quantity: qtyMatch ? Number(qtyMatch[1]) : null,
    dosage_unit: unitVal,
    administration_route: med.route?.value || null,
    frequency: med.frequency?.value || null,
    duration: med.duration?.value || null,
    food_instruction: normalizedFood,
    before_food: normalizedFood === 'before_food' ? true : normalizedFood === 'unspecified' ? null : false,
    after_food: normalizedFood === 'after_food' ? true : normalizedFood === 'unspecified' ? null : false,
    with_food: normalizedFood === 'with_food' ? true : normalizedFood === 'unspecified' ? null : false,
    breakfast_timing: sched.morning === true ? '07:30' : null,
    lunch_timing: sched.afternoon === true ? '12:00' : null,
    dinner_timing: sched.night === true ? '19:00' : null,
    other_time_instructions: med.other_timing_instructions?.value || null,
    additional_instructions: med.additional_instructions || null,
    medicine_type: inferredType,
    unreadable_fields: unreadable,
    missing_fields: missing,
    field_review_metadata: reviewMeta,
  };
}

export const prescriptionService = {
  async extractPrescription({ file, authToken }) {
    if (!file) {
      throw new Error('Please upload or capture a prescription image first.');
    }
    const formData = new FormData();
    formData.append('file', file);

    const data = await apiRequest('/prescriptions/extract-preview', {
      method: 'POST',
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
      body: formData,
    });

    const rawMeds = data.extraction?.medicines || [];
    return {
      source: data.model_name || 'gemini',
      model_name: data.model_name,
      review_required: data.review_required,
      uncertain_fields: data.uncertain_fields || [],
      raw_extracted_info: data.extraction,
      medicines: rawMeds.map(normalizeExtractedMedicine),
    };
  },

  async approvePrescription({
    patient_id,
    prescriptionFile,
    original_prescription_image_url,
    raw_extracted_info,
    model_name,
    medicines,
    authToken,
  }) {
    const formData = new FormData();
    if (prescriptionFile) {
      formData.append('prescription_image', prescriptionFile);
    }

    const sanitizedMeds = medicines.map((med, idx) => {
      if (med.packagingFile) {
        formData.append(`medicine_image_${idx}`, med.packagingFile);
      }
      const { packagingFile, ...rest } = med;
      return rest;
    });

    formData.append(
      'payload_json',
      JSON.stringify({
        patient_id,
        original_prescription_image_url,
        raw_extracted_info,
        model_name,
        medicines: sanitizedMeds,
      })
    );

    return apiRequest('/prescriptions/approve', {
      method: 'POST',
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
      body: formData,
    });
  },

  async getPatientPrescriptions(patientId) {
    const data = await apiRequest(`/patients/${encodeURIComponent(patientId)}/prescriptions`);
    return data.prescriptions || [];
  },
};
