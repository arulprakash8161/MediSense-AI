import React, { useEffect, useRef, useState } from 'react';
import { Check, Minus, RotateCcw } from 'lucide-react';
import { playSuccessChime } from '../../hooks/useAudio';
import { SyrupPictogram, TonicBottlePictogram } from '../pictograms';
import { NavigationButton } from '../common/NavigationButton';
import { PictogramCard } from '../common/PictogramCard';
import { AnswerFeedback } from './AnswerFeedback';

/**
 * Interactive Liquid Quantity Activity (Lessons 6-8 for Tonic).
 * - Target measuring cup with specified liquid level at top
 * - Clickable tonic bottle to increase liquid level by one calibrated increment (5 mL)
 * - Reduce (-) and Reset icons to adjust quantity
 * - Green confirmation tick button to validate and auto-advance
 */
export function SyrupCupActivity({
  lesson,
  audio,
  replayTrigger,
  onNext,
}) {
  const [currentMl, setCurrentMl] = useState(0);
  const [activityReady, setActivityReady] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [cupFeedback, setCupFeedback] = useState(null); // null | 'correct' | 'incorrect'
  const mountedRef = useRef(true);
  const advancingRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      audio.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    advancingRef.current = false;
    setCurrentMl(0);
    setActivityReady(false);
    setIsValidating(false);
    setCupFeedback(null);

    (async () => {
      const ok = await audio.playSequence([
        lesson.introAudioKey,
        lesson.teachAudioKey,
        lesson.questionAudioKey,
      ]);
      if (!cancelled && mountedRef.current && ok) {
        setActivityReady(true);
      }
    })();

    return () => {
      cancelled = true;
      audio.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id]);

  useEffect(() => {
    if (!replayTrigger || advancingRef.current) return;
    let cancelled = false;

    (async () => {
      const ok = await audio.playSequence([
        lesson.teachAudioKey,
        lesson.questionAudioKey,
      ]);
      if (!cancelled && mountedRef.current && ok) {
        setActivityReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replayTrigger]);

  const handleAddIncrement = () => {
    if (!activityReady || isValidating || advancingRef.current) return;
    setCupFeedback(null);
    setCurrentMl((prev) => Math.min(lesson.maxMl, prev + lesson.stepMl));
  };

  const handleReduceIncrement = () => {
    if (!activityReady || isValidating || advancingRef.current) return;
    setCupFeedback(null);
    setCurrentMl((prev) => Math.max(0, prev - lesson.stepMl));
  };

  const handleReset = () => {
    if (isValidating || advancingRef.current) return;
    setCupFeedback(null);
    setCurrentMl(0);
  };

  // Resume/replay safely after a medication reminder interrupts audio
  useEffect(() => {
    if (!audio.resumeTick) return;
    let cancelled = false;

    (async () => {
      if (advancingRef.current) {
        const ok = await audio.play('correct');
        if (!cancelled && mountedRef.current && ok) {
          onNext();
        }
        return;
      }
      const ok = await audio.playSequence([
        lesson.teachAudioKey,
        lesson.questionAudioKey,
      ]);
      if (!cancelled && mountedRef.current && ok) {
        setCupFeedback(null);
        setIsValidating(false);
        setActivityReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audio.resumeTick]);

  const handleConfirm = async () => {
    if (!activityReady || isValidating || advancingRef.current) return;
    setIsValidating(true);

    if (currentMl === lesson.targetMl) {
      advancingRef.current = true;
      setCupFeedback('correct');
      playSuccessChime();
      const ok = await audio.play('correct');
      if (!mountedRef.current || !ok) return;
      onNext();
    } else {
      setCupFeedback('incorrect');
      const ok = await audio.playSequence([
        'retry',
        lesson.teachAudioKey,
        lesson.questionAudioKey,
      ]);
      if (!mountedRef.current || !ok) return;
      setCupFeedback(null);
      setIsValidating(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-between flex-1 w-full py-2 gap-4">
      {/* Target Measuring Cup at Top */}
      <PictogramCard
        accent="indigo"
        ariaLabel={lesson.ariaLabel}
        className="w-full max-w-md py-3 min-h-[135px] sm:min-h-[150px]"
      >
        <SyrupPictogram
          levelMl={lesson.targetMl}
          maxMl={lesson.maxMl}
          size={125}
          idSuffix="target"
        />
      </PictogramCard>

      {/* Interactive Tonic Bottle (Left) & Calibrated Measuring Cup (Right) */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 w-full max-w-3xl transition-opacity duration-200 ${
          activityReady ? 'opacity-100' : 'opacity-70'
        }`}
      >
        {/* Left: Tonic Bottle Button */}
        <PictogramCard
          onClick={handleAddIncrement}
          disabled={!activityReady || isValidating || currentMl >= lesson.maxMl}
          accent="indigo"
          ariaLabel="Tap tonic bottle to add one calibrated measure"
          className="min-h-[200px] sm:min-h-[235px] p-5"
        >
          <TonicBottlePictogram size={145} />
        </PictogramCard>

        {/* Right: Interactive Graduated Measuring Cup */}
        <PictogramCard
          accent="indigo"
          state={cupFeedback || 'default'}
          ariaLabel="Interactive calibrated measuring cup"
          className="min-h-[200px] sm:min-h-[235px] p-5"
        >
          <SyrupPictogram
            levelMl={currentMl}
            maxMl={lesson.maxMl}
            size={165}
            idSuffix="interactive"
          />
          {cupFeedback && <AnswerFeedback status={cupFeedback} />}
        </PictogramCard>
      </div>

      {/* Bottom Controls: Reduce, Reset, Green Confirmation Tick */}
      <div className="flex items-center justify-center gap-5 sm:gap-8 pt-1">
        <NavigationButton
          icon={Minus}
          onClick={handleReduceIncrement}
          disabled={!activityReady || isValidating || currentMl <= 0}
          ariaLabel="Reduce liquid level"
        />
        <NavigationButton
          icon={RotateCcw}
          onClick={handleReset}
          disabled={isValidating || currentMl <= 0}
          ariaLabel="Reset measuring cup"
        />
        <NavigationButton
          icon={Check}
          onClick={handleConfirm}
          disabled={!activityReady || isValidating}
          ariaLabel="Confirm liquid quantity"
          variant="primary"
          className="bg-emerald-500/35 border-emerald-400 text-white"
        />
      </div>
    </div>
  );
}
