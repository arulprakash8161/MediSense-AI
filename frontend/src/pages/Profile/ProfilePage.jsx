import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Globe, LogOut, Phone, User, Volume2 } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { useVoiceInstruction } from '../../hooks/useVoiceInstruction.js';
import { audioManager } from '../../services/audioManager.js';
import { voiceScripts } from '../../utils/voiceScripts.js';
import { PatientShell } from '../../components/PatientShell.jsx';

const PROFILE_LABELS = {
  en: {
    name: 'Patient Name',
    age: 'Age',
    caretakerMobile: 'Caretaker Mobile',
    language: 'Preferred Language',
    signOut: 'Sign Out',
    saveError: 'Could not save language preference. Please try again.',
    notAvailable: 'Not set',
  },
  ta: {
    name: 'நோயாளி பெயர்',
    age: 'வயது',
    caretakerMobile: 'பராமரிப்பாளர் எண்',
    language: 'விருப்ப மொழி',
    signOut: 'வெளியேறு',
    saveError: 'மொழி அமைப்பை சேமிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
    notAvailable: 'சேர்க்கப்படவில்லை',
  },
};

export function ProfilePage() {
  const navigate = useNavigate();
  const {
    patientProfile,
    contacts,
    language,
    setLanguage,
    logout,
    activeReminder,
  } = useApp();

  const [savingLang, setSavingLang] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const labels = PROFILE_LABELS[language === 'ta' ? 'ta' : 'en'];
  const caretakerPhone =
    patientProfile?.caregiver_phone || contacts?.caregiver?.phone || '';

  useVoiceInstruction({
    channel: 'ui',
    language,
    text: voiceScripts.profileOpen[language] || voiceScripts.profileOpen.en,
    enabled: !activeReminder,
  });

  const handleLanguageChange = async (nextLang) => {
    if (savingLang || nextLang === language) return;
    audioManager.unlock();
    setErrorMessage('');
    setSavingLang(true);

    try {
      const confirmedLang = await setLanguage(nextLang);
      audioManager.playTone('confirm');
      audioManager.playVoice({
        channel: 'ui',
        language: confirmedLang,
        text:
          voiceScripts.languagePreview[confirmedLang] ||
          voiceScripts.languagePreview.en,
      });
    } catch {
      setErrorMessage(labels.saveError);
      audioManager.playTone('warning');
    } finally {
      setSavingLang(false);
    }
  };

  const handleSignOut = () => {
    logout();
    navigate('/login');
  };

  return (
    <PatientShell showBack theme="lavender">
      <div className="w-full flex flex-col items-center gap-5 py-3">
        {/* Profile Avatar */}
        <div
          aria-label={patientProfile?.name || 'Patient profile avatar'}
          className="w-28 h-28 rounded-full bg-gradient-to-br from-purple-100 to-white border-4 border-white shadow-[0_12px_30px_rgba(91,33,182,0.16)] flex items-center justify-center"
        >
          <User className="w-14 h-14 text-purple-800" />
        </div>

        {/* Patient Details Card: Name, Age, Caretaker Mobile */}
        <div className="w-full rounded-[28px] bg-white/95 border border-white p-5 space-y-3.5 shadow-[0_14px_34px_rgba(91,33,182,0.12)]">
          <div className="flex items-center justify-between gap-3 border-b border-purple-100 pb-3">
            <span className="text-xs font-semibold text-purple-700/80">
              {labels.name}
            </span>
            <span className="text-base font-bold text-purple-950 text-right">
              {patientProfile?.name || labels.notAvailable}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 border-b border-purple-100 pb-3">
            <span className="text-xs font-semibold text-purple-700/80">
              {labels.age}
            </span>
            <span className="text-base font-semibold text-purple-950">
              {patientProfile?.age ?? labels.notAvailable}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-purple-700/80 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-purple-600" />
              {labels.caretakerMobile}
            </span>
            <span className="text-base font-semibold text-purple-950">
              {caretakerPhone || labels.notAvailable}
            </span>
          </div>
        </div>

        {/* Tamil / English Language Selector */}
        <div className="w-full rounded-[28px] bg-white/95 border border-white p-5 shadow-[0_14px_34px_rgba(91,33,182,0.12)]">
          <div className="flex items-center gap-2 text-xs font-semibold text-purple-800 mb-3">
            <Globe className="w-4 h-4 text-purple-600" />
            <span>{labels.language}</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={savingLang}
              onClick={() => handleLanguageChange('en')}
              aria-pressed={language === 'en'}
              className={`h-14 rounded-2xl border-2 font-semibold text-sm flex items-center justify-center gap-2 transition active:scale-95 disabled:opacity-60 ${
                language === 'en'
                  ? 'bg-purple-700 border-purple-700 text-white shadow-[0_8px_20px_rgba(109,40,217,0.28)]'
                  : 'bg-purple-50/90 border-purple-200 text-purple-900 hover:border-purple-400'
              }`}
            >
              <Volume2 className={`w-4 h-4 ${language === 'en' ? 'text-purple-100' : 'text-purple-600'}`} />
              English
            </button>

            <button
              type="button"
              disabled={savingLang}
              onClick={() => handleLanguageChange('ta')}
              aria-pressed={language === 'ta'}
              className={`h-14 rounded-2xl border-2 font-semibold text-sm flex items-center justify-center gap-2 transition active:scale-95 disabled:opacity-60 ${
                language === 'ta'
                  ? 'bg-purple-700 border-purple-700 text-white shadow-[0_8px_20px_rgba(109,40,217,0.28)]'
                  : 'bg-purple-50/90 border-purple-200 text-purple-900 hover:border-purple-400'
              }`}
            >
              <Volume2 className={`w-4 h-4 ${language === 'ta' ? 'text-purple-100' : 'text-purple-600'}`} />
              தமிழ்
            </button>
          </div>

          {errorMessage && (
            <p className="mt-3 text-xs text-rose-600 font-medium text-center">{errorMessage}</p>
          )}
        </div>

        {/* Sign Out Button */}
        <button
          type="button"
          onClick={handleSignOut}
          aria-label={labels.signOut}
          className="w-full h-16 rounded-[28px] bg-rose-50 hover:bg-rose-100 border-2 border-rose-300 shadow-[0_10px_24px_rgba(225,29,72,0.12)] flex items-center justify-center gap-3 text-rose-700 font-bold text-base active:scale-95 transition"
        >
          <LogOut className="w-5 h-5" />
          <span>{labels.signOut}</span>
        </button>
      </div>
    </PatientShell>
  );
}
