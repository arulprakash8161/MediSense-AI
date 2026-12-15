import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { AudioButton } from '../common/AudioButton';
import { NavigationButton } from '../common/NavigationButton';
import { PictogramCard } from '../common/PictogramCard';
import {
  TabletBlisterPictogram,
  SyrupBottleAndCupPictogram,
} from '../pictograms';

/**
 * Simulation Entry Screen (Zero-Text).
 * Displays exactly two large interactive cards (Tablet & Syrup),
 * a back button, and an audio replay button.
 */
export function SimulationMenu({
  onSelectTablet,
  onSelectSyrup,
  onBack,
  audio,
  progress,
  language = 'ta',
}) {
  useEffect(() => {
    audio.play('welcome');
    return () => {
      audio.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  useEffect(() => {
    if (audio.resumeTick > 0) {
      audio.play('welcome');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audio.resumeTick]);

  return (
    <div className="flex flex-col items-center justify-between min-h-[calc(100dvh-2rem)] w-full max-w-4xl mx-auto px-4 py-6 sm:py-8">
      {/* Top Controls */}
      <div className="flex items-center justify-between w-full">
        {onBack ? (
          <NavigationButton
            icon={ArrowLeft}
            onClick={() => {
              audio.stop();
              onBack();
            }}
            ariaLabel="Go back"
          />
        ) : (
          <div className="w-14 h-14 sm:w-16 sm:h-16" aria-hidden="true" />
        )}

        <AudioButton
          onClick={() => audio.play('welcome')}
          isPlaying={audio.isPlaying && audio.activeKey === 'welcome'}
          audioFailed={audio.audioFailed}
          ariaLabel="Replay welcome voice instruction"
          size="lg"
        />
      </div>

      {/* Two Large Interactive Selection Cards */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8 w-full my-auto py-8"
      >
        {/* Card 1: Tablet Simulation (Emerald-Green Accent) */}
        <PictogramCard
          onClick={() => {
            audio.stop();
            onSelectTablet();
          }}
          accent="emerald"
          ariaLabel="Learn tablet medication pictograms"
          className="min-h-[240px] sm:min-h-[320px] flex-col gap-4 group"
        >
          {progress?.tabletCompleted && (
            <span
              className="absolute top-4 right-4 text-emerald-400"
              aria-label="Tablet learning completed"
            >
              <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
            </span>
          )}
          <motion.div
            whileHover={{ scale: 1.04 }}
            transition={{ type: 'spring', stiffness: 220, damping: 18 }}
          >
            <TabletBlisterPictogram size={190} />
          </motion.div>
        </PictogramCard>

        {/* Card 2: Syrup / Tonic Simulation (Blue/Purple Accent) */}
        <PictogramCard
          onClick={() => {
            audio.stop();
            onSelectSyrup();
          }}
          accent="indigo"
          ariaLabel="Learn syrup medication pictograms"
          className="min-h-[240px] sm:min-h-[320px] flex-col gap-4 group"
        >
          {progress?.syrupCompleted && (
            <span
              className="absolute top-4 right-4 text-indigo-300"
              aria-label="Syrup learning completed"
            >
              <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
            </span>
          )}
          <motion.div
            whileHover={{ scale: 1.04 }}
            transition={{ type: 'spring', stiffness: 220, damping: 18 }}
          >
            <SyrupBottleAndCupPictogram size={190} />
          </motion.div>
        </PictogramCard>
      </motion.div>

      {/* Bottom Spacer for Visual Balance */}
      <div className="h-6" aria-hidden="true" />
    </div>
  );
}
