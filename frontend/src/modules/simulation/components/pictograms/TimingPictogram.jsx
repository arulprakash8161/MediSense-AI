import React from 'react';

export function MorningPictogram({ size = 180, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="morningSky" cx="50%" cy="72%" r="65%">
          <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.45" />
          <stop offset="45%" stopColor="#F59E0B" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#064E3B" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="morningSun" x1="100" y1="68" x2="100" y2="145" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
        <linearGradient id="horizonHill" x1="20" y1="138" x2="180" y2="175" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#065F46" />
          <stop offset="50%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
      </defs>

      <circle cx="100" cy="115" r="85" fill="url(#morningSky)" />

      {/* Sun Rays */}
      {[
        [100, 42, 100, 56],
        [56, 62, 66, 72],
        [144, 62, 134, 72],
        [38, 102, 52, 102],
        [162, 102, 148, 102],
        [74, 48, 80, 61],
        [126, 48, 120, 61],
      ].map(([x1, y1, x2, y2], i) => (
        <line
          key={i}
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke="#FDE047"
          strokeWidth="5"
          strokeLinecap="round"
        />
      ))}

      {/* Rising Sun Disc */}
      <circle cx="100" cy="118" r="38" fill="url(#morningSun)" />
      <ellipse cx="90" cy="103" rx="14" ry="8" fill="#FEF9C3" opacity="0.55" />

      {/* Horizon Rolling Hills */}
      <path
        d="M16 142 C48 128, 82 134, 108 138 C134 142, 158 130, 184 142 L184 168 C184 176, 176 182, 166 182 L34 182 C24 182, 16 176, 16 168 Z"
        fill="url(#horizonHill)"
      />
      <path
        d="M16 142 C48 128, 82 134, 108 138 C134 142, 158 130, 184 142"
        stroke="#6EE7B7"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.7"
      />
      <ellipse cx="100" cy="141" rx="44" ry="4" fill="#FDE047" opacity="0.5" />
    </svg>
  );
}

export function AfternoonPictogram({ size = 180, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="afternoonAura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.6" />
          <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="fullSunGrad" cx="38%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="45%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#D97706" />
        </radialGradient>
      </defs>

      <circle cx="100" cy="100" r="92" fill="url(#afternoonAura)" />

      {Array.from({ length: 12 }).map((_, idx) => {
        const angle = (idx * 30 * Math.PI) / 180;
        const x1 = 100 + Math.cos(angle) * 56;
        const y1 = 100 + Math.sin(angle) * 56;
        const x2 = 100 + Math.cos(angle) * 76;
        const y2 = 100 + Math.sin(angle) * 76;
        return (
          <line
            key={idx}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="#FDE047"
            strokeWidth="6"
            strokeLinecap="round"
          />
        );
      })}

      <circle cx="100" cy="100" r="44" fill="url(#fullSunGrad)" />
      <ellipse
        cx="85"
        cy="83"
        rx="16"
        ry="10"
        transform="rotate(-20 85 83)"
        fill="#FFFFFF"
        opacity="0.5"
      />
    </svg>
  );
}

export function NightPictogram({ size = 180, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="nightAura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#6366F1" stopOpacity="0.35" />
          <stop offset="60%" stopColor="#1E1B4B" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#020617" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="moonGrad" x1="65" y1="45" x2="140" y2="155" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="55%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#CA8A04" />
        </linearGradient>
      </defs>

      <circle cx="100" cy="100" r="90" fill="url(#nightAura)" />

      {/* Crescent Moon */}
      <path
        d="M126 48 C96 48, 72 72, 72 102 C72 132, 96 156, 126 156 C135 156, 144 154, 152 149 C128 148, 108 128, 108 102 C108 76, 128 56, 152 55 C144 50, 135 48, 126 48 Z"
        fill="url(#moonGrad)"
      />

      {/* Stars */}
      {[
        { cx: 52, cy: 62, r: 5 },
        { cx: 148, cy: 68, r: 6.5 },
        { cx: 158, cy: 112, r: 4.5 },
        { cx: 64, cy: 142, r: 4 },
      ].map((star, i) => (
        <path
          key={i}
          d={`M${star.cx} ${star.cy - star.r * 1.8} L${star.cx + star.r * 0.55} ${star.cy - star.r * 0.55} L${star.cx + star.r * 1.8} ${star.cy} L${star.cx + star.r * 0.55} ${star.cy + star.r * 0.55} L${star.cx} ${star.cy + star.r * 1.8} L${star.cx - star.r * 0.55} ${star.cy + star.r * 0.55} L${star.cx - star.r * 1.8} ${star.cy} L${star.cx - star.r * 0.55} ${star.cy - star.r * 0.55} Z`}
          fill="#FEF08A"
        />
      ))}
    </svg>
  );
}

/**
 * Reusable 3D-style Timing Pictogram (Morning / Afternoon / Night).
 */
export function TimingPictogram({ type = 'morning', size = 180, className = '' }) {
  if (type === 'afternoon') {
    return <AfternoonPictogram size={size} className={className} />;
  }
  if (type === 'night') {
    return <NightPictogram size={size} className={className} />;
  }
  return <MorningPictogram size={size} className={className} />;
}
