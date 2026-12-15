import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  Gauge,
  Globe,
  KeyRound,
  LogOut,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { useVoiceInstruction } from '../../hooks/useVoiceInstruction.js';
import { audioManager } from '../../services/audioManager.js';
import { voiceScripts } from '../../utils/voiceScripts.js';
import { PatientShell } from '../../components/PatientShell.jsx';

export function SettingsPage() {
  const navigate = useNavigate();
  const {
    language,
    setLanguage,
    patientProfile,
    updatePreferences,
    logout,
    activeReminder,
  } = useApp();

  const [audioEnabled, setAudioEnabled] = useState(patientProfile?.audio_enabled ?? true);
  const [voiceSpeed, setVoiceSpeed] = useState(patientProfile?.voice_speed ?? 0.9);
  const [caregiverModalOpen, setCaregiverModalOpen] = useState(false);

  const [caregiverForm, setCaregiverForm] = useState({
    name: patientProfile?.name || '',
    caregiver_name: patientProfile?.caregiver_name || '',
    caregiver_phone: patientProfile?.caregiver_phone || '',
    family_phone: patientProfile?.family_phone || '',
    emergency_phone: patientProfile?.emergency_phone || '108',
    preferred_language: language,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (patientProfile) {
      setAudioEnabled(patientProfile.audio_enabled ?? true);
      setVoiceSpeed(patientProfile.voice_speed ?? 0.9);
      setCaregiverForm({
        name: patientProfile.name || '',
        caregiver_name: patientProfile.caregiver_name || '',
        caregiver_phone: patientProfile.caregiver_phone || '',
        family_phone: patientProfile.family_phone || '',
        emergency_phone: patientProfile.emergency_phone || '108',
        preferred_language: patientProfile.preferred_language || language,
      });
    }
  }, [patientProfile, language]);

  useVoiceInstruction({
    channel: 'ui',
    language,
    text: voiceScripts.settingsOpen[language] || voiceScripts.settingsOpen.en,
    enabled: !activeReminder && !caregiverModalOpen,
  });

  const handleToggleAudio = async () => {
    const next = !audioEnabled;
    setAudioEnabled(next);
    audioManager.setPreferences({ enabled: next });
    await updatePreferences({ audio_enabled: next });
    if (next) {
      audioManager.playTone('confirm');
    }
  };

  const handleToggleSpeed = async () => {
    const nextSpeed = voiceSpeed < 0.85 ? 0.95 : 0.75;
    setVoiceSpeed(nextSpeed);
    audioManager.setPreferences({ rate: nextSpeed });
    await updatePreferences({ voice_speed: nextSpeed });
    audioManager.playVoice({
      channel: 'ui',
      language,
      text: voiceScripts.languagePreview[language],
    });
  };

  const handleLanguageSwitch = async (lang) => {
    audioManager.unlock();
    await setLanguage(lang);
    audioManager.playVoice({
      channel: 'ui',
      language: lang,
      text: voiceScripts.languagePreview[lang],
    });
  };

  const handleSaveCaregiverConfig = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updatePreferences(caregiverForm);
      audioManager.playTone('confirm');
      setCaregiverModalOpen(false);
    } catch (err) {
      console.error('Failed to save caregiver preferences:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <PatientShell showBack>
      {/* Zero-Text Patient Settings Grid */}
      <div className="grid grid-cols-2 gap-4 py-4">
        {/* Audio On / Off */}
        <button
          type="button"
          onClick={handleToggleAudio}
          aria-label={audioEnabled ? 'Mute voice guidance' : 'Enable voice guidance'}
          className={`aspect-square rounded-[28px] border-2 flex items-center justify-center transition active:scale-95 ${
            audioEnabled
              ? 'bg-emerald-950/65 border-emerald-400/75 shadow-glow-green text-emerald-200'
              : 'bg-slate-900/80 border-amber-400/60 text-amber-300'
          }`}
        >
          {audioEnabled ? <Volume2 className="w-16 h-16" /> : <VolumeX className="w-16 h-16" />}
        </button>

        {/* Voice Speed Slow / Normal */}
        <button
          type="button"
          onClick={handleToggleSpeed}
          aria-label="Toggle speaking speed"
          className="aspect-square rounded-[28px] bg-blue-950/60 border-2 border-blue-400/70 shadow-glow-blue flex flex-col items-center justify-center gap-3 text-blue-200 active:scale-95 transition"
        >
          <Gauge className="w-16 h-16" />
          <div className="flex gap-1.5">
            <span className={`w-3 h-3 rounded-full ${voiceSpeed < 0.85 ? 'bg-blue-300' : 'bg-blue-800'}`} />
            <span className={`w-3 h-3 rounded-full ${voiceSpeed >= 0.85 ? 'bg-blue-300' : 'bg-blue-800'}`} />
          </div>
        </button>

        {/* Language Toggle (English / Tamil Pictogram Cards with Audio Preview) */}
        <button
          type="button"
          onClick={() => handleLanguageSwitch(language === 'ta' ? 'en' : 'ta')}
          aria-label={language === 'ta' ? 'Switch to English' : 'Switch to Tamil'}
          className="aspect-square rounded-[28px] bg-purple-950/60 border-2 border-purple-400/75 shadow-glow-purple flex flex-col items-center justify-center gap-3 text-purple-200 active:scale-95 transition"
        >
          <Globe className="w-14 h-14" />
          <div className="flex gap-2">
            <span
              className={`w-4 h-4 rounded-full border ${
                language === 'en' ? 'bg-emerald-400 border-white' : 'bg-slate-800 border-slate-600'
              }`}
            />
            <span
              className={`w-4 h-4 rounded-full border ${
                language === 'ta' ? 'bg-amber-400 border-white' : 'bg-slate-800 border-slate-600'
              }`}
            />
          </div>
        </button>

        {/* Caregiver-Assisted Configuration Trigger */}
        <button
          type="button"
          onClick={() => setCaregiverModalOpen(true)}
          aria-label="Caregiver assisted settings editor"
          className="aspect-square rounded-[28px] bg-slate-900/75 border-2 border-emerald-500/45 flex items-center justify-center text-emerald-300 active:scale-95 transition"
        >
          <KeyRound className="w-14 h-14" />
        </button>

        {/* Full-Width Zero-Text Logout */}
        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/login');
          }}
          aria-label={language === 'ta' ? 'வெளியேறு' : 'Logout'}
          className="col-span-2 h-20 rounded-[24px] bg-red-950/65 border-2 border-red-400/75 shadow-glow-red flex items-center justify-center text-red-200 active:scale-95 transition"
        >
          <LogOut className="w-10 h-10" />
        </button>
      </div>

      {/* Caregiver-Assisted Configuration Modal (Text allowed for caregiver) */}
      {caregiverModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#071912] border border-emerald-500/50 p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white">Caregiver Configuration</h2>
              <button
                type="button"
                onClick={() => setCaregiverModalOpen(false)}
                className="w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCaregiverConfig} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Patient Name</label>
                <input
                  type="text"
                  value={caregiverForm.name}
                  onChange={(e) => setCaregiverForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full rounded-xl bg-slate-950 border border-emerald-500/30 px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Preferred Language</label>
                <select
                  value={caregiverForm.preferred_language}
                  onChange={(e) =>
                    setCaregiverForm((p) => ({ ...p, preferred_language: e.target.value }))
                  }
                  className="w-full rounded-xl bg-slate-950 border border-emerald-500/30 px-3 py-2 text-sm text-white"
                >
                  <option value="en">English</option>
                  <option value="ta">தமிழ் (Tamil)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Caregiver Name</label>
                  <input
                    type="text"
                    value={caregiverForm.caregiver_name}
                    onChange={(e) =>
                      setCaregiverForm((p) => ({ ...p, caregiver_name: e.target.value }))
                    }
                    className="w-full rounded-xl bg-slate-950 border border-emerald-500/30 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Caregiver Phone</label>
                  <input
                    type="tel"
                    value={caregiverForm.caregiver_phone}
                    onChange={(e) =>
                      setCaregiverForm((p) => ({ ...p, caregiver_phone: e.target.value }))
                    }
                    className="w-full rounded-xl bg-slate-950 border border-emerald-500/30 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Family Phone</label>
                  <input
                    type="tel"
                    value={caregiverForm.family_phone}
                    onChange={(e) =>
                      setCaregiverForm((p) => ({ ...p, family_phone: e.target.value }))
                    }
                    className="w-full rounded-xl bg-slate-950 border border-emerald-500/30 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Emergency Number</label>
                  <input
                    type="tel"
                    value={caregiverForm.emergency_phone}
                    onChange={(e) =>
                      setCaregiverForm((p) => ({ ...p, emergency_phone: e.target.value }))
                    }
                    className="w-full rounded-xl bg-slate-950 border border-emerald-500/30 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full mt-2 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Caregiver Settings'}
              </button>
            </form>
          </div>
        </div>
      )}
    </PatientShell>
  );
}
