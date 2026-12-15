import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  Camera,
  Check,
  CheckCircle2,
  FileImage,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { audioManager } from '../../services/audioManager.js';
import { prescriptionService } from '../../services/prescriptionService.js';
import { HeartEcgLogo, LavenderWaveBackground } from '../../components/Pictograms.jsx';

const TOPICAL_TYPES = new Set(['ointment', 'cream', 'gel', 'lotion']);
const SUPPORTED_PICTOGRAM_TYPES = new Set(['tablet', 'tonic']);

const FOOD_OPTIONS = [
  { value: 'before_food', label: 'Before Food' },
  { value: 'after_food', label: 'After Food' },
  { value: 'with_food', label: 'With Food' },
  { value: 'not_applicable', label: 'Not Applicable' },
  { value: 'unspecified', label: 'Unspecified' },
];

const MEDICINE_TYPE_OPTIONS = [
  { value: '', label: 'Select medicine type' },
  { value: 'tablet', label: 'Tablet' },
  { value: 'tonic', label: 'Tonic / Syrup' },
  { value: 'capsule', label: 'Capsule' },
  { value: 'ointment', label: 'Ointment (Topical)' },
  { value: 'cream', label: 'Cream (Topical)' },
  { value: 'drops', label: 'Drops' },
  { value: 'injection', label: 'Injection' },
  { value: 'inhaler', label: 'Inhaler' },
  { value: 'other', label: 'Other' },
];

const SUCCESS_VOICE_TEXT = {
  en: 'Your medication reminders have been scheduled successfully.',
  ta: 'உங்கள் மருந்து நினைவூட்டல்கள் வெற்றிகரமாக அமைக்கப்பட்டுள்ளன.',
};

function computeEndDateFromDuration(startDate, durationStr) {
  if (!startDate || !durationStr) return null;
  const match = String(durationStr).match(/(\d+)\s*(day|days|d|week|weeks|w)/i);
  if (!match) return null;
  const rawNum = Number(match[1]);
  if (!Number.isFinite(rawNum) || rawNum <= 0) return null;
  const isWeeks = match[2].toLowerCase().startsWith('w');
  const totalDays = isWeeks ? rawNum * 7 : rawNum;
  const start = new Date(`${startDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime())) return null;
  const end = new Date(start.getTime() + Math.max(0, totalDays - 1) * 86400000);
  return end.toISOString().slice(0, 10);
}

function mapFoodInstructionToBooleans(foodInstruction) {
  if (foodInstruction === 'before_food') {
    return { before_food: true, after_food: false, with_food: false };
  }
  if (foodInstruction === 'after_food') {
    return { before_food: false, after_food: true, with_food: false };
  }
  if (foodInstruction === 'with_food') {
    return { before_food: false, after_food: false, with_food: true };
  }
  if (foodInstruction === 'not_applicable') {
    return { before_food: false, after_food: false, with_food: false };
  }
  return { before_food: null, after_food: null, with_food: null };
}

function prepareMedicinesFromExtraction(result, patient) {
  const today = new Date().toISOString().slice(0, 10);

  return (result?.medicines || []).map((med) => {
    const inferredFood =
      med.food_instruction ||
      (med.before_food === true
        ? 'before_food'
        : med.after_food === true
          ? 'after_food'
          : med.with_food === true
            ? 'with_food'
            : TOPICAL_TYPES.has(med.medicine_type)
              ? 'not_applicable'
              : 'unspecified');

    const derivedEndDate = computeEndDateFromDuration(today, med.duration);

    return {
      ...med,
      food_instruction: inferredFood,
      ...mapFoodInstructionToBooleans(inferredFood),
      breakfast_timing: med.breakfast_timing ? (patient?.morning_time || '07:30') : null,
      lunch_timing: med.lunch_timing ? (patient?.afternoon_time || '12:00') : null,
      dinner_timing: med.dinner_timing ? (patient?.night_time || '19:00') : null,
      medicine_packaging_image_url: null,
      packagingFile: null,
      treatment_start_date: today,
      treatment_end_date: derivedEndDate,
    };
  });
}

function createEmptyMedicine() {
  const today = new Date().toISOString().slice(0, 10);
  return {
    temp_id: `med-manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    medicine_name: null,
    brand_name: null,
    generic_name: null,
    strength: null,
    dosage_quantity: null,
    dosage_unit: null,
    administration_route: null,
    frequency: null,
    duration: null,
    food_instruction: 'unspecified',
    before_food: null,
    after_food: null,
    with_food: null,
    breakfast_timing: null,
    lunch_timing: null,
    dinner_timing: null,
    other_time_instructions: null,
    additional_instructions: null,
    medicine_type: null,
    medicine_packaging_image_url: null,
    packagingFile: null,
    treatment_start_date: today,
    treatment_end_date: null,
    unreadable_fields: [],
    missing_fields: [],
    field_review_metadata: {},
  };
}

function ScheduleSuccessPopup({ language }) {
  const ariaMsg = SUCCESS_VOICE_TEXT[language === 'ta' ? 'ta' : 'en'];

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={ariaMsg}
      className="medisense-lavender-bg fixed inset-0 z-50 flex items-center justify-center p-6"
    >
      <LavenderWaveBackground />

      <div className="relative z-10 flex items-center justify-center">
        {/* Subtle Expanding Success Rings */}
        <span
          aria-hidden="true"
          className="absolute w-48 h-48 rounded-full bg-emerald-400/20 animate-ping"
          style={{ animationDuration: '2s' }}
        />
        <span
          aria-hidden="true"
          className="absolute w-40 h-40 rounded-full border-4 border-emerald-400/45 bg-emerald-400/10"
        />

        {/* Large Green Circular Checkmark + Bell Emblem */}
        <div className="relative w-32 h-32 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 border-4 border-white shadow-[0_20px_50px_rgba(16,185,129,0.42)] flex items-center justify-center animate-[pulse_1.8s_ease-in-out_1]">
          <Check className="w-16 h-16 text-white stroke-[3.5]" />

          <div className="absolute -top-2 -right-2 w-12 h-12 rounded-full bg-white border-2 border-emerald-300 shadow-lg flex items-center justify-center text-purple-700">
            <BellRing className="w-6 h-6" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function PharmacistVerificationDashboard({
  embeddedPatient = null,
  embeddedPharmacistAuth = null,
  initialFile = null,
  initialPreviewUrl = null,
  initialExtraction = null,
  initialError = '',
  onApproved,
  onBack,
} = {}) {
  const navigate = useNavigate();
  const { language, patientProfile, refreshReminders } = useApp();

  const patient = embeddedPatient || patientProfile;
  const authToken = embeddedPharmacistAuth?.token;
  const effectiveLang = language === 'ta' ? 'ta' : 'en';

  const [selectedFile, setSelectedFile] = useState(() => initialFile || null);
  const [previewImageUrl, setPreviewImageUrl] = useState(() => initialPreviewUrl || null);
  const [extraction, setExtraction] = useState(() => initialExtraction || null);
  const [medicines, setMedicines] = useState(() =>
    initialExtraction ? prepareMedicinesFromExtraction(initialExtraction, patient) : []
  );
  const [loadingExtract, setLoadingExtract] = useState(false);
  const [approving, setApproving] = useState(false);
  const [approvalSuccess, setApprovalSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState(() => initialError || '');

  const completionTimerRef = useRef(null);
  const objectUrlRef = useRef(null);

  useEffect(() => {
    return () => {
      if (completionTimerRef.current) clearTimeout(completionTimerRef.current);
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  const prefMorning = patient?.morning_time ? String(patient.morning_time).slice(0, 5) : '07:30';
  const prefAfternoon = patient?.afternoon_time ? String(patient.afternoon_time).slice(0, 5) : '12:00';
  const prefNight = patient?.night_time ? String(patient.night_time).slice(0, 5) : '19:00';

  const handlePrescriptionFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setPreviewImageUrl(URL.createObjectURL(file));
    setErrorMessage('');
  };

  const handleRunExtraction = async () => {
    if (!selectedFile) {
      setErrorMessage('Please upload or capture a prescription image first.');
      return;
    }
    setLoadingExtract(true);
    setErrorMessage('');
    try {
      const result = await prescriptionService.extractPrescription({
        file: selectedFile,
        authToken,
      });
      setExtraction(result);
      setMedicines(prepareMedicinesFromExtraction(result, patient));
    } catch (err) {
      setErrorMessage(err.message || 'Gemini extraction failed. You can retry or add medicines.');
    } finally {
      setLoadingExtract(false);
    }
  };

  const updateMedFields = (idx, patch) => {
    setMedicines((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, ...patch } : m))
    );
  };

  const handleTypeChange = (idx, nextType) => {
    const typeVal = nextType || null;
    const isTopical = TOPICAL_TYPES.has(typeVal);
    setMedicines((prev) =>
      prev.map((m, i) => {
        if (i !== idx) return m;
        const nextFood =
          isTopical && m.food_instruction === 'unspecified'
            ? 'not_applicable'
            : m.food_instruction;
        return {
          ...m,
          medicine_type: typeVal,
          food_instruction: nextFood,
          ...mapFoodInstructionToBooleans(nextFood),
        };
      })
    );
  };

  const handleFoodChange = (idx, nextFood) => {
    updateMedFields(idx, {
      food_instruction: nextFood,
      ...mapFoodInstructionToBooleans(nextFood),
    });
  };

  const toggleMealSlot = (idx, field, refTime) => {
    setMedicines((prev) =>
      prev.map((m, i) =>
        i === idx ? { ...m, [field]: m[field] ? null : refTime } : m
      )
    );
  };

  const handlePackagingUpload = (idx, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const previewUrl = URL.createObjectURL(file);
    updateMedFields(idx, {
      packagingFile: file,
      medicine_packaging_image_url: previewUrl,
    });
  };

  const playSuccessAudioAndNavigate = async () => {
    const text = SUCCESS_VOICE_TEXT[effectiveLang];
    let finished = false;
    const completeNavigation = () => {
      if (finished) return;
      finished = true;
      if (completionTimerRef.current) {
        clearTimeout(completionTimerRef.current);
        completionTimerRef.current = null;
      }
      audioManager.stopAll();
      if (onApproved) {
        onApproved();
      } else {
        navigate('/home');
      }
    };

    completionTimerRef.current = setTimeout(completeNavigation, 6500);
    audioManager.unlock();
    audioManager.stopAll();
    audioManager.playTone('confirm');

    await audioManager.playVoice({
      channel: 'ui',
      language: effectiveLang,
      text,
      onEnded: completeNavigation,
    });
  };

  const handleApprovePrescription = async (e) => {
    e.preventDefault();
    if (!patient?.id) {
      setErrorMessage('Active patient session is required.');
      return;
    }

    // Client-side pre-check so the pharmacist sees clear feedback before submitting
    for (let idx = 0; idx < medicines.length; idx += 1) {
      const m = medicines[idx];
      const label = m.medicine_name || `Medicine #${idx + 1}`;
      if (!m.medicine_name?.trim()) {
        setErrorMessage(`${label}: Please enter the medicine name.`);
        return;
      }
      if (!m.medicine_type) {
        setErrorMessage(`${label}: Please select the medicine type.`);
        return;
      }
      const isTopical = TOPICAL_TYPES.has(m.medicine_type);
      const isOralSupported = SUPPORTED_PICTOGRAM_TYPES.has(m.medicine_type) || m.medicine_type === 'capsule';
      if (!isTopical && isOralSupported && (!m.food_instruction || m.food_instruction === 'unspecified')) {
        setErrorMessage(`${label}: Please select a food instruction (or Not Applicable).`);
        return;
      }
      if (isOralSupported && !(Number(m.dosage_quantity) > 0)) {
        setErrorMessage(`${label}: Please confirm the dosage quantity.`);
        return;
      }
      if (!m.breakfast_timing && !m.lunch_timing && !m.dinner_timing) {
        setErrorMessage(`${label}: Please select at least one timing (Morning, Afternoon, or Night).`);
        return;
      }
      if (!m.treatment_start_date || !m.treatment_end_date) {
        setErrorMessage(`${label}: Please set both treatment start date and end date.`);
        return;
      }
      if (m.treatment_end_date < m.treatment_start_date) {
        setErrorMessage(`${label}: Treatment end date must be on or after the start date.`);
        return;
      }
      if (!m.packagingFile && !m.medicine_packaging_image_url) {
        setErrorMessage(`${label}: Please upload the actual medicine packaging photo.`);
        return;
      }
    }

    setApproving(true);
    setErrorMessage('');

    try {
      const result = await prescriptionService.approvePrescription({
        patient_id: patient.id,
        prescriptionFile: selectedFile,
        original_prescription_image_url: null,
        raw_extracted_info: extraction?.raw_extracted_info || null,
        model_name: extraction?.model_name || 'manual',
        medicines,
        authToken,
      });

      if (!result?.approved || !(result?.schedules_created > 0)) {
        throw new Error('Prescription could not be confirmed for scheduling. Please retry.');
      }

      await refreshReminders(patient.id).catch(() => {});
      setApprovalSuccess(true);
      await playSuccessAudioAndNavigate();
    } catch (err) {
      setApprovalSuccess(false);
      setErrorMessage(err.message || 'Could not save prescription & schedules. Your entries are preserved—please retry.');
      audioManager.playTone('warning');
    } finally {
      setApproving(false);
    }
  };

  if (approvalSuccess) {
    return <ScheduleSuccessPopup language={effectiveLang} />;
  }

  return (
    <div className="medisense-lavender-bg relative min-h-[100dvh] text-purple-950 px-4 py-5">
      <LavenderWaveBackground />

      <div className="relative z-10 max-w-6xl mx-auto space-y-5">
        {/* Clean Header */}
        <header className="rounded-[28px] bg-white/95 backdrop-blur-xl border border-white px-5 py-4 flex flex-wrap items-center justify-between gap-3 shadow-[0_14px_34px_rgba(91,33,182,0.12)]">
          <div className="flex items-center gap-3">
            <HeartEcgLogo className="w-11 h-11 shrink-0" />
            <div>
              <h1 className="text-lg font-bold text-purple-950">
                Verify & Schedule Prescription
              </h1>
              <p className="text-xs text-purple-700/80">
                Patient: <span className="font-semibold text-purple-950">{patient?.name || 'Patient'}</span>
                {patient?.phone_number ? ` (${patient.phone_number})` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => (onBack ? onBack() : navigate('/home'))}
            className="px-4 py-2.5 rounded-xl bg-purple-100 border border-purple-200 text-purple-900 text-xs font-bold flex items-center gap-1.5 hover:bg-purple-200/70"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
        </header>

        {/* Actions Bar */}
        <section className="rounded-[28px] bg-white/95 border border-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-[0_12px_30px_rgba(91,33,182,0.1)]">
          <div className="flex flex-wrap items-center gap-3">
            <label className="cursor-pointer px-4 py-2.5 rounded-2xl bg-purple-50 border border-purple-200 hover:border-purple-400 text-xs font-bold text-purple-900 flex items-center gap-2">
              <Upload className="w-4 h-4 text-purple-600" />
              {selectedFile ? 'Change Prescription Photo' : 'Upload Prescription'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={handlePrescriptionFile}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={handleRunExtraction}
              disabled={loadingExtract || !selectedFile}
              className="px-4 py-2.5 rounded-2xl bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-2 shadow-[0_8px_20px_rgba(109,40,217,0.28)]"
            >
              <Sparkles className="w-4 h-4" />
              {loadingExtract ? 'Extracting...' : 'Re-Extract (Gemini)'}
            </button>

            <button
              type="button"
              onClick={() => setMedicines((prev) => [...prev, createEmptyMedicine()])}
              className="px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-800 font-bold text-xs flex items-center gap-1.5 hover:bg-emerald-100"
            >
              <Plus className="w-4 h-4" />
              Add Medicine
            </button>
          </div>

          <p className="text-xs text-purple-700 font-medium">
            Meal references: Morning {prefMorning} · Afternoon {prefAfternoon} · Night {prefNight}
          </p>
        </section>

        {errorMessage && (
          <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Original Prescription Image for Side-by-Side Comparison */}
          <div className="lg:col-span-4">
            <div className="rounded-[28px] bg-white/95 border border-white p-4 shadow-[0_12px_28px_rgba(91,33,182,0.1)] sticky top-4">
              <h2 className="text-sm font-bold text-purple-900 mb-3 flex items-center gap-2">
                <FileImage className="w-4 h-4 text-purple-600" />
                Original Prescription
              </h2>
              <div className="rounded-2xl bg-purple-50/70 border border-purple-200/70 min-h-[240px] flex items-center justify-center overflow-hidden p-2">
                {previewImageUrl ? (
                  <img
                    src={previewImageUrl}
                    alt="Uploaded prescription"
                    className="w-full h-auto rounded-xl object-contain"
                  />
                ) : (
                  <span className="text-xs text-purple-500">No prescription image uploaded.</span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Essential Medicine Verification Form */}
          <form onSubmit={handleApprovePrescription} className="lg:col-span-8 space-y-5">
            {medicines.length === 0 ? (
              <div className="rounded-[28px] bg-white/90 border-2 border-dashed border-purple-300 p-10 text-center text-sm text-purple-700">
                No medicines extracted automatically. Click <strong>Add Medicine</strong> above to verify and schedule manually.
              </div>
            ) : (
              medicines.map((med, idx) => {
                const unclearSet = new Set(med.unreadable_fields || []);
                const isTopical = TOPICAL_TYPES.has(med.medicine_type);
                const isSupportedPictogram = SUPPORTED_PICTOGRAM_TYPES.has(med.medicine_type);
                const isUnsupported = Boolean(med.medicine_type && !isSupportedPictogram);

                const needsNameReview = !med.medicine_name?.trim() || unclearSet.has('medicine_name');
                const needsTypeReview = !med.medicine_type;
                const needsDosageReview =
                  !isTopical &&
                  (isSupportedPictogram || med.medicine_type === 'capsule') &&
                  (!(Number(med.dosage_quantity) > 0) || unclearSet.has('dosage_quantity'));
                const needsFoodReview =
                  !isTopical &&
                  (isSupportedPictogram || med.medicine_type === 'capsule') &&
                  (!med.food_instruction || med.food_instruction === 'unspecified');
                const needsScheduleReview =
                  !med.breakfast_timing && !med.lunch_timing && !med.dinner_timing;
                const needsDateReview = !med.treatment_start_date || !med.treatment_end_date;
                const needsPhotoReview = !med.packagingFile && !med.medicine_packaging_image_url;

                // Show non-null clinical metadata as compact reference when extracted
                const referenceBits = [
                  med.brand_name && `Brand: ${med.brand_name}`,
                  med.generic_name && `Generic: ${med.generic_name}`,
                  med.frequency && `Freq: ${med.frequency}`,
                  med.duration && `Duration: ${med.duration}`,
                  med.administration_route && `Route: ${med.administration_route}`,
                ].filter(Boolean);

                return (
                  <div
                    key={med.temp_id || idx}
                    className="rounded-[28px] bg-white/95 border border-white p-5 space-y-4 shadow-[0_12px_30px_rgba(91,33,182,0.1)]"
                  >
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-3 border-b border-purple-100 pb-3">
                      <div>
                        <h3 className="text-base font-bold text-purple-950">
                          Medicine #{idx + 1}{med.medicine_name ? `: ${med.medicine_name}` : ''}
                        </h3>
                        {referenceBits.length > 0 && (
                          <p className="text-[11px] text-purple-700/80 mt-0.5">
                            {referenceBits.join(' · ')}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setMedicines((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-2 rounded-xl text-red-500 hover:bg-red-50"
                        title="Remove medicine"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Row 1: Medicine Name, Strength, Medicine Type */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-purple-900 mb-1">
                          Medicine Name *
                          {needsNameReview && <span className="ml-1 text-amber-600">(Review)</span>}
                        </label>
                        <input
                          type="text"
                          value={med.medicine_name ?? ''}
                          placeholder="e.g. Paracetamol"
                          onChange={(e) =>
                            updateMedFields(idx, { medicine_name: e.target.value || null })
                          }
                          className={`w-full rounded-xl px-3 py-2.5 text-xs text-purple-950 border ${
                            needsNameReview
                              ? 'border-amber-400 bg-amber-50/50'
                              : 'border-purple-200 bg-purple-50/60'
                          }`}
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-purple-900 mb-1">
                          Strength
                        </label>
                        <input
                          type="text"
                          value={med.strength ?? ''}
                          placeholder="e.g. 500 mg"
                          onChange={(e) =>
                            updateMedFields(idx, { strength: e.target.value || null })
                          }
                          className="w-full rounded-xl bg-purple-50/60 border border-purple-200 px-3 py-2.5 text-xs text-purple-950"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-purple-900 mb-1">
                          Medicine Type *
                          {needsTypeReview && <span className="ml-1 text-amber-600">(Required)</span>}
                        </label>
                        <select
                          value={med.medicine_type || ''}
                          onChange={(e) => handleTypeChange(idx, e.target.value)}
                          className={`w-full rounded-xl px-3 py-2.5 text-xs text-purple-950 border ${
                            needsTypeReview
                              ? 'border-amber-400 bg-amber-50/50'
                              : 'border-purple-200 bg-purple-50/60'
                          }`}
                        >
                          {MEDICINE_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Guidance Banner for Topical / Unsupported Medicine Types */}
                    {isUnsupported && (
                      <div className="rounded-2xl bg-purple-50 border border-purple-200 px-3.5 py-2.5 text-xs text-purple-900 flex items-start gap-2">
                        <ShieldAlert className="w-4 h-4 text-purple-700 shrink-0 mt-0.5" />
                        <span>
                          {isTopical
                            ? 'Topical medicine selected: food instructions are optional, and patient reminders will use spoken guidance & pharmacist/caregiver assistance instead of tablet or tonic pictograms.'
                            : 'Non-tablet/tonic type selected: patient reminders will provide spoken guidance and pharmacist/caregiver assistance rather than tablet or tonic pictograms.'}
                        </span>
                      </div>
                    )}

                    {/* Row 2: Dosage Quantity, Dosage Unit, Single Food Instruction Selector */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {!isTopical && (
                        <>
                          <div>
                            <label className="block text-[11px] font-semibold text-purple-900 mb-1">
                              Dosage Quantity
                              {needsDosageReview && <span className="ml-1 text-amber-600">(Review)</span>}
                            </label>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={med.dosage_quantity ?? ''}
                              placeholder={med.medicine_type === 'tonic' ? 'e.g. 5' : 'e.g. 1'}
                              onChange={(e) =>
                                updateMedFields(idx, {
                                  dosage_quantity: e.target.value === '' ? null : Number(e.target.value),
                                })
                              }
                              className={`w-full rounded-xl px-3 py-2.5 text-xs text-purple-950 border ${
                                needsDosageReview
                                  ? 'border-amber-400 bg-amber-50/50'
                                  : 'border-purple-200 bg-purple-50/60'
                              }`}
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-purple-900 mb-1">
                              Dosage Unit
                            </label>
                            <input
                              type="text"
                              value={med.dosage_unit ?? ''}
                              placeholder={med.medicine_type === 'tonic' ? 'e.g. ml' : 'e.g. tablet'}
                              onChange={(e) =>
                                updateMedFields(idx, { dosage_unit: e.target.value || null })
                              }
                              className="w-full rounded-xl bg-purple-50/60 border border-purple-200 px-3 py-2.5 text-xs text-purple-950"
                            />
                          </div>
                        </>
                      )}

                      <div className={isTopical ? 'sm:col-span-3' : ''}>
                        <label className="block text-[11px] font-semibold text-purple-900 mb-1">
                          Food Instruction {isTopical ? '(Optional)' : '*'}
                          {needsFoodReview && <span className="ml-1 text-amber-600">(Review)</span>}
                        </label>
                        <select
                          value={med.food_instruction || 'unspecified'}
                          onChange={(e) => handleFoodChange(idx, e.target.value)}
                          className={`w-full rounded-xl px-3 py-2.5 text-xs text-purple-950 border ${
                            needsFoodReview
                              ? 'border-amber-400 bg-amber-50/50'
                              : 'border-purple-200 bg-purple-50/60'
                          }`}
                        >
                          {FOOD_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Row 3: Morning / Afternoon / Night Schedule & Approved Timings */}
                    <div>
                      <label className="block text-[11px] font-semibold text-purple-900 mb-1.5">
                        Daily Schedule & Reminder Timings *
                        {needsScheduleReview && <span className="ml-1 text-amber-600">(Select at least one)</span>}
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {[
                          { key: 'breakfast_timing', label: 'Morning', refTime: prefMorning },
                          { key: 'lunch_timing', label: 'Afternoon', refTime: prefAfternoon },
                          { key: 'dinner_timing', label: 'Night', refTime: prefNight },
                        ].map((slot) => {
                          const enabled = Boolean(med[slot.key]);
                          return (
                            <div
                              key={slot.key}
                              className={`rounded-2xl border p-3 transition ${
                                enabled
                                  ? 'bg-purple-50 border-purple-400'
                                  : needsScheduleReview
                                    ? 'bg-amber-50/35 border-amber-300'
                                    : 'bg-purple-50/35 border-purple-200'
                              }`}
                            >
                              <label className="flex items-center justify-between gap-2 cursor-pointer">
                                <span className="text-xs font-bold text-purple-950">{slot.label}</span>
                                <input
                                  type="checkbox"
                                  checked={enabled}
                                  onChange={() => toggleMealSlot(idx, slot.key, slot.refTime)}
                                  className="w-4 h-4 accent-purple-700"
                                />
                              </label>
                              {enabled ? (
                                <input
                                  type="time"
                                  value={med[slot.key]}
                                  onChange={(e) =>
                                    updateMedFields(idx, { [slot.key]: e.target.value || null })
                                  }
                                  className="mt-2 w-full rounded-xl bg-white border border-purple-300 px-2.5 py-1.5 text-xs text-purple-950"
                                />
                              ) : (
                                <p className="mt-1.5 text-[11px] text-purple-600/80">
                                  Patient pref: {slot.refTime}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Row 4: Treatment Dates & Additional Instructions */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-purple-900 mb-1">
                          Treatment Start Date *
                          {!med.treatment_start_date && <span className="ml-1 text-amber-600">(Required)</span>}
                        </label>
                        <input
                          type="date"
                          value={med.treatment_start_date || ''}
                          onChange={(e) =>
                            updateMedFields(idx, { treatment_start_date: e.target.value || null })
                          }
                          className={`w-full rounded-xl px-3 py-2.5 text-xs text-purple-950 border ${
                            !med.treatment_start_date
                              ? 'border-amber-400 bg-amber-50/50'
                              : 'border-purple-200 bg-purple-50/60'
                          }`}
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-purple-900 mb-1">
                          Treatment End Date *
                          {needsDateReview && <span className="ml-1 text-amber-600">(Required)</span>}
                        </label>
                        <input
                          type="date"
                          value={med.treatment_end_date || ''}
                          min={med.treatment_start_date || undefined}
                          onChange={(e) =>
                            updateMedFields(idx, { treatment_end_date: e.target.value || null })
                          }
                          className={`w-full rounded-xl px-3 py-2.5 text-xs text-purple-950 border ${
                            !med.treatment_end_date
                              ? 'border-amber-400 bg-amber-50/50'
                              : 'border-purple-200 bg-purple-50/60'
                          }`}
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-purple-900 mb-1">
                          Additional Instructions
                        </label>
                        <input
                          type="text"
                          value={med.additional_instructions ?? ''}
                          placeholder="Optional note"
                          onChange={(e) =>
                            updateMedFields(idx, { additional_instructions: e.target.value || null })
                          }
                          className="w-full rounded-xl bg-purple-50/60 border border-purple-200 px-3 py-2.5 text-xs text-purple-950"
                        />
                      </div>
                    </div>

                    {/* Row 5: Actual Medicine Packaging Photograph */}
                    <div
                      className={`rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                        needsPhotoReview
                          ? 'bg-amber-50/45 border-amber-300'
                          : 'bg-purple-50/75 border-purple-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold flex items-center gap-2 shadow-sm">
                          <Camera className="w-4 h-4" />
                          {med.medicine_packaging_image_url
                            ? 'Change Packaging Photo'
                            : 'Upload Medicine Packaging Photo *'}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            capture="environment"
                            onChange={(e) => handlePackagingUpload(idx, e)}
                            className="hidden"
                          />
                        </label>

                        {needsPhotoReview && (
                          <span className="text-xs font-semibold text-amber-700">
                            Packaging photo required
                          </span>
                        )}
                      </div>

                      {med.medicine_packaging_image_url && (
                        <img
                          src={med.medicine_packaging_image_url}
                          alt="Uploaded medicine packaging"
                          className="h-16 w-24 rounded-xl bg-white object-contain border border-purple-300 p-1"
                        />
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {medicines.length > 0 && (
              <button
                type="submit"
                disabled={approving}
                className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-[0_12px_28px_rgba(5,150,105,0.28)]"
              >
                <CheckCircle2 className="w-5 h-5" />
                {approving
                  ? 'Saving & Scheduling Reminders...'
                  : 'Approve & Schedule Reminders'}
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
