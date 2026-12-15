import React, { useState } from 'react';
import { TABLET_LESSONS } from '../data/lessons';
import { LessonHeader } from '../components/simulation/LessonHeader';
import { MultipleChoiceLesson } from '../components/simulation/MultipleChoiceLesson';
import { TabletTrayActivity } from '../components/simulation/TabletTrayActivity';
import { CompletionScreen } from '../components/simulation/CompletionScreen';

/**
 * Unified 8-Lesson Tablet Learning Flow:
 * - Lessons 1-3: Morning, Afternoon, Night (shared)
 * - Lessons 4-5: After food, Before food
 * - Lessons 6-8: Interactive 1, 2, 3 tablet tray selection
 */
export function TabletFlow({ audio, onBackToMenu, onHome, onFlowComplete }) {
  const [lessonIndex, setLessonIndex] = useState(0);
  const [replayTrigger, setReplayTrigger] = useState(0);

  const isCompleted = lessonIndex >= TABLET_LESSONS.length;
  const currentLesson = TABLET_LESSONS[lessonIndex];

  const handleBack = () => {
    audio.stop();
    if (lessonIndex > 0) {
      setLessonIndex((idx) => idx - 1);
    } else {
      onBackToMenu();
    }
  };

  const handleNext = () => {
    if (lessonIndex < TABLET_LESSONS.length - 1) {
      setLessonIndex((idx) => idx + 1);
    } else {
      setLessonIndex(TABLET_LESSONS.length);
      if (onFlowComplete) {
        onFlowComplete('tablet');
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
        totalLessons={TABLET_LESSONS.length}
        currentIndex={lessonIndex}
        accent="emerald"
        onBack={handleBack}
        onReplay={() => setReplayTrigger((n) => n + 1)}
        isPlaying={audio.isPlaying}
        audioFailed={audio.audioFailed}
      />

      {currentLesson.kind === 'multiple-choice' && (
        <MultipleChoiceLesson
          key={currentLesson.id}
          lesson={currentLesson}
          accent="emerald"
          audio={audio}
          replayTrigger={replayTrigger}
          onNext={handleNext}
        />
      )}

      {currentLesson.kind === 'tablet-tray' && (
        <TabletTrayActivity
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
