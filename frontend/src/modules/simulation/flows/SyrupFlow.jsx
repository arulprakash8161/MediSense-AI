import React, { useState } from 'react';
import { SYRUP_LESSONS } from '../data/lessons';
import { LessonHeader } from '../components/simulation/LessonHeader';
import { MultipleChoiceLesson } from '../components/simulation/MultipleChoiceLesson';
import { SyrupCupActivity } from '../components/simulation/SyrupCupActivity';
import { CompletionScreen } from '../components/simulation/CompletionScreen';

/**
 * Unified 8-Lesson Tonic / Syrup Learning Flow:
 * - Lessons 1-3: Morning, Afternoon, Night (shared)
 * - Lessons 4-5: After food, Before food
 * - Lessons 6-8: Interactive 5 mL, 10 mL, 15 mL calibrated measuring cup
 */
export function SyrupFlow({ audio, onBackToMenu, onHome, onFlowComplete }) {
  const [lessonIndex, setLessonIndex] = useState(0);
  const [replayTrigger, setReplayTrigger] = useState(0);

  const isCompleted = lessonIndex >= SYRUP_LESSONS.length;
  const currentLesson = SYRUP_LESSONS[lessonIndex];

  const handleBack = () => {
    audio.stop();
    if (lessonIndex > 0) {
      setLessonIndex((idx) => idx - 1);
    } else {
      onBackToMenu();
    }
  };

  const handleNext = () => {
    if (lessonIndex < SYRUP_LESSONS.length - 1) {
      setLessonIndex((idx) => idx + 1);
    } else {
      setLessonIndex(SYRUP_LESSONS.length);
      if (onFlowComplete) {
        onFlowComplete('syrup');
      }
    }
  };

  if (isCompleted) {
    return (
      <div className="flex flex-col min-h-[calc(100dvh-1rem)] w-full max-w-4xl mx-auto px-4 py-5">
        <CompletionScreen
          audio={audio}
          onReplaySimulation={() => setLessonIndex(0)}
          onHome={onHome}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-[calc(100dvh-1rem)] w-full max-w-4xl mx-auto px-4 py-5">
      <LessonHeader
        totalLessons={SYRUP_LESSONS.length}
        currentIndex={lessonIndex}
        accent="indigo"
        onBack={handleBack}
        onReplay={() => setReplayTrigger((n) => n + 1)}
        isPlaying={audio.isPlaying}
        audioFailed={audio.audioFailed}
      />

      {currentLesson.kind === 'multiple-choice' && (
        <MultipleChoiceLesson
          key={currentLesson.id}
          lesson={currentLesson}
          accent="indigo"
          audio={audio}
          replayTrigger={replayTrigger}
          onNext={handleNext}
        />
      )}

      {currentLesson.kind === 'syrup-cup' && (
        <SyrupCupActivity
          key={currentLesson.id}
          lesson={currentLesson}
          audio={audio}
          replayTrigger={replayTrigger}
          onNext={handleNext}
        />
      )}
    </div>
  );
}
