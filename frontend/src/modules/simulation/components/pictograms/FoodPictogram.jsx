import React from 'react';
import { ArrowRight } from 'lucide-react';
import { SingleTabletSvg } from './TabletPictogram';
import { TonicBottlePictogram } from './SyrupPictogram';

/**
 * 3D-style Food Plate SVG containing rice and vegetables.
 */
export function FoodPlateSvg({ size = 110, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="plateOuter" cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="70%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#64748B" />
        </radialGradient>
        <radialGradient id="plateInner" cx="45%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </radialGradient>
      </defs>

      <circle cx="60" cy="63" r="46" fill="#0F172A" opacity="0.45" />
      <circle cx="60" cy="60" r="46" fill="url(#plateOuter)" />
      <circle cx="60" cy="60" r="35" fill="url(#plateInner)" stroke="#94A3B8" strokeWidth="1.5" />

      {/* Rice mound */}
      <path
        d="M36 66 C36 47, 68 47, 68 66 C68 75, 36 75, 36 66 Z"
        fill="#FEF3C7"
        stroke="#FDE68A"
        strokeWidth="1.5"
      />
      {/* Curry / Sambar bowl */}
      <circle cx="72" cy="51" r="11" fill="#F59E0B" stroke="#D97706" strokeWidth="2" />
      <circle cx="69" cy="49" r="3.5" fill="#FDE68A" opacity="0.7" />
      {/* Vegetables */}
      <circle cx="66" cy="74" r="8" fill="#10B981" />
      <circle cx="55" cy="76" r="6" fill="#34D399" />
      <circle cx="76" cy="70" r="5" fill="#EF4444" />
    </svg>
  );
}

/**
 * Reusable Food Instruction Sequence Pictogram.
 * - sequence="before": Medicine -> Food Plate
 * - sequence="after":  Food Plate -> Medicine
 * - medicineType="tablet" | "syrup"
 */
export function FoodPictogram({
  sequence = 'before',
  medicineType = 'tablet',
  size = 110,
  className = '',
}) {
  const medicineNode =
    medicineType === 'syrup' ? (
      <TonicBottlePictogram size={size * 0.92} />
    ) : (
      <SingleTabletSvg size={size * 0.85} idPrefix={`food-tab-${sequence}`} />
    );

  const foodNode = <FoodPlateSvg size={size * 0.92} />;

  const firstItem = sequence === 'before' ? medicineNode : foodNode;
  const secondItem = sequence === 'before' ? foodNode : medicineNode;

  return (
    <div
      className={`flex items-center justify-center gap-2 sm:gap-3 ${className}`}
      aria-hidden="true"
    >
      <div className="flex items-center justify-center">{firstItem}</div>
      <div className="flex items-center justify-center rounded-full bg-emerald-500/20 p-2 border border-emerald-400/40 text-emerald-300">
        <ArrowRight className="w-6 h-6 sm:w-7 sm:h-7 stroke-[2.75]" />
      </div>
      <div className="flex items-center justify-center">{secondItem}</div>
    </div>
  );
}

export function BeforeFoodPictogram({ medicineType = 'tablet', size = 110, className = '' }) {
  return (
    <FoodPictogram
      sequence="before"
      medicineType={medicineType}
      size={size}
      className={className}
    />
  );
}

export function AfterFoodPictogram({ medicineType = 'tablet', size = 110, className = '' }) {
  return (
    <FoodPictogram
      sequence="after"
      medicineType={medicineType}
      size={size}
      className={className}
    />
  );
}
