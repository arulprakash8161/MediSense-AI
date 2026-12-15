import React from 'react';

/**
 * Reusable 3D-style Tonic Bottle Pictogram (without cup).
 */
export function TonicBottlePictogram({ size = 120, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 140 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="tonicBody" x1="35" y1="45" x2="105" y2="148" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="50%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>
        <linearGradient id="tonicCap" x1="52" y1="12" x2="88" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C7D2FE" />
          <stop offset="100%" stopColor="#818CF8" />
        </linearGradient>
      </defs>

      <rect x="52" y="14" width="36" height="20" rx="5" fill="url(#tonicCap)" />
      <rect x="57" y="34" width="26" height="14" fill="#4338CA" />
      <path
        d="M38 64 C38 52, 50 46, 70 46 C90 46, 102 52, 102 64 L102 136 C102 144, 96 150, 88 150 L52 150 C44 150, 38 144, 38 136 Z"
        fill="url(#tonicBody)"
        stroke="#A5B4FC"
        strokeWidth="2.5"
      />
      <rect x="42" y="78" width="56" height="44" rx="6" fill="#E0E7FF" opacity="0.92" />
      <path d="M70 89 V111 M59 100 H81" stroke="#4F46E5" strokeWidth="5" strokeLinecap="round" />
      <path d="M48 64 L48 134" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.3" />
    </svg>
  );
}

/**
 * Reusable Calibrated Graduated Measuring Cup Pictogram.
 * Uses identical dimensions and calibrated scale (0, 5, 10, 15 mL ticks)
 * with ZERO numerical or text labels and NO pouring animations.
 */
export function SyrupPictogram({
  levelMl = 0,
  maxMl = 15,
  size = 160,
  idSuffix = 'cup',
  className = '',
}) {
  const ratio = Math.max(0, Math.min(1, levelMl / maxMl));
  const cupHeight = 104;
  const cupBottomY = 166;
  const fillHeight = cupHeight * ratio;
  const fillY = cupBottomY - fillHeight;

  const mark15Y = cupBottomY - cupHeight * (15 / 15);
  const mark10Y = cupBottomY - cupHeight * (10 / 15);
  const mark5Y = cupBottomY - cupHeight * (5 / 15);

  const clipId = `cupClip-${idSuffix}-${levelMl}`;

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
        <linearGradient id={`syrupLiquid-${idSuffix}`} x1="100" y1="60" x2="100" y2="170" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="50%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#4338CA" />
        </linearGradient>
        <linearGradient id={`cupGlass-${idSuffix}`} x1="56" y1="50" x2="144" y2="170" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0E7FF" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#818CF8" stopOpacity="0.06" />
        </linearGradient>
        <clipPath id={clipId}>
          <path d="M56 54 L144 54 L134 166 C133 171, 128 174, 122 174 L78 174 C72 174, 67 171, 66 166 Z" />
        </clipPath>
      </defs>

      {/* Measuring Cup Rim */}
      <ellipse cx="100" cy="54" rx="44" ry="8" fill="#1E1B4B" stroke="#A5B4FC" strokeWidth="2.5" opacity="0.7" />

      {/* Calibrated Liquid Level */}
      {levelMl > 0 && (
        <g clipPath={`url(#${clipId})`}>
          <rect
            x="50"
            y={fillY}
            width="100"
            height={fillHeight + 10}
            fill={`url(#syrupLiquid-${idSuffix})`}
          />
          <ellipse cx="100" cy={fillY} rx="42" ry="5" fill="#93C5FD" opacity="0.8" />
        </g>
      )}

      {/* Transparent Glass Cup Body */}
      <path
        d="M56 54 L144 54 L134 166 C133 171, 128 174, 122 174 L78 174 C72 174, 67 171, 66 166 Z"
        fill={`url(#cupGlass-${idSuffix})`}
        stroke="#C7D2FE"
        strokeWidth="3"
      />

      {/* Calibrated Graduation Marks (No numbers) */}
      {[mark15Y, mark10Y, mark5Y].map((y, idx) => (
        <g key={idx}>
          <line
            x1="68"
            y1={y}
            x2="96"
            y2={y}
            stroke="#E0E7FF"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.9"
          />
          <circle cx="103" cy={y} r="2.5" fill="#E0E7FF" opacity="0.8" />
        </g>
      ))}

      {/* Specular Highlight */}
      <path d="M66 64 L73 160" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.32" />
    </svg>
  );
}

/**
 * Entry Card Illustration: Tonic bottle with graduated measuring cup.
 */
export function SyrupBottleAndCupPictogram({ size = 180, className = '' }) {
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
        <linearGradient id="bottleBody" x1="36" y1="62" x2="108" y2="174" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="50%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>
        <linearGradient id="bottleCap" x1="56" y1="24" x2="88" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C7D2FE" />
          <stop offset="100%" stopColor="#818CF8" />
        </linearGradient>
        <linearGradient id="miniCupFill" x1="145" y1="115" x2="145" y2="170" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#4338CA" />
        </linearGradient>
      </defs>

      {/* Tonic Bottle */}
      <rect x="56" y="24" width="32" height="20" rx="5" fill="url(#bottleCap)" />
      <rect x="60" y="44" width="24" height="14" fill="#4338CA" />
      <path
        d="M42 74 C42 62, 54 56, 72 56 C90 56, 102 62, 102 74 L102 162 C102 170, 96 176, 88 176 L56 176 C48 176, 42 170, 42 162 Z"
        fill="url(#bottleBody)"
        stroke="#A5B4FC"
        strokeWidth="2.5"
      />
      <rect x="46" y="92" width="52" height="48" rx="6" fill="#E0E7FF" opacity="0.9" />
      <path d="M72 104 V128 M60 116 H84" stroke="#4F46E5" strokeWidth="5" strokeLinecap="round" />
      <path d="M52 74 L52 158" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.3" />

      {/* Graduated Measuring Cup */}
      <g transform="translate(8, 6)">
        <path
          d="M114 106 L166 106 L160 166 C159 170, 155 172, 151 172 L129 172 C125 172, 121 170, 120 166 Z"
          fill="#1E1B4B"
          fillOpacity="0.65"
          stroke="#C7D2FE"
          strokeWidth="2.5"
        />
        <path
          d="M118 134 L162 134 L159 166 C158 169, 155 171, 151 171 L129 171 C125 171, 122 169, 121 166 Z"
          fill="url(#miniCupFill)"
        />
        <line x1="122" y1="122" x2="136" y2="122" stroke="#E0E7FF" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="123" y1="138" x2="136" y2="138" stroke="#E0E7FF" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="124" y1="154" x2="136" y2="154" stroke="#E0E7FF" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}
