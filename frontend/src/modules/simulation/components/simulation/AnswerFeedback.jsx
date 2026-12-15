import React from 'react';
import { motion } from 'framer-motion';
import { Check, RotateCcw } from 'lucide-react';

/**
 * Visual-only answer feedback badge overlay.
 * - correct: large animated green checkmark
 * - incorrect: gentle red retry icon
 */
export function AnswerFeedback({ status }) {
  if (!status) return null;

  if (status === 'correct') {
    return (
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.8, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 18 }}
        className="absolute inset-0 flex items-center justify-center rounded-3xl bg-emerald-950/55 backdrop-blur-[2px] z-10 pointer-events-none"
        aria-hidden="true"
      >
        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-emerald-500 flex items-center justify-center shadow-[0_0_40px_rgba(16,185,129,0.75)]">
          <Check className="w-12 h-12 sm:w-14 sm:h-14 text-white stroke-[3.5]" />
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.8, opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="absolute inset-0 flex items-center justify-center rounded-3xl bg-rose-950/45 backdrop-blur-[2px] z-10 pointer-events-none"
      aria-hidden="true"
    >
      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-rose-500/90 flex items-center justify-center shadow-[0_0_30px_rgba(244,63,94,0.6)]">
        <RotateCcw className="w-9 h-9 sm:w-11 sm:h-11 text-white stroke-[2.75]" />
      </div>
    </motion.div>
  );
}
