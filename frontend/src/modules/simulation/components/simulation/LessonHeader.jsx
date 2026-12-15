import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { AudioButton } from '../common/AudioButton';
import { NavigationButton } from '../common/NavigationButton';

/**
 * Shared top bar for every lesson screen:
 * - Back arrow (top left)
 * - Small progress indicator using dots without numbers (center)
 * - Audio replay icon (top right)
 */
export function LessonHeader({
  totalLessons = 8,
  currentIndex = 0,
  accent = 'emerald',
  onBack,
  onReplay,
  isPlaying = false,
  audioFailed = false,
}) {
  const activeDotClass =
    accent === 'indigo'
      ? 'w-6 bg-indigo-400 shadow-[0_0_10px_rgba(129,140,248,0.8)]'
      : 'w-6 bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]';

  const completedDotClass =
    accent === 'indigo' ? 'w-2 bg-indigo-400/70' : 'w-2 bg-emerald-400/70';

  const pendingDotClass =
    accent === 'indigo' ? 'w-2 bg-indigo-950/90' : 'w-2 bg-emerald-950/90';

  return (
    <header className="flex items-center justify-between w-full gap-2 pb-2">
      <NavigationButton
        icon={ArrowLeft}
        onClick={onBack}
        ariaLabel="Back"
      />

      <div
        className="flex items-center justify-center gap-1.5 sm:gap-2 px-2"
        aria-hidden="true"
      >
        {Array.from({ length: totalLessons }).map((_, idx) => (
          <span
            key={idx}
            className={`h-2 rounded-full transition-all duration-200 ${
              idx === currentIndex
                ? activeDotClass
                : idx < currentIndex
                  ? completedDotClass
                  : pendingDotClass
            }`}
          />
        ))}
      </div>

      <AudioButton
        onClick={onReplay}
        isPlaying={isPlaying}
        audioFailed={audioFailed}
        ariaLabel="Replay teaching and question audio"
      />
    </header>
  );
}
