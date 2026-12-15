import React, { useState } from 'react';
import { PhoneCall, AlertCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { useVoiceInstruction } from '../../hooks/useVoiceInstruction.js';
import { audioManager } from '../../services/audioManager.js';
import { voiceScripts } from '../../utils/voiceScripts.js';
import { PatientShell } from '../../components/PatientShell.jsx';
import {
  AmbulancePictogram,
  CaregiverPictogram,
  FamilyPictogram,
} from '../../components/Pictograms.jsx';

function sanitizeTelHref(phone) {
  if (!phone) return null;
  const cleaned = String(phone).replace(/[^\d+]/g, '');
  return cleaned ? `tel:${cleaned}` : null;
}

export function EmergencyModule() {
  const { contacts, language, activeReminder } = useApp();
  const [unavailableSlot, setUnavailableSlot] = useState(null);

  useVoiceInstruction({
    channel: 'emergency',
    language,
    text: voiceScripts.emergencyOpen[language] || voiceScripts.emergencyOpen.en,
    enabled: !activeReminder,
  });

  const handleDialClick = (e, slotKey, contact) => {
    audioManager.unlock();
    const href = sanitizeTelHref(contact?.phone);
    if (!contact?.available || !href) {
      e.preventDefault();
      setUnavailableSlot(slotKey);
      audioManager.playTone('warning');
      audioManager.playVoice({
        channel: 'emergency',
        language,
        text:
          voiceScripts.emergencyUnavailable[language] ||
          voiceScripts.emergencyUnavailable.en,
      });
      return;
    }

    setUnavailableSlot(null);
    audioManager.stopNonReminderAudio();
    audioManager.playTone('alert');
    // Native tel: link opens device dialer without claiming the call has connected.
  };

  const options = [
    {
      key: 'caregiver',
      ariaLabel: language === 'ta' ? 'பராமரிப்பாளரை அழைக்கவும்' : 'Call Caregiver',
      contact: contacts?.caregiver,
      Pictogram: CaregiverPictogram,
      cardClass:
        'bg-white/95 border-emerald-300 shadow-[0_12px_28px_rgba(16,185,129,0.16)]',
      phoneBg: 'bg-emerald-500 text-white',
    },
    {
      key: 'family',
      ariaLabel: language === 'ta' ? 'குடும்பத்தை அழைக்கவும்' : 'Call Children or Family',
      contact: contacts?.family,
      Pictogram: FamilyPictogram,
      cardClass:
        'bg-white/95 border-sky-300 shadow-[0_12px_28px_rgba(59,130,246,0.16)]',
      phoneBg: 'bg-sky-500 text-white',
    },
    {
      key: 'ambulance',
      ariaLabel: language === 'ta' ? 'ஆம்புலன்ஸ் அழைக்கவும்' : 'Call Ambulance',
      contact: contacts?.ambulance,
      Pictogram: AmbulancePictogram,
      cardClass:
        'bg-rose-50/95 border-rose-400 shadow-[0_12px_28px_rgba(244,63,94,0.2)] animate-siren',
      phoneBg: 'bg-rose-600 text-white',
    },
  ];

  return (
    <PatientShell showBack theme="lavender">
      {/* Strictly Zero-Text Emergency Options */}
      <div className="flex flex-col gap-4 py-3 my-auto">
        {options.map(({ key, ariaLabel, contact, Pictogram, cardClass, phoneBg }) => {
          const href = sanitizeTelHref(contact?.phone);
          const isMissing = !contact?.available || !href;
          const isWarned = unavailableSlot === key;

          return (
            <a
              key={key}
              href={href || '#unavailable'}
              onClick={(e) => handleDialClick(e, key, contact)}
              aria-label={ariaLabel}
              className={`w-full min-h-[116px] rounded-[28px] border-2 px-6 py-4 flex items-center justify-between transition active:scale-[0.98] focus:outline-none focus:ring-4 focus:ring-purple-400/40 ${cardClass} ${
                isMissing ? 'opacity-70' : ''
              }`}
            >
              <div className="flex items-center gap-4">
                <Pictogram className="w-20 h-20 shrink-0" />
                {isWarned && (
                  <AlertCircle className="w-9 h-9 text-amber-500 animate-bounce" aria-hidden="true" />
                )}
              </div>

              <div
                className={`w-16 h-16 rounded-full flex items-center justify-center shadow-lg ${
                  isMissing ? 'bg-slate-400 text-white' : phoneBg
                }`}
              >
                <PhoneCall className="w-8 h-8" />
              </div>
            </a>
          );
        })}
      </div>
    </PatientShell>
  );
}
