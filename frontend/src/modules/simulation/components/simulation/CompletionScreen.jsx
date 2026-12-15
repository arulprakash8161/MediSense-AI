import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Check, Home, RotateCcw } from 'lucide-react';
import { AudioButton } from '../common/AudioButton';
import { NavigationButton } from '../common/NavigationButton';
import { PictogramCard } from '../common/PictogramCard';

/**
 * Completion Screen (Zero-Text).
 * Displays a large green checkmark and celebratory illustration,
 * plays the completion Tamil message, and automatically redirects to
 * the main MediSense AI home screen once the audio finishes.
 */
export function CompletionScreen({ audio, onReplaySimulation, onHome }) {
  const redirectedRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    redirectedRef.current = false;
    let cancelled = false;

    (async () => {
      const ok = await audio.play('completed');
      if (!cancelled && mountedRef.current && ok && !redirectedRef.current) {
        redirectedRef.current = true;
        onHome();
      }
    })();

    return () => {
      cancelled = true;
      mountedRef.current = false;
      audio.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!audio.resumeTick || redirectedRef.current) return;
    let cancelled = false;

    (async () => {
      const ok = await audio.play('completed');
      if (!cancelled && mountedRef.current && ok && !redirectedRef.current) {
        redirectedRef.current = true;
        onHome();
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audio.resumeTick]);

  const particles = [
    { x: -110, y: -90, delay: 0.1, color: 'bg-emerald-400' },
    { x: 115, y: -80, delay: 0.25, color: 'bg-teal-300' },
    { x: -130, y: 20, delay: 0.4, color: 'bg-amber-300' },
    { x: 125, y: 35, delay: 0.3, color: 'bg-emerald-300' },
    { x: -75, y: 105, delay: 0.5, color: 'bg-teal-400' },
    { x: 80, y: 100, delay: 0.2, color: 'bg-amber-200' },
  ];

  return (
    <div className="flex flex-col items-center justify-between w-full max-w-xl mx-auto flex-1 py-8">
      <div className="relative flex items-center justify-center my-auto w-full">
        {/* Subtle Celebration Particles */}
        {particles.map((p, idx) => (
          <motion.span
            key={idx}
            initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
            animate={{
              x: p.x,
              y: p.y,
              scale: [0, 1.2, 0.8],
              opacity: [0, 0.9, 0],
            }}
            transition={{
              duration: 2.2,
              delay: p.delay,
              repeat: Infinity,
              repeatDelay: 1.4,
              ease: 'easeOut',
            }}
            className={`absolute w-3.5 h-3.5 rounded-full ${p.color} pointer-events-none`}
            aria-hidden="true"
          />
        ))}

        <PictogramCard
          ariaLabel="Simulation completed"
          className="w-full max-w-sm min-h-[280px] sm:min-h-[320px]"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 240, damping: 16 }}
            className="relative flex items-center justify-center"
          >
            <div className="absolute w-40 h-40 rounded-full bg-emerald-500/20" />
            <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center shadow-[0_0_50px_rgba(16,185,129,0.65)]">
              <Check
                className="w-16 h-16 sm:w-20 sm:h-20 text-white stroke-[3.5]"
                aria-hidden="true"
              />
            </div>
          </motion.div>
        </PictogramCard>
      </div>

      {/* Controls: Replay Simulation, Audio Replay/Retry, Home */}
      <div className="flex items-center justify-center gap-6 sm:gap-10 pt-6">
        <NavigationButton
          icon={RotateCcw}
          onClick={() => {
            redirectedRef.current = true;
            audio.stop();
            onReplaySimulation();
          }}
          ariaLabel="Replay simulation"
        />
        <AudioButton
          onClick={async () => {
            const ok = await audio.play('completed');
            if (mountedRef.current && ok && !redirectedRef.current) {
              redirectedRef.current = true;
              onHome();
            }
          }}
          isPlaying={audio.isPlaying && audio.activeKey === 'completed'}
          audioFailed={audio.audioFailed}
          ariaLabel="Replay completion voice message"
          size="lg"
        />
        <NavigationButton
          icon={Home}
          onClick={() => {
            if (redirectedRef.current) return;
            redirectedRef.current = true;
            audio.stop();
            onHome();
          }}
          ariaLabel="Return to home"
          variant="primary"
        />
      </div>
    </div>
  );
}
