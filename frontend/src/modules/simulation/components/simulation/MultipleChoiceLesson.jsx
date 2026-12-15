import React, { useEffect, useMemo, useRef, useState } from 'react';
import { playSuccessChime } from '../../hooks/useAudio';
import {
  FoodPictogram,
  SyrupPictogram,
  TabletPictogram,
  TimingPictogram,
} from '../pictograms';
import { PictogramCard } from '../common/PictogramCard';
import { AnswerFeedback } from './AnswerFeedback';

function shuffleOptions(options) {
  const arr = [...options];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function RenderVisual({ visual, size }) {
  if (!visual) return null;
  switch (visual.kind) {
    case 'timing':
      return <TimingPictogram type={visual.value} size={size} />;
    case 'tabletCount':
      return <TabletPictogram count={visual.value} size={size} />;
    case 'syrupLevel':
      return <SyrupPictogram levelMl={visual.value} maxMl={15} size={size} />;
    case 'foodSequence':
      return (
        <FoodPictogram
          sequence={visual.value}
          medicineType={visual.medicineType || 'tablet'}
          size={size}
        />
      );
    default:
      return null;
  }
}

/**
 * Unified Teach -> Question -> Practice -> Validate -> Auto-Next screen
 * for Lessons 1-5 (Timing & Food Instructions).
 */
export function MultipleChoiceLesson({
  lesson,
  accent = 'emerald',
  audio,
  replayTrigger,
  onNext,
}) {
  const [optionsReady, setOptionsReady] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [feedback, setFeedback] = useState(null); // { optionId, status }
  const mountedRef = useRef(true);
  const advancingRef = useRef(false);

  // Shuffle answer positions between lessons while keeping layout stable during each attempt
  const shuffledOptions = useMemo(
    () => shuffleOptions(lesson.options),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lesson.id]
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      audio.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Automatically play teaching audio -> question audio when lesson opens
  useEffect(() => {
    let cancelled = false;
    advancingRef.current = false;
    setOptionsReady(false);
    setIsValidating(false);
    setFeedback(null);

    (async () => {
      const ok = await audio.playSequence([
        lesson.teachAudioKey,
        lesson.questionAudioKey,
      ]);
      if (!cancelled && mountedRef.current && ok) {
        setOptionsReady(true);
      }
    })();

    return () => {
      cancelled = true;
      audio.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id]);

  // Replay both teaching explanation and question when top-right replay is pressed
  useEffect(() => {
    if (!replayTrigger || advancingRef.current) return;
    let cancelled = false;

    (async () => {
      const ok = await audio.playSequence([
        lesson.teachAudioKey,
        lesson.questionAudioKey,
      ]);
      if (!cancelled && mountedRef.current && ok) {
        setOptionsReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replayTrigger]);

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
        setFeedback(null);
        setIsValidating(false);
        setOptionsReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audio.resumeTick]);

  const handleSelectOption = async (option) => {
    if (!optionsReady || isValidating || advancingRef.current) return;
    setIsValidating(true);

    if (option.id === lesson.correctOptionId) {
      advancingRef.current = true;
      setFeedback({ optionId: option.id, status: 'correct' });
      playSuccessChime();
      const ok = await audio.play('correct');
      if (!mountedRef.current || !ok) return;
      onNext();
    } else {
      setFeedback({ optionId: option.id, status: 'incorrect' });
      const ok = await audio.playSequence([
        'retry',
        lesson.teachAudioKey,
        lesson.questionAudioKey,
      ]);
      if (!mountedRef.current || !ok) return;
      setFeedback(null);
      setIsValidating(false);
    }
  };

  const gridCols =
    shuffledOptions.length === 2
      ? 'grid-cols-1 sm:grid-cols-2 max-w-2xl'
      : 'grid-cols-1 sm:grid-cols-3 max-w-3xl';

  return (
    <div className="flex flex-col items-center justify-center flex-1 w-full py-2 gap-6">
      {/* Central Teaching Pictogram */}
      <div className="w-full max-w-md mx-auto">
        <PictogramCard
          accent={accent}
          ariaLabel={lesson.promptVisual?.ariaLabel}
          className="min-h-[190px] sm:min-h-[220px] py-4"
        >
          <RenderVisual
            visual={lesson.promptVisual}
            size={lesson.promptVisual?.kind === 'foodSequence' ? 98 : 165}
          />
        </PictogramCard>
      </div>

      {/* Interactive Visual Answer Options */}
      <div
        className={`grid ${gridCols} gap-4 sm:gap-5 w-full mx-auto transition-opacity duration-200 ${
          optionsReady ? 'opacity-100' : 'opacity-65'
        }`}
      >
        {shuffledOptions.map((option) => {
          const cardState =
            feedback?.optionId === option.id ? feedback.status : 'default';

          return (
            <PictogramCard
              key={option.id}
              onClick={() => handleSelectOption(option)}
              disabled={!optionsReady || isValidating}
              accent={accent}
              state={cardState}
              ariaLabel={option.ariaLabel}
              className="min-h-[150px] sm:min-h-[185px] p-4 sm:p-5"
            >
              <RenderVisual
                visual={option}
                size={option.kind === 'foodSequence' ? 68 : 112}
              />
              {feedback?.optionId === option.id && (
                <AnswerFeedback status={feedback.status} />
              )}
            </PictogramCard>
          );
        })}
      </div>
    </div>
  );
}
