import React from 'react';

export function EmeraldWaveBackground() {
  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      aria-hidden="true"
    >
      <svg
        className="absolute inset-0 w-full h-full opacity-55"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        fill="none"
      >
        <defs>
          <linearGradient id="waveGrad1" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0" />
            <stop offset="35%" stopColor="#34d399" stopOpacity="0.45" />
            <stop offset="70%" stopColor="#10b981" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#059669" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="waveGrad2" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#059669" stopOpacity="0" />
            <stop offset="50%" stopColor="#6ee7b7" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
          <filter id="waveBlur" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>
        <path
          d="M-80 260 C240 160, 480 370, 780 250 C1080 130, 1280 290, 1520 210"
          stroke="url(#waveGrad1)"
          strokeWidth="3"
          filter="url(#waveBlur)"
        />
        <path
          d="M-80 300 C260 410, 520 190, 840 310 C1140 420, 1300 220, 1520 290"
          stroke="url(#waveGrad2)"
          strokeWidth="2"
        />
        <path
          d="M-80 650 C280 540, 560 760, 880 620 C1180 490, 1340 690, 1520 590"
          stroke="url(#waveGrad1)"
          strokeWidth="2.5"
          filter="url(#waveBlur)"
        />
        <path
          d="M-80 700 C300 790, 620 570, 960 710 C1240 820, 1360 640, 1520 680"
          stroke="url(#waveGrad2)"
          strokeWidth="1.5"
        />
      </svg>
      <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[380px] h-[220px] rounded-full bg-emerald-500/15 blur-3xl animate-pulse-slow" />
    </div>
  );
}

export function HeartMedicineLogo({ className = 'w-14 h-14' }) {
  return (
    <svg viewBox="0 0 96 96" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="heart3d" x1="16" y1="12" x2="82" y2="86" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="45%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <filter id="heartGlow" x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#10b981" floodOpacity="0.65" />
        </filter>
      </defs>
      <path
        d="M48 84 C48 84 12 61 12 34 C12 20 23 11 35 11 C42 11 46 15 48 19 C50 15 54 11 61 11 C73 11 84 20 84 34 C84 61 48 84 48 84 Z"
        fill="url(#heart3d)"
        stroke="#a7f3d0"
        strokeWidth="2"
        filter="url(#heartGlow)"
      />
      <ellipse cx="31" cy="27" rx="9" ry="5" transform="rotate(-25 31 27)" fill="#ffffff" opacity="0.45" />
      <rect x="43" y="31" width="10" height="30" rx="4" fill="#ffffff" />
      <rect x="33" y="41" width="30" height="10" rx="4" fill="#ffffff" />
    </svg>
  );
}

export function CameraBlisterPictogram({ className = 'w-28 h-28' }) {
  return (
    <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="camBody" x1="14" y1="36" x2="104" y2="106" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4ade80" />
          <stop offset="55%" stopColor="#16a34a" />
          <stop offset="100%" stopColor="#14532d" />
        </linearGradient>
        <linearGradient id="lensGrad" x1="36" y1="48" x2="76" y2="92" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="50%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
        <linearGradient id="blister3d" x1="78" y1="22" x2="128" y2="98" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="100%" stopColor="#94a3b8" />
        </linearGradient>
      </defs>
      {/* Blister pack tucked behind right */}
      <g transform="rotate(14 102 58)">
        <rect x="76" y="18" width="48" height="74" rx="10" fill="url(#blister3d)" stroke="#ffffff" strokeWidth="1.5" />
        <ellipse cx="90" cy="36" rx="7" ry="6" fill="#fef08a" stroke="#eab308" strokeWidth="1.2" />
        <ellipse cx="110" cy="36" rx="7" ry="6" fill="#fef08a" stroke="#eab308" strokeWidth="1.2" />
        <ellipse cx="90" cy="56" rx="7" ry="6" fill="#fef08a" stroke="#eab308" strokeWidth="1.2" />
        <ellipse cx="110" cy="56" rx="7" ry="6" fill="#fef08a" stroke="#eab308" strokeWidth="1.2" />
        <ellipse cx="90" cy="76" rx="7" ry="6" fill="#fef08a" stroke="#eab308" strokeWidth="1.2" />
        <ellipse cx="110" cy="76" rx="7" ry="6" fill="#fef08a" stroke="#eab308" strokeWidth="1.2" />
      </g>
      {/* 3D Camera */}
      <path d="M36 32 H68 L74 44 H30 L36 32 Z" fill="#22c55e" />
      <rect x="14" y="42" width="84" height="62" rx="16" fill="url(#camBody)" stroke="#86efac" strokeWidth="2" />
      <circle cx="84" cy="54" r="4" fill="#fef08a" />
      <circle cx="54" cy="73" r="22" fill="#052e16" stroke="#bbf7d0" strokeWidth="3" />
      <circle cx="54" cy="73" r="15" fill="url(#lensGrad)" />
      <circle cx="48" cy="67" r="5" fill="#ffffff" opacity="0.7" />
    </svg>
  );
}

export function SimulationPictogram({ className = 'w-28 h-28' }) {
  return (
    <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="tonic3d" x1="82" y1="22" x2="118" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fbbf24" />
          <stop offset="65%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
        <linearGradient id="pad3d" x1="16" y1="68" x2="96" y2="122" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e879f9" />
          <stop offset="50%" stopColor="#9333ea" />
          <stop offset="100%" stopColor="#581c87" />
        </linearGradient>
      </defs>
      {/* Tonic bottle */}
      <rect x="92" y="16" width="22" height="10" rx="3" fill="#e2e8f0" />
      <rect x="82" y="30" width="42" height="58" rx="10" fill="url(#tonic3d)" stroke="#fde68a" strokeWidth="1.5" />
      <rect x="86" y="46" width="34" height="26" rx="4" fill="#fef3c7" />
      <path d="M103 52 V66 M96 59 H110" stroke="#9333ea" strokeWidth="3.5" strokeLinecap="round" />
      {/* Measuring cup */}
      <path d="M98 92 H128 L124 120 H102 L98 92 Z" fill="#bae6fd" fillOpacity="0.45" stroke="#e0f2fe" strokeWidth="2" />
      <path d="M100 106 H126 L124 119 H102 L100 106 Z" fill="#38bdf8" fillOpacity="0.8" />
      {/* Tablet */}
      <ellipse cx="32" cy="40" rx="16" ry="12" fill="#f8fafc" stroke="#e9d5ff" strokeWidth="2" />
      <line x1="20" y1="40" x2="44" y2="40" stroke="#a855f7" strokeWidth="2" />
      {/* 3D Gaming Controller */}
      <path
        d="M26 74 C14 74 10 92 14 110 C16 118 24 120 30 112 L38 102 H68 L76 112 C82 120 90 118 92 110 C96 92 92 74 80 74 H26 Z"
        fill="url(#pad3d)"
        stroke="#f3e8ff"
        strokeWidth="2"
      />
      <path d="M32 84 V98 M25 91 H39" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />
      <circle cx="72" cy="86" r="3.5" fill="#4ade80" />
      <circle cx="80" cy="92" r="3.5" fill="#facc15" />
      <circle cx="65" cy="93" r="3.5" fill="#38bdf8" />
      <circle cx="73" cy="99" r="3.5" fill="#f43f5e" />
    </svg>
  );
}

export function CompanionRobotPictogram({ className = 'w-28 h-28' }) {
  return (
    <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="botHead" x1="30" y1="30" x2="108" y2="106" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#93c5fd" />
          <stop offset="55%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#1e3a8a" />
        </linearGradient>
      </defs>
      {/* Sound waves */}
      <path d="M16 58 C10 66, 10 82, 16 90" stroke="#60a5fa" strokeWidth="4" strokeLinecap="round" />
      <path d="M8 50 C0 64, 0 84, 8 98" stroke="#38bdf8" strokeWidth="3.5" strokeLinecap="round" opacity="0.7" />
      <path d="M124 58 C130 66, 130 82, 124 90" stroke="#60a5fa" strokeWidth="4" strokeLinecap="round" />
      <path d="M132 50 C140 64, 140 84, 132 98" stroke="#38bdf8" strokeWidth="3.5" strokeLinecap="round" opacity="0.7" />
      {/* Antenna */}
      <line x1="70" y1="20" x2="70" y2="34" stroke="#93c5fd" strokeWidth="4" strokeLinecap="round" />
      <circle cx="70" cy="16" r="7" fill="#38bdf8" stroke="#ffffff" strokeWidth="2" />
      {/* Head */}
      <rect x="28" y="34" width="84" height="68" rx="24" fill="url(#botHead)" stroke="#bfdbfe" strokeWidth="2.5" />
      {/* Visor */}
      <rect x="40" y="50" width="60" height="30" rx="14" fill="#0f172a" stroke="#60a5fa" strokeWidth="1.5" />
      {/* Glowing friendly eyes */}
      <circle cx="56" cy="65" r="7" fill="#38bdf8" />
      <circle cx="54" cy="62" r="2.5" fill="#ffffff" />
      <circle cx="84" cy="65" r="7" fill="#38bdf8" />
      <circle cx="82" cy="62" r="2.5" fill="#ffffff" />
      {/* Smile */}
      <path d="M58 88 Q70 96 82 88" stroke="#bae6fd" strokeWidth="3.5" strokeLinecap="round" />
      {/* Shoulders */}
      <path d="M44 106 C44 102 96 102 96 106 L104 122 H36 L44 106 Z" fill="#1d4ed8" stroke="#93c5fd" strokeWidth="2" />
    </svg>
  );
}

export function EmergencySirenPictogram({ className = 'w-28 h-28' }) {
  return (
    <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="sirenDome" x1="42" y1="36" x2="98" y2="98" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fca5a5" />
          <stop offset="45%" stopColor="#ef4444" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>
      </defs>
      {/* Radiating alert beams */}
      <line x1="70" y1="10" x2="70" y2="24" stroke="#fca5a5" strokeWidth="5" strokeLinecap="round" />
      <line x1="28" y1="26" x2="39" y2="37" stroke="#f87171" strokeWidth="5" strokeLinecap="round" />
      <line x1="112" y1="26" x2="101" y2="37" stroke="#f87171" strokeWidth="5" strokeLinecap="round" />
      <line x1="14" y1="60" x2="28" y2="62" stroke="#ef4444" strokeWidth="5" strokeLinecap="round" />
      <line x1="126" y1="60" x2="112" y2="62" stroke="#ef4444" strokeWidth="5" strokeLinecap="round" />
      {/* Siren Dome */}
      <path
        d="M38 96 V64 C38 46 52 32 70 32 C88 32 102 46 102 64 V96 H38 Z"
        fill="url(#sirenDome)"
        stroke="#fecaca"
        strokeWidth="2.5"
      />
      <ellipse cx="56" cy="54" rx="8" ry="14" transform="rotate(-15 56 54)" fill="#ffffff" opacity="0.4" />
      {/* White medical cross on siren */}
      <rect x="66" y="54" width="8" height="24" rx="2" fill="#ffffff" opacity="0.9" />
      <rect x="58" y="62" width="24" height="8" rx="2" fill="#ffffff" opacity="0.9" />
      {/* Base */}
      <rect x="28" y="96" width="84" height="20" rx="8" fill="#334155" stroke="#94a3b8" strokeWidth="2" />
    </svg>
  );
}

export function CaregiverPictogram({ className = 'w-16 h-16' }) {
  return (
    <svg viewBox="0 0 96 96" className={className} fill="none" aria-hidden="true">
      <circle cx="38" cy="30" r="14" fill="#34d399" stroke="#ecfdf5" strokeWidth="2" />
      <path d="M16 74 C16 56 26 48 38 48 C50 48 60 56 60 74" fill="#10b981" stroke="#a7f3d0" strokeWidth="2" />
      {/* Heart badge */}
      <path
        d="M71 58 C71 58 55 48 55 37 C55 31 60 27 65 27 C68 27 70 29 71 31 C72 29 74 27 77 27 C82 27 87 31 87 37 C87 48 71 58 71 58 Z"
        fill="#f43f5e"
        stroke="#fecdd3"
        strokeWidth="2"
      />
    </svg>
  );
}

export function FamilyPictogram({ className = 'w-16 h-16' }) {
  return (
    <svg viewBox="0 0 96 96" className={className} fill="none" aria-hidden="true">
      <circle cx="32" cy="30" r="12" fill="#60a5fa" stroke="#eff6ff" strokeWidth="2" />
      <path d="M14 74 C14 57 22 50 32 50 C42 50 50 57 50 74" fill="#3b82f6" />
      <circle cx="64" cy="34" r="10" fill="#a78bfa" stroke="#f5f3ff" strokeWidth="2" />
      <path d="M48 74 C48 60 55 53 64 53 C73 53 80 60 80 74" fill="#8b5cf6" />
      <circle cx="48" cy="50" r="8" fill="#fbbf24" stroke="#fef3c7" strokeWidth="2" />
      <path d="M35 76 C35 66 41 61 48 61 C55 61 61 66 61 76" fill="#f59e0b" />
    </svg>
  );
}

export function AmbulancePictogram({ className = 'w-16 h-16' }) {
  return (
    <svg viewBox="0 0 96 96" className={className} fill="none" aria-hidden="true">
      <rect x="38" y="18" width="16" height="8" rx="4" fill="#ef4444" />
      <path d="M12 30 H58 L76 48 H84 V70 H12 V30 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
      <path d="M58 34 L72 48 H58 V34 Z" fill="#38bdf8" />
      <rect x="28" y="42" width="8" height="20" rx="2" fill="#ef4444" />
      <rect x="22" y="48" width="20" height="8" rx="2" fill="#ef4444" />
      <circle cx="28" cy="72" r="9" fill="#1e293b" stroke="#94a3b8" strokeWidth="2.5" />
      <circle cx="68" cy="72" r="9" fill="#1e293b" stroke="#94a3b8" strokeWidth="2.5" />
    </svg>
  );
}

export function TimeOfDayPictogram({ category = 'morning', className = 'w-14 h-14' }) {
  if (category === 'night') {
    return (
      <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="#1e1b4b" stroke="#818cf8" strokeWidth="2" />
        <path
          d="M36 16 C26 18 20 28 22 38 C24 47 34 52 44 48 C35 47 30 40 30 32 C30 24 33 19 36 16 Z"
          fill="#fde047"
        />
        <circle cx="46" cy="22" r="2.5" fill="#fef08a" />
        <circle cx="48" cy="35" r="2" fill="#fef08a" />
      </svg>
    );
  }
  if (category === 'afternoon') {
    return (
      <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="#451a03" stroke="#fbbf24" strokeWidth="2" />
        <circle cx="32" cy="32" r="12" fill="#facc15" />
        <line x1="32" y1="10" x2="32" y2="16" stroke="#fde047" strokeWidth="3" strokeLinecap="round" />
        <line x1="32" y1="48" x2="32" y2="54" stroke="#fde047" strokeWidth="3" strokeLinecap="round" />
        <line x1="10" y1="32" x2="16" y2="32" stroke="#fde047" strokeWidth="3" strokeLinecap="round" />
        <line x1="48" y1="32" x2="54" y2="32" stroke="#fde047" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  // Morning sunrise
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="28" fill="#064e3b" stroke="#34d399" strokeWidth="2" />
      <path d="M18 42 A14 14 0 0 1 46 42 Z" fill="#fb923c" />
      <line x1="12" y1="44" x2="52" y2="44" stroke="#6ee7b7" strokeWidth="3" strokeLinecap="round" />
      <line x1="32" y1="18" x2="32" y2="24" stroke="#fde047" strokeWidth="3" strokeLinecap="round" />
      <line x1="18" y1="26" x2="22" y2="30" stroke="#fde047" strokeWidth="3" strokeLinecap="round" />
      <line x1="46" y1="26" x2="42" y2="30" stroke="#fde047" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function FoodTimingPictogram({ instruction, className = 'w-14 h-14' }) {
  if (!instruction) return null;
  const isBefore = instruction === 'before_food';
  const isWith = instruction === 'with_food';

  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <circle
        cx="32"
        cy="32"
        r="28"
        fill={isBefore ? '#312e81' : isWith ? '#0f766e' : '#065f46'}
        stroke={isBefore ? '#a5b4fc' : '#6ee7b7'}
        strokeWidth="2"
      />
      {/* Plate */}
      <circle cx="32" cy="36" r="14" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
      <circle cx="32" cy="36" r="8" fill={isBefore ? '#e2e8f0' : '#f59e0b'} />
      {isBefore && (
        <path d="M18 18 L28 24 M28 18 L18 24" stroke="#f87171" strokeWidth="3" strokeLinecap="round" />
      )}
      {!isBefore && (
        <path d="M40 16 L45 21 L54 12" stroke="#4ade80" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

export function DosagePictogram({ medicineType, quantity = 1, className = 'w-20 h-14' }) {
  if (medicineType === 'tablet') {
    const count = Math.min(Math.max(Number(quantity) || 1, 1), 4);
    return (
      <div className={`flex items-center justify-center gap-1.5 ${className}`} aria-hidden="true">
        {Array.from({ length: count }).map((_, i) => (
          <svg key={i} viewBox="0 0 40 40" className="w-9 h-9">
            <circle cx="20" cy="20" r="16" fill="#f8fafc" stroke="#93c5fd" strokeWidth="2.5" />
            <line x1="8" y1="20" x2="32" y2="20" stroke="#60a5fa" strokeWidth="2.5" />
          </svg>
        ))}
      </div>
    );
  }

  if (medicineType === 'tonic') {
    return (
      <svg viewBox="0 0 80 64" className={className} fill="none" aria-hidden="true">
        <path d="M18 12 H62 L55 56 H25 L18 12 Z" fill="#e0f2fe" fillOpacity="0.25" stroke="#bae6fd" strokeWidth="2.5" />
        <path d="M22 32 H58 L55 54 H25 L22 32 Z" fill="#38bdf8" fillOpacity="0.85" />
        <line x1="28" y1="22" x2="40" y2="22" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
        <line x1="29" y1="34" x2="43" y2="34" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
        <line x1="30" y1="45" x2="40" y2="45" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  return null;
}

export function StatusBadgePictogram({ status, className = 'w-12 h-12' }) {
  if (status === 'confirmed') {
    return (
      <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
        <circle cx="24" cy="24" r="21" fill="#16a34a" stroke="#86efac" strokeWidth="2.5" />
        <path d="M14 25 L21 32 L34 17" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (status === 'unconfirmed') {
    return (
      <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
        <path
          d="M24 6 L44 40 H4 L24 6 Z"
          fill="#d97706"
          stroke="#fde68a"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <line x1="24" y1="18" x2="24" y2="29" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />
        <circle cx="24" cy="35" r="2.2" fill="#ffffff" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill="#1d4ed8" stroke="#93c5fd" strokeWidth="2.5" />
      <path d="M24 13 V25 L32 29" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LavenderWaveBackground() {
  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      aria-hidden="true"
    >
      {/* Soft luminous lavender orbs */}
      <div className="absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full bg-white/60 blur-3xl" />
      <div className="absolute top-1/4 -right-24 w-[460px] h-[460px] rounded-full bg-purple-300/35 blur-3xl" />
      <div className="absolute -bottom-28 left-1/3 w-[520px] h-[360px] rounded-full bg-violet-300/35 blur-3xl" />

      {/* Smooth flowing pastel purple silk waves */}
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        fill="none"
      >
        <defs>
          <linearGradient id="lavRibbon1" x1="0" y1="0" x2="1440" y2="900" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
            <stop offset="50%" stopColor="#d8c4fb" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#c4b5fd" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id="lavRibbon2" x1="1440" y1="0" x2="0" y2="900" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#c084fc" stopOpacity="0.22" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#a78bfa" stopOpacity="0.18" />
          </linearGradient>
        </defs>

        <path
          d="M-120 180 C240 60, 560 320, 920 170 C1180 60, 1360 190, 1560 110 L1560 380 C1260 460, 960 220, 620 360 C300 490, 60 320, -120 400 Z"
          fill="url(#lavRibbon1)"
        />
        <path
          d="M-120 620 C220 490, 540 760, 920 600 C1220 470, 1380 630, 1560 540 L1560 940 L-120 940 Z"
          fill="url(#lavRibbon2)"
        />
        <path
          d="M-80 210 C280 110, 600 340, 960 200 C1220 100, 1380 220, 1520 150"
          stroke="#ffffff"
          strokeOpacity="0.7"
          strokeWidth="2.5"
        />
        <path
          d="M-80 680 C260 560, 580 790, 940 640 C1200 530, 1360 670, 1520 590"
          stroke="#ffffff"
          strokeOpacity="0.55"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
}

export function HeartEcgLogo({ className = 'w-16 h-16' }) {
  return (
    <svg viewBox="0 0 96 96" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="heartEcgGrad" x1="16" y1="12" x2="82" y2="86" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="45%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <filter id="heartEcgShadow" x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#10b981" floodOpacity="0.35" />
        </filter>
      </defs>
      <path
        d="M48 84 C48 84 12 61 12 34 C12 20 23 11 35 11 C42 11 46 15 48 19 C50 15 54 11 61 11 C73 11 84 20 84 34 C84 61 48 84 48 84 Z"
        fill="url(#heartEcgGrad)"
        stroke="#d1fae5"
        strokeWidth="2"
        filter="url(#heartEcgShadow)"
      />
      <ellipse cx="31" cy="26" rx="9" ry="4.5" transform="rotate(-25 31 26)" fill="#ffffff" opacity="0.45" />
      <path
        d="M22 47 H34 L39 36 L45 58 L51 31 L57 52 L62 47 H74"
        stroke="#ffffff"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
