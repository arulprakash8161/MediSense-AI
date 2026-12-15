import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock, UserPlus, Volume2 } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { audioManager } from '../../services/audioManager.js';
import { voiceScripts } from '../../utils/voiceScripts.js';
import { HeartEcgLogo, LavenderWaveBackground } from '../../components/Pictograms.jsx';

export function RegisterPage() {
  const navigate = useNavigate();
  const { registerPatient, language, setLanguage } = useApp();

  const [form, setForm] = useState({
    phone_number: '',
    password: '',
    name: '',
    age: '',
    caretaker_number: '',
    preferred_language: language || 'en',
    morning_time: '07:30',
    afternoon_time: '12:00',
    night_time: '19:00',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handlePreviewLanguage = async (lang) => {
    audioManager.unlock();
    updateField('preferred_language', lang);
    await setLanguage(lang);
    audioManager.playVoice({
      channel: 'ui',
      language: lang,
      text: voiceScripts.languagePreview[lang],
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await registerPatient({
        ...form,
        age: Number(form.age),
      });
      audioManager.playTone('confirm');
      navigate('/home');
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="medisense-lavender-bg relative min-h-[100dvh] flex flex-col items-center justify-center px-4 py-8">
      <LavenderWaveBackground />

      <div className="relative z-10 w-full max-w-lg rounded-[30px] bg-white/95 backdrop-blur-xl border border-white p-6 sm:p-8 shadow-[0_18px_45px_rgba(91,33,182,0.14)]">
        <div className="flex items-center justify-between mb-4">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-700 hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Sign In
          </Link>
          <HeartEcgLogo className="w-11 h-11" />
        </div>

        <h1 className="text-xl font-bold text-purple-950">Create Patient Profile</h1>
        <p className="text-xs text-purple-700/80 mt-1 mb-5">
          One-time setup by patient or caregiver. Your language and meal timings are saved securely.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="reg-phone" className="block text-xs font-semibold text-purple-900 mb-1">
                Mobile Number *
              </label>
              <input
                id="reg-phone"
                type="tel"
                required
                value={form.phone_number}
                onChange={(e) => updateField('phone_number', e.target.value)}
                placeholder="+919840100099"
                className="w-full rounded-2xl bg-purple-50/70 border border-purple-200 px-3.5 py-2.5 text-sm text-purple-950 focus:outline-none focus:border-purple-500"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-xs font-semibold text-purple-900 mb-1">
                Password * (min 6 chars)
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => updateField('password', e.target.value)}
                placeholder="Create password"
                className="w-full rounded-2xl bg-purple-50/70 border border-purple-200 px-3.5 py-2.5 text-sm text-purple-950 focus:outline-none focus:border-purple-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="reg-name" className="block text-xs font-semibold text-purple-900 mb-1">
                Patient Name *
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="e.g. Lakshmi Devi"
                className="w-full rounded-2xl bg-purple-50/70 border border-purple-200 px-3.5 py-2.5 text-sm text-purple-950 focus:outline-none focus:border-purple-500"
              />
            </div>
            <div>
              <label htmlFor="reg-age" className="block text-xs font-semibold text-purple-900 mb-1">
                Age *
              </label>
              <input
                id="reg-age"
                type="number"
                required
                min="1"
                max="130"
                value={form.age}
                onChange={(e) => updateField('age', e.target.value)}
                placeholder="70"
                className="w-full rounded-2xl bg-purple-50/70 border border-purple-200 px-3.5 py-2.5 text-sm text-purple-950 focus:outline-none focus:border-purple-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-caretaker" className="block text-xs font-semibold text-purple-900 mb-1">
              Caretaker Mobile Number *
            </label>
            <input
              id="reg-caretaker"
              type="tel"
              required
              value={form.caretaker_number}
              onChange={(e) => updateField('caretaker_number', e.target.value)}
              placeholder="+919840100088"
              className="w-full rounded-2xl bg-purple-50/70 border border-purple-200 px-3.5 py-2.5 text-sm text-purple-950 focus:outline-none focus:border-purple-500"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-purple-900 mb-1.5">
              Preferred Language * (Tap to preview voice)
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handlePreviewLanguage('en')}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-2xl border-2 text-sm font-semibold transition ${
                  form.preferred_language === 'en'
                    ? 'bg-purple-700 border-purple-700 text-white shadow'
                    : 'bg-purple-50 border-purple-200 text-purple-900'
                }`}
              >
                <Volume2 className="w-4 h-4" />
                English
              </button>
              <button
                type="button"
                onClick={() => handlePreviewLanguage('ta')}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-2xl border-2 text-sm font-semibold transition ${
                  form.preferred_language === 'ta'
                    ? 'bg-purple-700 border-purple-700 text-white shadow'
                    : 'bg-purple-50 border-purple-200 text-purple-900'
                }`}
              >
                <Volume2 className="w-4 h-4" />
                தமிழ் (Tamil)
              </button>
            </div>
          </div>

          {/* Personalized Meal Times */}
          <div className="rounded-2xl bg-purple-50/80 border border-purple-200/80 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-purple-900 mb-2.5">
              <Clock className="w-4 h-4 text-purple-600" />
              <span>Preferred Meal Times</span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="reg-breakfast" className="block text-[11px] font-medium text-purple-800 mb-1">
                  Breakfast
                </label>
                <input
                  id="reg-breakfast"
                  type="time"
                  required
                  value={form.morning_time}
                  onChange={(e) => updateField('morning_time', e.target.value)}
                  className="w-full rounded-xl bg-white border border-purple-200 px-2.5 py-2 text-xs text-purple-950"
                />
              </div>
              <div>
                <label htmlFor="reg-lunch" className="block text-[11px] font-medium text-purple-800 mb-1">
                  Lunch
                </label>
                <input
                  id="reg-lunch"
                  type="time"
                  required
                  value={form.afternoon_time}
                  onChange={(e) => updateField('afternoon_time', e.target.value)}
                  className="w-full rounded-xl bg-white border border-purple-200 px-2.5 py-2 text-xs text-purple-950"
                />
              </div>
              <div>
                <label htmlFor="reg-dinner" className="block text-[11px] font-medium text-purple-800 mb-1">
                  Dinner
                </label>
                <input
                  id="reg-dinner"
                  type="time"
                  required
                  value={form.night_time}
                  onChange={(e) => updateField('night_time', e.target.value)}
                  className="w-full rounded-xl bg-white border border-purple-200 px-2.5 py-2 text-xs text-purple-950"
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-2xl bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white font-bold text-sm transition flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(109,40,217,0.28)]"
          >
            <UserPlus className="w-4 h-4" />
            {submitting ? 'Creating Profile...' : 'Save Profile & Continue'}
          </button>
        </form>
      </div>
    </div>
  );
}
