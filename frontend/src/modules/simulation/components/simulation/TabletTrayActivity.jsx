import React, { useEffect, useRef, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { playSuccessChime } from '../../hooks/useAudio';
import { SingleTabletSvg, TabletPictogram } from '../pictograms';
import { NavigationButton } from '../common/NavigationButton';
import { PictogramCard } from '../common/PictogramCard';
import { AnswerFeedback } from './AnswerFeedback';

const BLISTER_SLOTS = [0, 1, 2, 3, 4, 5];

/**
 * Interactive Tablet Selection Activity (Lessons 6-8).
 * - Target tablet quantity at top
 * - Realistic tablet blister pack on left
 * - Empty white medicine tray on right
 * - Reset icon & green confirmation tick button
 * - Validates on confirmation tick and auto-advances after feedback finishes
 */
export function TabletTrayActivity({
  lesson,
  audio,
  replayTrigger,
  onNext,
}) {
  const [traySlotIds, setTraySlotIds] = useState([]);
  const [activityReady, setActivityReady] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [trayFeedback, setTrayFeedback] = useState(null); // null | 'correct' | 'incorrect'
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
    setTraySlotIds([]);
    setActivityReady(false);
    setIsValidating(false);
    setTrayFeedback(null);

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

  const handleTakeFromBlister = (slotId) => {
    if (!activityReady || isValidating || advancingRef.current) return;
    if (traySlotIds.includes(slotId)) return;
    setTrayFeedback(null);
    setTraySlotIds((prev) => [...prev, slotId]);
  };

  const handleReturnFromTray = (slotId) => {
    if (!activityReady || isValidating || advancingRef.current) return;
    setTrayFeedback(null);
    setTraySlotIds((prev) => prev.filter((id) => id !== slotId));
  };

  const handleReset = () => {
    if (isValidating || advancingRef.current) return;
    setTrayFeedback(null);
    setTraySlotIds([]);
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
        setTrayFeedback(null);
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

    if (traySlotIds.length === lesson.targetCount) {
      advancingRef.current = true;
      setTrayFeedback('correct');
      playSuccessChime();
      const ok = await audio.play('correct');
      if (!mountedRef.current || !ok) return;
      onNext();
    } else {
      setTrayFeedback('incorrect');
      const ok = await audio.playSequence([
        'retry',
        lesson.teachAudioKey,
        lesson.questionAudioKey,
      ]);
      if (!mountedRef.current || !ok) return;
      setTrayFeedback(null);
      setIsValidating(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-between flex-1 w-full py-2 gap-4">
      {/* Target Tablet Quantity at Top */}
      <PictogramCard
        accent="emerald"
        ariaLabel={lesson.ariaLabel}
        className="w-full max-w-md py-4 min-h-[120px] sm:min-h-[140px]"
      >
        <TabletPictogram count={lesson.targetCount} size={130} />
      </PictogramCard>

      {/* Blister Pack (Left) & White Medicine Tray (Right) */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 w-full max-w-3xl transition-opacity duration-200 ${
          activityReady ? 'opacity-100' : 'opacity-70'
        }`}
      >
        {/* Left: Realistic Tablet Blister Pack */}
        <PictogramCard
          accent="emerald"
          ariaLabel="Tablet blister pack"
          className="min-h-[210px] sm:min-h-[240px] flex-col p-5"
        >
          <div className="grid grid-cols-3 gap-3 sm:gap-4 p-4 rounded-2xl bg-slate-900/90 border-2 border-emerald-400/35 shadow-inner">
            {BLISTER_SLOTS.map((slotId) => {
              const isEmpty = traySlotIds.includes(slotId);
              return (
                <button
                  key={slotId}
                  type="button"
                  onClick={() => handleTakeFromBlister(slotId)}
                  disabled={!activityReady || isEmpty || isValidating}
                  aria-label={
                    isEmpty
                      ? 'Empty blister slot'
                      : 'Tap to place tablet on medicine tray'
                  }
                  className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-400/60 ${
                    isEmpty
                      ? 'bg-emerald-950/40 border-2 border-dashed border-emerald-700/50 cursor-default'
                      : 'bg-emerald-950/70 border border-emerald-400/40 hover:bg-emerald-900/70 cursor-pointer'
                  }`}
                >
                  {!isEmpty && (
                    <SingleTabletSvg size={54} idPrefix={`blister-${slotId}`} />
                  )}
                </button>
              );
            })}
          </div>
        </PictogramCard>

        {/* Right: Empty White Medicine Tray */}
        <PictogramCard
          accent="emerald"
          state={trayFeedback || 'default'}
          ariaLabel="Medicine tray"
          className="min-h-[210px] sm:min-h-[240px] p-5"
        >
          <div className="w-full h-full min-h-[150px] rounded-2xl bg-slate-100 border-4 border-slate-300 shadow-[inset_0_4px_14px_rgba(15,23,42,0.2)] flex flex-wrap items-center justify-center gap-3 p-4">
            {traySlotIds.map((slotId) => (
              <button
                key={slotId}
                type="button"
                onClick={() => handleReturnFromTray(slotId)}
                disabled={!activityReady || isValidating}
                aria-label="Tap to return tablet to blister pack"
                className="rounded-full p-1 hover:bg-slate-200/80 transition-colors cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500"
              >
                <SingleTabletSvg size={58} idPrefix={`tray-${slotId}`} />
              </button>
            ))}
          </div>
          {trayFeedback && <AnswerFeedback status={trayFeedback} />}
        </PictogramCard>
      </div>

      {/* Bottom Controls: Reset & Green Confirmation Tick */}
      <div className="flex items-center justify-center gap-6 sm:gap-10 pt-1">
        <NavigationButton
          icon={RotateCcw}
          onClick={handleReset}
          disabled={isValidating || traySlotIds.length === 0}
          ariaLabel="Reset medicine tray"
        />
        <NavigationButton
          icon={Check}
          onClick={handleConfirm}
          disabled={!activityReady || isValidating}
          ariaLabel="Confirm tablet quantity"
          variant="primary"
          className="bg-emerald-500/35 border-emerald-400 text-white"
        />
      </div>
    </div>
  );
}
