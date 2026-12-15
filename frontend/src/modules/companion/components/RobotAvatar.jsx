import React from 'react';
import robotAvatarImg from '../assets/robot-companion.jpg';

/**
 * Friendly 3D Healthcare AI Companion Robot Avatar on a clean white stage.
 * Zero visible text; communicates state purely through light, motion, and scale.
 */
export function RobotAvatar({ state = 'idle', audioLevel = 0 }) {
  const isListening = state === 'listening';
  const isThinking = state === 'thinking';
  const isSpeaking = state === 'speaking' || state === 'greeting' || state === 'ending';
  const isError = state === 'error';

  const auraClass = isError
    ? 'bg-amber-300/35'
    : isListening
      ? 'bg-emerald-300/45 scale-110'
      : isSpeaking
        ? 'bg-emerald-200/45'
        : 'bg-emerald-100/40';

  const voiceScale =
    isSpeaking || isListening ? 1 + Math.min(audioLevel * 0.08, 0.08) : 1;

  return (
    <div className="relative flex items-center justify-center w-60 h-60 sm:w-72 sm:h-72 select-none">
      {/* Soft ambient state halo */}
      <div
        className={`absolute inset-4 rounded-full blur-3xl transition-all duration-500 ${auraClass}`}
        aria-hidden="true"
      />

      {/* Listening pulse ring */}
      {isListening && (
        <div
          className="absolute inset-4 rounded-full border-2 border-emerald-400/60 animate-pulse-ring"
          aria-hidden="true"
        />
      )}

      {/* Thinking pulsing dots around the robot */}
      {isThinking && (
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <span
            className="absolute top-1 w-3.5 h-3.5 rounded-full bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.5)]"
            style={{ animation: 'dotBounce 1.4s infinite ease-in-out 0s' }}
          />
          <span
            className="absolute top-1/2 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.5)]"
            style={{ animation: 'dotBounce 1.4s infinite ease-in-out 0.25s' }}
          />
          <span
            className="absolute top-1/2 -left-1 w-3.5 h-3.5 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.5)]"
            style={{ animation: 'dotBounce 1.4s infinite ease-in-out 0.5s' }}
          />
        </div>
      )}

      {/* 3D Companion Robot Image */}
      <div
        className="relative w-52 h-52 sm:w-64 sm:h-64 animate-float-slow transition-transform duration-150 flex items-center justify-center"
        style={{ transform: `scale(${voiceScale})` }}
      >
        <img
          src={robotAvatarImg}
          alt="MediSense AI Companion"
          draggable={false}
          className="w-full h-full object-contain mix-blend-multiply drop-shadow-[0_14px_24px_rgba(16,185,129,0.16)]"
        />
      </div>
    </div>
  );
}
