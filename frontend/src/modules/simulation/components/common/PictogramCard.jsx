import React from 'react';
import { motion } from 'framer-motion';

/**
 * Rounded glassmorphism pictogram container with soft neon borders and
 * semantic feedback states (default, selected, correct, incorrect).
 */
export function PictogramCard({
  children,
  onClick,
  ariaLabel,
  accent = 'emerald',
  state = 'default', // 'default' | 'correct' | 'incorrect'
  disabled = false,
  className = '',
}) {
  const isInteractive = typeof onClick === 'function';

  let stateClasses =
    accent === 'indigo' ? 'neon-indigo-border' : 'neon-emerald-border';

  if (state === 'correct') {
    stateClasses =
      'border-2 border-emerald-400 shadow-[0_0_45px_rgba(16,185,129,0.55)] bg-emerald-500/20';
  } else if (state === 'incorrect') {
    stateClasses =
      'border-2 border-rose-500 shadow-[0_0_40px_rgba(244,63,94,0.45)] bg-rose-500/15';
  }

  const Component = isInteractive ? motion.button : motion.div;

  return (
    <Component
      type={isInteractive ? 'button' : undefined}
      onClick={isInteractive && !disabled ? onClick : undefined}
      disabled={isInteractive ? disabled : undefined}
      aria-label={ariaLabel}
      whileTap={isInteractive && !disabled ? { scale: 0.96 } : undefined}
      whileHover={isInteractive && !disabled ? { scale: 1.025, y: -2 } : undefined}
      animate={
        state === 'incorrect'
          ? { x: [0, -8, 8, -6, 6, 0] }
          : { x: 0 }
      }
      transition={{ duration: 0.4 }}
      className={`relative glass-panel rounded-3xl flex items-center justify-center p-6 sm:p-8 transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-400/60 ${
        isInteractive && !disabled ? 'cursor-pointer' : ''
      } ${stateClasses} ${className}`}
    >
      {children}
    </Component>
  );
}
