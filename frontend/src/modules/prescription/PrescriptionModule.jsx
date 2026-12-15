import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  Loader2,
  ShieldCheck,
  Stethoscope,
  Volume2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { useVoiceInstruction } from '../../hooks/useVoiceInstruction.js';
import { audioManager } from '../../services/audioManager.js';
import { authService } from '../../services/authService.js';
import { prescriptionService } from '../../services/prescriptionService.js';
import { PatientShell } from '../../components/PatientShell.jsx';
import { PharmacistVerificationDashboard } from './PharmacistVerificationDashboard.jsx';

/**
 * Prescription Camera & Direct Pharmacist Verification Module.
 * Capturing/uploading a prescription image immediately obtains the scoped
 * backend pharmacist session and opens Gemini extraction + verification
 * while preserving the patient's active session and patient ID.
 */
export function PrescriptionModule() {
  const navigate = useNavigate();
  const { user, currentPatientId, patientProfile, language, activeReminder } = useApp();

  const [stage, setStage] = useState('capture'); // 'capture' | 'verify'
  const [capturedFile, setCapturedFile] = useState(null);
  const [capturedPreview, setCapturedPreview] = useState(null);
  const [pharmacistAuth, setPharmacistAuth] = useState(null);
  const [busyMessage, setBusyMessage] = useState('');
  const [captureError, setCaptureError] = useState('');
  const [extractionResult, setExtractionResult] = useState(null);
  const [extractionError, setExtractionError] = useState('');

  const patientPrompt =
    language === 'ta'
      ? 'மருந்து சீட்டை புகைப்படம் எடுக்க பச்சை கேமராவை அழுத்தவும். மருந்தாளர் அதனை சரிபார்ப்பார்.'
      : 'Tap the green camera to take a photo of your prescription. Your pharmacist will verify and schedule your medicines.';

  useVoiceInstruction({
    channel: 'ui',
    language,
    text: patientPrompt,
    enabled: stage === 'capture' && !activeReminder,
  });

  const activePatient =
    patientProfile ||
    (currentPatientId
      ? {
          id: currentPatientId,
          name: user?.name || 'Patient',
          phone_number: user?.phone_number || '',
          preferred_language_db: language === 'ta' ? 'Tamil' : 'English',
        }
      : null);

  const handleCapture = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const previewUrl = URL.createObjectURL(file);
    setCapturedFile(file);
    setCapturedPreview(previewUrl);
    setCaptureError('');
    setExtractionError('');
    setExtractionResult(null);

    audioManager.unlock();
    audioManager.stopNonReminderAudio();
    audioManager.playTone('confirm');
    setBusyMessage('Extracting medicines...');

    try {
      let scopedAuth = pharmacistAuth;
      if (!scopedAuth?.token) {
        const res = await authService.authorizePharmacist();
        const token = res?.access_token || res?.token;
        if (!token || res?.user?.role !== 'pharmacist') {
          throw new Error('Could not initialize pharmacist verification session.');
        }
        scopedAuth = { token, user: res.user };
        setPharmacistAuth(scopedAuth);
      }

      try {
        const result = await prescriptionService.extractPrescription({
          file,
          authToken: scopedAuth.token,
        });
        setExtractionResult(result);
      } catch (extErr) {
        setExtractionResult(null);
        setExtractionError(
          extErr.message || 'Could not auto-extract prescription. You can add or edit medicines manually.'
        );
      }

      setBusyMessage('');
      setStage('verify');
    } catch (err) {
      setBusyMessage('');
      setCaptureError(err.message || 'Unable to start verification. Please try again.');
      audioManager.playTone('warning');
    }
  };

  if (stage === 'verify' && pharmacistAuth?.token && activePatient) {
    return (
      <PharmacistVerificationDashboard
        embeddedPatient={activePatient}
        embeddedPharmacistAuth={pharmacistAuth}
        initialFile={capturedFile}
        initialPreviewUrl={capturedPreview}
        initialExtraction={extractionResult}
        initialError={extractionError}
        onApproved={() => {
          audioManager.stopNonReminderAudio();
          navigate('/home');
        }}
        onBack={() => {
          audioManager.stopNonReminderAudio();
          navigate('/home');
        }}
      />
    );
  }

  return (
    <PatientShell showBack theme="lavender">
      <div className="flex flex-col items-center justify-center gap-6 py-4 my-auto">
        <div className="w-full h-56 rounded-[28px] bg-white/95 border-2 border-white shadow-[0_14px_34px_rgba(91,33,182,0.14)] flex items-center justify-center overflow-hidden relative">
          {capturedPreview ? (
            <img
              src={capturedPreview}
              alt="Captured prescription"
              className="w-full h-full object-contain p-2"
            />
          ) : (
            <div className="flex items-center gap-5 text-purple-700">
              <Camera className="w-20 h-20" />
              <Stethoscope className="w-16 h-16 text-emerald-600" />
            </div>
          )}

          {busyMessage && (
            <div className="absolute inset-0 bg-white/85 backdrop-blur-sm flex items-center justify-center">
              <Loader2 className="w-12 h-12 text-purple-700 animate-spin" aria-label={busyMessage} />
            </div>
          )}
        </div>

        {captureError && (
          <div className="w-full rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 font-medium flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {captureError}
          </div>
        )}

        <label
          aria-label={
            language === 'ta' ? 'மருந்து சீட்டு படம் எடு' : 'Capture prescription photo'
          }
          className="cursor-pointer w-full h-24 rounded-[28px] bg-gradient-to-r from-emerald-500 to-teal-500 border-2 border-white shadow-[0_14px_30px_rgba(16,185,129,0.28)] flex items-center justify-center text-white active:scale-95 transition"
        >
          <Camera className="w-12 h-12" />
          <input
            type="file"
            accept="image/*"
            capture="environment"
            disabled={Boolean(busyMessage)}
            onChange={handleCapture}
            className="hidden"
          />
        </label>

        <div className="w-full grid grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => {
              audioManager.unlock();
              audioManager.playVoice({
                channel: 'ui',
                language,
                text: patientPrompt,
              });
            }}
            aria-label="Replay voice instruction"
            className="h-20 rounded-[26px] bg-white/95 border-2 border-white shadow-[0_10px_24px_rgba(91,33,182,0.12)] flex items-center justify-center text-purple-800 active:scale-95 transition"
          >
            <Volume2 className="w-10 h-10" />
          </button>

          <div
            aria-label="Pharmacist verification ready"
            className="h-20 rounded-[26px] bg-white/95 border-2 border-white shadow-[0_10px_24px_rgba(91,33,182,0.12)] flex items-center justify-center text-emerald-600"
          >
            <ShieldCheck className="w-10 h-10" />
          </div>
        </div>
      </div>
    </PatientShell>
  );
}
