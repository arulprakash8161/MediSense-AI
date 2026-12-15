import React from 'react';
import { RotateCcw, Volume2 } from 'lucide-react';
import { motion } from 'framer-motion';

/**
 * Large elderly-friendly audio replay button with pulsing voice indicator
 * and icon-only retry state when audio playback fails.
 */
export function AudioButton({
  onClick,
  isPlaying = false,
  audioFailed = false,
  ariaLabel = 'Replay Tamil voice instruction',
  size = 'md',
  className = '',
}) {
  const sizeClasses =
    size === 'lg'
      ? 'w-16 h-16 sm:w-20 sm:h-20'
      : 'w-14 h-14 sm:w-16 sm:h-16';
  const iconClasses =
    size === 'lg' ? 'w-8 h-8 sm:w-9 sm:h-9' : 'w-7 h-7 sm:w-8 sm:h-8';

  const Icon = audioFailed ? RotateCcw : Volume2;

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={audioFailed ? 'Retry audio playback' : ariaLabel}
      whileTap={{ scale: 0.92 }}
      whileHover={{ scale: 1.04 }}
      className={`relative inline-flex items-center justify-center rounded-full glass-panel ${
        audioFailed
          ? 'border-2 border-amber-400/70 text-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.3)]'
          : 'neon-emerald-border text-emerald-300 hover:text-emerald-200 hover:border-emerald-300/60'
      } focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-400/50 transition-colors cursor-pointer ${sizeClasses} ${className}`}
    >
      {isPlaying && (
        <motion.span
          className="absolute inset-0 rounded-full border-2 border-emerald-400/70"
          initial={{ scale: 1, opacity: 0.8 }}
          animate={{ scale: 1.45, opacity: 0 }}
          transition={{ duration: 1.2, repeat: Infinity, ease: 'easeOut' }}
        />
      )}
      <Icon className={iconClasses} aria-hidden="true" />
    </motion.button>
  );
}
