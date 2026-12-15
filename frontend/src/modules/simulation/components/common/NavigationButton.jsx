import React from 'react';
import { motion } from 'framer-motion';

/**
 * Large accessible icon-only navigation button for elderly users.
 */
export function NavigationButton({
  icon: Icon,
  onClick,
  ariaLabel,
  disabled = false,
  variant = 'default',
  className = '',
}) {
  const variantClasses =
    variant === 'primary'
      ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/35 shadow-[0_0_24px_rgba(16,185,129,0.22)]'
      : 'glass-panel neon-emerald-border text-emerald-200/90 hover:text-white hover:border-emerald-300/55';

  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      whileTap={disabled ? undefined : { scale: 0.92 }}
      whileHover={disabled ? undefined : { scale: 1.04 }}
      className={`inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-full border transition-all focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-400/50 ${
        disabled
          ? 'opacity-30 cursor-not-allowed bg-emerald-950/20 border-emerald-900/30 text-emerald-700'
          : `cursor-pointer ${variantClasses}`
      } ${className}`}
    >
      <Icon className="w-7 h-7 sm:w-8 sm:h-8 stroke-[2.25]" aria-hidden="true" />
    </motion.button>
  );
}
