import React, { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { useAudio } from '../../hooks/useAudio';
import { useSimulation } from '../../hooks/useSimulation';
import { PictogramCard } from '../common/PictogramCard';
import { SimulationMenu } from './SimulationMenu';
import { TabletFlow } from '../../flows/TabletFlow';
import { SyrupFlow } from '../../flows/SyrupFlow';

/**
 * Ambient glowing emerald wave background decoration.
 */
function AmbientBackground() {
  return (
    <div
      className="fixed inset-0 overflow-hidden pointer-events-none z-0"
      aria-hidden="true"
    >
      <div className="absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full bg-emerald-600/12 blur-[130px]" />
      <div className="absolute -bottom-48 -right-32 w-[560px] h-[560px] rounded-full bg-teal-500/10 blur-[140px]" />
      <svg
        className="absolute bottom-0 left-0 w-full h-56 opacity-25"
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        fill="none"
      >
        <defs>
          <linearGradient id="waveGrad" x1="0" y1="0" x2="1440" y2="320" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.35" />
            <stop offset="50%" stopColor="#059669" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#34D399" stopOpacity="0.3" />
          </linearGradient>
        </defs>
        <path
          d="M0,192 C320,280 540,110 880,192 C1120,250 1280,150 1440,176 L1440,320 L0,320 Z"
          fill="url(#waveGrad)"
        />
        <path
          d="M0,224 C360,140 720,290 1080,208 C1260,168 1380,210 1440,224"
          stroke="#34D399"
          strokeWidth="2"
          strokeOpacity="0.35"
        />
      </svg>
    </div>
  );
}

/**
 * Standalone beginning language selector (shown only when no `language` prop
 * is passed from the host user profile).
 */
function LanguageStartScreen({ onSelectLanguage }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100dvh-2rem)] w-full max-w-3xl mx-auto px-4 py-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8 w-full">
        <PictogramCard
          onClick={() => onSelectLanguage('ta')}
          accent="emerald"
          ariaLabel="Start simulation in Tamil"
          className="min-h-[220px] sm:min-h-[260px] flex-col gap-5"
        >
          <div className="w-20 h-20 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
            <Volume2 className="w-10 h-10" aria-hidden="true" />
          </div>
          <span className="text-3xl sm:text-4xl font-semibold tracking-wide text-emerald-100">
            தமிழ்
          </span>
        </PictogramCard>

        <PictogramCard
          onClick={() => onSelectLanguage('en')}
          accent="indigo"
          ariaLabel="Start simulation in English"
          className="min-h-[220px] sm:min-h-[260px] flex-col gap-5"
        >
          <div className="w-20 h-20 rounded-full bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center text-indigo-300">
            <Volume2 className="w-10 h-10" aria-hidden="true" />
          </div>
          <span className="text-3xl sm:text-4xl font-semibold tracking-wide text-indigo-100">
            English
          </span>
        </PictogramCard>
      </div>
    </div>
  );
}

/**
 * Independent, reusable MediSense AI Medication Learning Simulation module.
 * - Pass `language="ta"` or `language="en"` from the user profile in the main app
 *   to skip the standalone language selector and run the full flow in that language.
 * - Optional callbacks: onBack, onHome, onComplete.
 */
export function Simulation({ onBack, onHome, onComplete, language: profileLanguage }) {
  const [activeFlow, setActiveFlow] = useState('menu'); // 'menu' | 'tablet' | 'syrup'
  const [standaloneLanguage, setStandaloneLanguage] = useState(null);
  const [completedFlowType, setCompletedFlowType] = useState(null);

  const effectiveLanguage = profileLanguage || standaloneLanguage || 'ta';
  const needsLanguagePrompt = !profileLanguage && !standaloneLanguage;

  const audio = useAudio(effectiveLanguage);
  const { progress, markFlowCompleted } = useSimulation();

  const handleHome = () => {
    audio.stop();
    if (completedFlowType && onComplete) {
      onComplete(completedFlowType);
      return;
    }
    if (onHome) {
      onHome();
    } else {
      setActiveFlow('menu');
    }
  };

  const handleFlowComplete = (flowType) => {
    markFlowCompleted(flowType);
    setCompletedFlowType(flowType);
  };

  return (
    <main className="relative min-h-dvh w-full bg-[#030907] text-white overflow-x-hidden flex flex-col">
      <AmbientBackground />
      <div className="relative z-10 flex-1 flex flex-col">
        {needsLanguagePrompt ? (
          <LanguageStartScreen onSelectLanguage={setStandaloneLanguage} />
        ) : (
          <>
            {activeFlow === 'menu' && (
              <SimulationMenu
                audio={audio}
                progress={progress}
                language={effectiveLanguage}
                onBack={
                  onBack ||
                  (!profileLanguage
                    ? () => {
                        audio.stop();
                        setStandaloneLanguage(null);
                      }
                    : undefined)
                }
                onSelectTablet={() => setActiveFlow('tablet')}
                onSelectSyrup={() => setActiveFlow('syrup')}
              />
            )}

            {activeFlow === 'tablet' && (
              <TabletFlow
                audio={audio}
                onBackToMenu={() => setActiveFlow('menu')}
                onHome={handleHome}
                onFlowComplete={handleFlowComplete}
              />
            )}

            {activeFlow === 'syrup' && (
              <SyrupFlow
                audio={audio}
                onBackToMenu={() => setActiveFlow('menu')}
                onHome={handleHome}
                onFlowComplete={handleFlowComplete}
              />
            )}
          </>
        )}
      </div>
    </main>
  );
}
