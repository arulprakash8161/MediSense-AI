import React from 'react';

/**
 * Single 3D-style medical tablet SVG.
 */
export function SingleTabletSvg({ size = 84, idPrefix = 'tab' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${idPrefix}-top`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ECFDF5" />
          <stop offset="50%" stopColor="#6EE7B7" />
          <stop offset="100%" stopColor="#059669" />
        </radialGradient>
        <linearGradient id={`${idPrefix}-rim`} x1="15" y1="20" x2="85" y2="85" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#064E3B" />
        </linearGradient>
      </defs>

      <ellipse cx="52" cy="56" rx="34" ry="34" fill="#022C22" opacity="0.65" />
      <circle cx="50" cy="52" r="34" fill={`url(#${idPrefix}-rim)`} />
      <circle cx="48" cy="48" r="32" fill={`url(#${idPrefix}-top)`} />
      <line
        x1="28"
        y1="30"
        x2="68"
        y2="66"
        stroke="#047857"
        strokeWidth="3.5"
        strokeLinecap="round"
        opacity="0.55"
      />
      <ellipse
        cx="38"
        cy="34"
        rx="12"
        ry="6"
        transform="rotate(-30 38 34)"
        fill="#FFFFFF"
        opacity="0.65"
      />
    </svg>
  );
}

/**
 * Reusable Tablet Quantity Pictogram (1, 2, or 3 tablets).
 * Clean, static layout without flying or complicated animations.
 */
export function TabletPictogram({ count = 1, size = 180, className = '' }) {
  const tabletSize = count === 1 ? size * 0.6 : count === 2 ? size * 0.44 : size * 0.34;
  const items = Array.from({ length: count });

  return (
    <div
      className={`flex items-center justify-center gap-3 sm:gap-4 ${className}`}
      style={{ minHeight: size * 0.65 }}
      aria-hidden="true"
    >
      {items.map((_, index) => (
        <div
          key={`${count}-${index}`}
          className="drop-shadow-[0_10px_16px_rgba(16,185,129,0.22)]"
        >
          <SingleTabletSvg size={tabletSize} idPrefix={`tab-${count}-${index}`} />
        </div>
      ))}
    </div>
  );
}

/**
 * Entry Card Illustration: Blister pack with individual tablets.
 */
export function TabletBlisterPictogram({ size = 180, className = '' }) {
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
        <linearGradient id="blisterBg" x1="25" y1="20" x2="155" y2="170" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="blisterBorder" x1="25" y1="20" x2="155" y2="170" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6EE7B7" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0.25" />
        </linearGradient>
        <radialGradient id="blisterPill" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ECFDF5" />
          <stop offset="55%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </radialGradient>
      </defs>

      {/* Blister Pack */}
      <g transform="rotate(-8 90 95)">
        <rect
          x="32"
          y="26"
          width="104"
          height="136"
          rx="18"
          fill="url(#blisterBg)"
          stroke="url(#blisterBorder)"
          strokeWidth="3"
        />
        {[
          [60, 56],
          [106, 56],
          [60, 94],
          [106, 94],
          [60, 132],
          [106, 132],
        ].map(([cx, cy], idx) => (
          <g key={idx}>
            <circle cx={cx} cy={cy} r="16" fill="#064E3B" opacity="0.55" />
            {idx !== 5 ? (
              <>
                <circle cx={cx} cy={cy} r="13" fill="url(#blisterPill)" />
                <ellipse
                  cx={cx - 4}
                  cy={cy - 4}
                  rx="4.5"
                  ry="2.2"
                  transform={`rotate(-30 ${cx - 4} ${cy - 4})`}
                  fill="#FFFFFF"
                  opacity="0.65"
                />
              </>
            ) : (
              <circle
                cx={cx}
                cy={cy}
                r="12"
                stroke="#34D399"
                strokeWidth="1.5"
                strokeDasharray="3 3"
                opacity="0.5"
              />
            )}
          </g>
        ))}
      </g>

      {/* Foreground Individual 3D Tablet */}
      <g transform="translate(106, 108)">
        <ellipse cx="36" cy="40" rx="28" ry="28" fill="#022C22" opacity="0.7" />
        <circle cx="34" cy="36" r="28" fill="#047857" />
        <circle cx="32" cy="33" r="26" fill="url(#blisterPill)" />
        <line x1="16" y1="19" x2="48" y2="47" stroke="#047857" strokeWidth="3" strokeLinecap="round" opacity="0.5" />
        <ellipse cx="24" cy="22" rx="9" ry="4.5" transform="rotate(-30 24 22)" fill="#FFFFFF" opacity="0.7" />
      </g>
    </svg>
  );
}
