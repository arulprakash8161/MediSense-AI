import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'medisense_simulation_progress_v1';

const DEFAULT_PROGRESS = {
  tabletCompleted: false,
  syrupCompleted: false,
  lastFlow: null,
};

/**
 * Manages simulation navigation state and optional localStorage learning progress.
 * Works completely offline without any backend or database.
 */
export function useSimulation() {
  const [progress, setProgress] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? { ...DEFAULT_PROGRESS, ...JSON.parse(saved) } : DEFAULT_PROGRESS;
    } catch {
      return DEFAULT_PROGRESS;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }, [progress]);

  const markFlowCompleted = useCallback((flowType) => {
    setProgress((prev) => ({
      ...prev,
      lastFlow: flowType,
      tabletCompleted: flowType === 'tablet' ? true : prev.tabletCompleted,
      syrupCompleted: flowType === 'syrup' ? true : prev.syrupCompleted,
    }));
  }, []);

  return {
    progress,
    markFlowCompleted,
  };
}
