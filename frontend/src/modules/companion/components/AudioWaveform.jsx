import React from 'react';

const BAR_COUNT = 25;

/**
 * Smooth emerald-green audio waveform below the robot.
 * Responds to live microphone or AI voice levels, with a gentle baseline in idle/thinking.
 */
export function AudioWaveform({ levels, state = 'idle' }) {
  const isActive = state === 'listening' || state === 'speaking' || state === 'greeting' || state === 'ending';
  const isError = state === 'error';

  return (
    <div
      className="flex items-center justify-center gap-1.5 h-14 px-6 py-2 rounded-full bg-emerald-50/90 border border-emerald-200/90 backdrop-blur-md shadow-sm"
      aria-hidden="true"
    >
      {Array.from({ length: BAR_COUNT }).map((_, i) => {
        const centerDist = Math.abs(i - (BAR_COUNT - 1) / 2) / ((BAR_COUNT - 1) / 2);
        const envelope = 1 - centerDist * 0.55;
        const rawLevel = Array.isArray(levels) && levels.length > 0
          ? levels[i % levels.length]
          : 0.12;

        const heightPercent = isActive
          ? Math.max(16, Math.min(100, (0.18 + rawLevel * 0.82) * envelope * 100))
          : 18 + Math.sin(i * 0.65) * 6;

        const barColor = isError
          ? 'bg-amber-500'
          : state === 'listening'
            ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.45)]'
            : isActive
              ? 'bg-teal-500 shadow-[0_0_8px_rgba(20,184,166,0.4)]'
              : 'bg-emerald-300';

        return (
          <span
            key={i}
            className={`w-1.5 rounded-full transition-all duration-100 ${barColor}`}
            style={{
              height: `${heightPercent}%`,
              opacity: isActive ? 0.95 : 0.6 + envelope * 0.3,
            }}
          />
        );
      })}
    </div>
  );
}
