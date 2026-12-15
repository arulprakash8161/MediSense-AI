import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BellRing,
  FlaskConical,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { audioManager } from '../services/audioManager.js';
import {
  EmeraldWaveBackground,
  HeartEcgLogo,
  HeartMedicineLogo,
  LavenderWaveBackground,
} from './Pictograms.jsx';

export function PatientShell({
  children,
  showBack = false,
  onBack,
  theme = 'lavender',
}) {
  const isLavender = theme === 'lavender';
  const navigate = useNavigate();
  const location = useLocation();
  const {
    audioState,
    language,
    triggerDevSchedulerAction,
    reminderQueue,
  } = useApp();

  const [devOpen, setDevOpen] = useState(false);
  const [devStatus, setDevStatus] = useState('');
  const isDev = import.meta.env.DEV;

  const isActive = (path) => location.pathname === path;

  const handleBack = () => {
    audioManager.stopNonReminderAudio();
    if (onBack) {
      onBack();
    } else {
      navigate('/home');
    }
  };

  const handleAudioToggle = () => {
    audioManager.unlock();
    if (audioState.isPlaying) {
      audioManager.stopAll();
    } else {
      audioManager.playTone('confirm');
    }
  };

  return (
    <div
      className={`${
        isLavender ? 'medisense-lavender-bg text-purple-950' : 'medisense-bg'
      } relative min-h-[100dvh] w-full flex flex-col overflow-x-hidden`}
    >
      {isLavender ? <LavenderWaveBackground /> : <EmeraldWaveBackground />}

      {/* Top Header */}
      <header
        className={`relative z-20 w-full mx-auto px-5 pt-5 pb-2 flex items-center justify-between ${
          isLavender ? 'max-w-md sm:max-w-2xl' : 'max-w-md sm:max-w-lg'
        }`}
      >
        <div className="w-24 flex items-center gap-2">
          {showBack ? (
            <button
              type="button"
              onClick={handleBack}
              aria-label={language === 'ta' ? 'பின்செல்' : 'Go back'}
              className={
                isLavender
                  ? 'w-12 h-12 rounded-2xl bg-white/95 border border-white text-purple-900 shadow-[0_6px_18px_rgba(91,33,182,0.12)] flex items-center justify-center hover:bg-white active:scale-95 transition'
                  : 'w-12 h-12 rounded-2xl bg-emerald-950/70 border border-emerald-500/40 flex items-center justify-center text-emerald-200 hover:bg-emerald-900/80 active:scale-95 transition shadow-glow-emerald'
              }
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
          ) : isDev ? (
            <button
              type="button"
              onClick={() => setDevOpen((prev) => !prev)}
              aria-label="Developer sample reminder controls"
              className={
                isLavender
                  ? 'w-11 h-11 rounded-2xl bg-white/95 border border-white flex items-center justify-center text-purple-900 shadow-[0_6px_18px_rgba(91,33,182,0.12)] hover:bg-white active:scale-95 transition'
                  : 'w-10 h-10 rounded-xl bg-slate-900/70 border border-emerald-500/25 flex items-center justify-center text-emerald-400/75 hover:text-emerald-300 hover:border-emerald-400/60 transition'
              }
            >
              <FlaskConical className="w-5 h-5" />
            </button>
          ) : null}
        </div>

        {/* Top Center Heart Logo */}
        <button
          type="button"
          onClick={() => {
            audioManager.stopNonReminderAudio();
            navigate('/home');
          }}
          aria-label="MediSense AI Home"
          className="flex items-center justify-center focus:outline-none active:scale-95 transition"
        >
          {isLavender ? (
            <HeartEcgLogo className="w-16 h-16 sm:w-[70px] sm:h-[70px]" />
          ) : (
            <HeartMedicineLogo className="w-14 h-14" />
          )}
        </button>

        {/* Top Right Audio & Profile */}
        <div className="w-24 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleAudioToggle}
            aria-label={
              audioState.audioBlocked
                ? 'Enable voice audio'
                : audioState.isPlaying
                  ? 'Stop voice audio'
                  : 'Voice audio ready'
            }
            className={
              isLavender
                ? `w-11 h-11 rounded-2xl bg-white/95 border border-white text-purple-900 shadow-[0_6px_18px_rgba(91,33,182,0.12)] flex items-center justify-center transition hover:bg-white active:scale-95 ${
                    audioState.isPlaying
                      ? 'ring-2 ring-emerald-400 animate-pulse'
                      : audioState.audioBlocked || !audioState.enabled
                        ? 'text-amber-600'
                        : ''
                  }`
                : `w-11 h-11 rounded-full border flex items-center justify-center transition active:scale-95 ${
                    audioState.isPlaying
                      ? 'bg-emerald-500/30 border-emerald-400 text-emerald-200 animate-pulse'
                      : audioState.audioBlocked || !audioState.enabled
                        ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                        : 'bg-emerald-950/60 border-emerald-500/35 text-emerald-300'
                  }`
            }
          >
            {audioState.enabled ? (
              <Volume2 className="w-5 h-5" />
            ) : (
              <VolumeX className="w-5 h-5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              audioManager.stopNonReminderAudio();
              navigate('/profile');
            }}
            aria-label={language === 'ta' ? 'சுயவிவரம்' : 'Profile'}
            className={
              isLavender
                ? `w-11 h-11 rounded-2xl bg-white/95 border border-white text-purple-900 shadow-[0_6px_18px_rgba(91,33,182,0.12)] flex items-center justify-center transition hover:bg-white active:scale-95 ${
                    isActive('/profile') ? 'ring-2 ring-purple-500' : ''
                  }`
                : `w-12 h-12 rounded-full border flex items-center justify-center transition active:scale-95 ${
                    isActive('/profile')
                      ? 'bg-emerald-500/30 border-emerald-300 text-white shadow-glow-emerald'
                      : 'bg-emerald-950/75 border-emerald-400/40 text-emerald-200 hover:border-emerald-300'
                  }`
            }
          >
            <User className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Developer-Only Trigger Drawer for Real Supabase Scheduler Reminders */}
      {isDev && devOpen && (
        <div className="relative z-30 w-full max-w-md mx-auto px-5 mb-2">
          <div className="rounded-2xl bg-white/95 border border-purple-200 p-3 text-xs text-purple-950 shadow-2xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-purple-900 flex items-center gap-1.5">
                <BellRing className="w-4 h-4 text-purple-600" />
                DEV: Supabase Scheduler (Queue: {reminderQueue.length})
              </span>
              <button
                type="button"
                onClick={() => setDevOpen(false)}
                className="text-purple-700 hover:text-purple-950 px-2 py-0.5 rounded bg-purple-100 font-semibold"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await triggerDevSchedulerAction('start_demo', 'morning');
                    setDevStatus(res?.message || '75s Demo Started');
                    setDevOpen(false);
                  } catch (err) {
                    setDevStatus(err.message);
                  }
                }}
                className="col-span-2 px-3 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-center font-bold shadow-sm"
              >
                Start 75s Demo (0s → 25s → 50s → 75s WhatsApp)
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await triggerDevSchedulerAction('trigger_due', 'morning');
                    setDevStatus(res?.message || 'Triggered');
                    setDevOpen(false);
                  } catch (err) {
                    setDevStatus(err.message);
                  }
                }}
                className="px-2.5 py-2 rounded-xl bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 text-left font-semibold text-emerald-900"
              >
                Trigger Morning Due
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await triggerDevSchedulerAction('trigger_due', 'night');
                    setDevStatus(res?.message || 'Triggered');
                    setDevOpen(false);
                  } catch (err) {
                    setDevStatus(err.message);
                  }
                }}
                className="px-2.5 py-2 rounded-xl bg-purple-50 border border-purple-300 hover:bg-purple-100 text-left font-semibold text-purple-900"
              >
                Trigger Night Due
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await triggerDevSchedulerAction('increment_reminder', 'morning');
                    setDevStatus(res?.message || 'Incremented');
                  } catch (err) {
                    setDevStatus(err.message);
                  }
                }}
                className="px-2.5 py-2 rounded-xl bg-amber-50 border border-amber-300 hover:bg-amber-100 text-left font-semibold text-amber-900"
              >
                +1 Reminder Count
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await triggerDevSchedulerAction('reset_today', 'morning');
                    setDevStatus(res?.message || 'Reset');
                  } catch (err) {
                    setDevStatus(err.message);
                  }
                }}
                className="px-2.5 py-2 rounded-xl bg-slate-100 border border-slate-300 hover:bg-slate-200 text-left font-semibold text-slate-900"
              >
                Reset Today Doses
              </button>
            </div>
            {devStatus && (
              <div className="text-[11px] text-purple-800 bg-purple-50 rounded-lg px-2 py-1">
                {devStatus}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main
        className={`relative z-10 flex-1 w-full mx-auto px-5 pt-2 pb-6 flex flex-col justify-center ${
          isLavender ? 'max-w-md sm:max-w-2xl' : 'max-w-md sm:max-w-lg'
        }`}
      >
        {children}
      </main>
    </div>
  );
}
