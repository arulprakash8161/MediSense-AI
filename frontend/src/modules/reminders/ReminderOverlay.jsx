import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  PhoneCall,
  ShieldAlert,
  Volume2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { audioManager } from '../../services/audioManager.js';
import { buildReminderVoiceText, voiceScripts } from '../../utils/voiceScripts.js';
import {
  FoodPictogram,
  FoodPlateSvg,
  SingleTabletSvg,
  SyrupPictogram,
  TabletPictogram,
  TimingPictogram,
  TonicBottlePictogram,
} from '../simulation/index.js';

/**
 * Full-Screen Automatic Medication Reminder Overlay (Sections 7, 8, 9).
 * - Covers the entire MediSense AI web app whenever a due reminder is queued.
 * - Uses our soft lavender & white rounded card aesthetic and existing Simulation pictograms.
 * - Displays ONE medicine at a time; confirms ONLY the currently displayed dose_id.
 * - Strictly zero visible instructional text.
 */
export function ReminderOverlay() {
  const navigate = useNavigate();
  const {
    activeReminder,
    reminderQueue,
    confirmingDoseId,
    reminderError,
    confirmDose,
    language,
  } = useApp();

  const spokenDoseRef = useRef(null);
  const effectiveLang = language || activeReminder?.preferred_language || 'en';

  const isSupportedType =
    activeReminder?.medicine_type === 'tablet' ||
    activeReminder?.medicine_type === 'tonic';
  const hasPackagingPhoto = Boolean(activeReminder?.medicine_packaging_image_url);
  const hasFoodInstruction =
    activeReminder?.food_instruction === 'before_food' ||
    activeReminder?.food_instruction === 'after_food' ||
    activeReminder?.food_instruction === 'with_food';
  const qty = Number(activeReminder?.dosage_quantity);
  const hasValidQty = Number.isFinite(qty) && qty > 0;
  const isVerifiedRenderable =
    isSupportedType && hasPackagingPhoto && hasFoodInstruction && hasValidQty;

  useEffect(() => {
    if (!activeReminder) {
      spokenDoseRef.current = null;
      return;
    }

    const speakKey = `${activeReminder.dose_id}:${activeReminder.reminder_count || 1}`;
    if (spokenDoseRef.current !== speakKey) {
      spokenDoseRef.current = speakKey;
      const speech = isVerifiedRenderable
        ? buildReminderVoiceText(activeReminder, effectiveLang)
        : voiceScripts.reminderUnsupported[effectiveLang] ||
          voiceScripts.reminderUnsupported.en;
      audioManager.playTone('alert');
      audioManager.playVoice({
        channel: 'reminder',
        language: effectiveLang,
        text: speech,
      });
    }
  }, [activeReminder, effectiveLang, isVerifiedRenderable]);

  if (!activeReminder) return null;

  const isConfirming = confirmingDoseId === activeReminder.dose_id;

  const handleReplayAudio = () => {
    audioManager.unlock();
    const speech = isVerifiedRenderable
      ? buildReminderVoiceText(activeReminder, effectiveLang)
      : voiceScripts.reminderUnsupported[effectiveLang] ||
        voiceScripts.reminderUnsupported.en;
    audioManager.playVoice({
      channel: 'reminder',
      language: effectiveLang,
      text: speech,
    });
  };

  const handleConfirm = async () => {
    audioManager.unlock();
    try {
      await confirmDose(activeReminder.dose_id);
    } catch {
      audioManager.playVoice({
        channel: 'reminder',
        language: effectiveLang,
        text:
          voiceScripts.reminderRetry[effectiveLang] ||
          voiceScripts.reminderRetry.en,
      });
    }
  };

  const handleEmergency = () => {
    audioManager.stopAll();
    navigate('/emergency');
  };

  const simMedType = activeReminder.medicine_type === 'tonic' ? 'syrup' : 'tablet';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        effectiveLang === 'ta' ? 'மருந்து நினைவூட்டல்' : 'Medication Reminder'
      }
      className="medisense-lavender-bg fixed inset-0 z-50 flex flex-col items-center justify-center p-4 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-md rounded-[34px] bg-white/95 backdrop-blur-xl border-2 border-white shadow-[0_24px_60px_rgba(91,33,182,0.22)] p-5 sm:p-6 flex flex-col items-center gap-4">
        {/* Queue Dots when multiple medicines are due (one at a time, zero text) */}
        {reminderQueue.length > 1 && (
          <div className="flex items-center gap-2" aria-label="Queued reminders">
            {reminderQueue.map((item, idx) => (
              <span
                key={item.dose_id}
                className={`h-2.5 rounded-full transition-all ${
                  idx === 0 ? 'w-8 bg-purple-600' : 'w-2.5 bg-purple-200'
                }`}
              />
            ))}
          </div>
        )}

        {/* Top Pictogram Row: Time of Day + Replay Speaker + Emergency */}
        <div className="w-full flex items-center justify-between gap-3">
          <div className="w-20 h-20 rounded-2xl bg-[#041d13] border border-emerald-400/50 flex items-center justify-center p-1 shadow-md">
            <TimingPictogram
              type={activeReminder.time_category || 'morning'}
              size={68}
            />
          </div>

          <button
            type="button"
            onClick={handleReplayAudio}
            aria-label={
              effectiveLang === 'ta'
                ? 'மருந்து வழிகாட்டுதலை மீண்டும் கேட்க'
                : 'Replay reminder voice'
            }
            className="w-16 h-16 rounded-2xl bg-purple-100 hover:bg-purple-200 border border-purple-200 flex items-center justify-center text-purple-900 shadow-sm active:scale-95 transition"
          >
            <Volume2 className="w-8 h-8" />
          </button>

          <button
            type="button"
            onClick={handleEmergency}
            aria-label={
              effectiveLang === 'ta'
                ? 'அவசர உதவி அழைப்பு'
                : 'Emergency or Caregiver Assistance'
            }
            className="w-16 h-16 rounded-2xl bg-red-50 hover:bg-red-100 border-2 border-red-300 flex items-center justify-center text-red-600 shadow-sm active:scale-95 transition"
          >
            <PhoneCall className="w-8 h-8" />
          </button>
        </div>

        {/* Actual Registered Medicine Packaging Photograph from Supabase */}
        <div className="w-full h-44 rounded-3xl bg-purple-50/70 border border-purple-200/80 p-3 flex items-center justify-center overflow-hidden shadow-inner">
          {hasPackagingPhoto ? (
            <img
              src={activeReminder.medicine_packaging_image_url}
              alt={activeReminder.medicine_name || 'Medicine packaging'}
              className="max-h-full max-w-full object-contain rounded-2xl"
            />
          ) : (
            <ShieldAlert
              className="w-20 h-20 text-amber-500"
              aria-label="Missing medicine packaging photograph"
            />
          )}
        </div>

        {/* Food Instruction + Dosage Pictograms (Exact Simulation Pictograms) */}
        {isVerifiedRenderable ? (
          <div className="w-full grid grid-cols-2 gap-3">
            {/* Before / After / With Food Pictogram */}
            <div className="rounded-3xl bg-[#041d13] border border-emerald-400/50 p-3 flex items-center justify-center min-h-[104px] shadow-md">
              {activeReminder.food_instruction === 'with_food' ? (
                <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
                  <FoodPlateSvg size={54} />
                  {simMedType === 'syrup' ? (
                    <TonicBottlePictogram size={50} />
                  ) : (
                    <SingleTabletSvg size={46} idPrefix="with-food-tab" />
                  )}
                </div>
              ) : (
                <FoodPictogram
                  sequence={
                    activeReminder.food_instruction === 'before_food'
                      ? 'before'
                      : 'after'
                  }
                  medicineType={simMedType}
                  size={52}
                />
              )}
            </div>

            {/* Tablet Quantity or Tonic Measuring Cup Pictogram */}
            <div className="rounded-3xl bg-[#0b132b] border border-indigo-400/50 p-3 flex items-center justify-center min-h-[104px] shadow-md">
              {activeReminder.medicine_type === 'tablet' ? (
                <TabletPictogram
                  count={Math.min(Math.max(Math.round(qty), 1), 3)}
                  size={86}
                />
              ) : (
                <SyrupPictogram
                  levelMl={Math.min(Math.max(qty, 5), 15)}
                  maxMl={15}
                  size={86}
                  idSuffix="reminder-cup"
                />
              )}
            </div>
          </div>
        ) : (
          /* Safe Pharmacist / Caretaker Assistance fallback when unsupported or unverified */
          <button
            type="button"
            onClick={handleEmergency}
            aria-label={
              effectiveLang === 'ta'
                ? 'பராமரிப்பாளர் அல்லது மருந்தாளர் உதவிக்கு அழுத்தவும்'
                : 'Tap for caregiver or pharmacist assistance'
            }
            className="w-full min-h-[96px] rounded-3xl bg-amber-50 border-2 border-amber-300 flex items-center justify-center gap-5 text-amber-600 active:scale-95 transition"
          >
            <ShieldAlert className="w-12 h-12" />
            <PhoneCall className="w-11 h-11" />
          </button>
        )}

        {/* Retry Warning Icon on Confirmation Failure (Zero-Text) */}
        {reminderError && (
          <div
            aria-label="Confirmation retry required"
            className="w-full rounded-2xl bg-amber-50 border border-amber-300 py-2 flex items-center justify-center text-amber-600 animate-pulse"
          >
            <AlertTriangle className="w-7 h-7" />
          </div>
        )}

        {/* Primary Large Green Confirmation Tick (Confirms ONLY current dose_id) */}
        <button
          type="button"
          onClick={handleConfirm}
          disabled={isConfirming}
          aria-label={
            effectiveLang === 'ta'
              ? 'மருந்து எடுத்ததை உறுதி செய்'
              : 'Confirm medicine taken'
          }
          className="w-full h-24 rounded-[28px] bg-gradient-to-r from-emerald-500 to-green-500 hover:from-emerald-400 hover:to-green-400 disabled:opacity-60 border-2 border-emerald-200 shadow-[0_12px_30px_rgba(16,185,129,0.35)] flex items-center justify-center text-white active:scale-95 transition"
        >
          <Check className="w-14 h-14 stroke-[3.5]" />
        </button>
      </div>
    </div>
  );
}
