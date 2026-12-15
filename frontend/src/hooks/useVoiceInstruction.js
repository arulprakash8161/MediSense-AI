import { useEffect } from 'react';
import { audioManager } from '../services/audioManager.js';

/**
 * Automatically speaks a screen's voice instruction when mounted (if channel permits)
 * and stops non-reminder audio cleanly on unmount.
 * Uses a brief StrictMode-safe micro-delay so rapid unmount/remount never triggers overlapping audio.
 */
export function useVoiceInstruction({ channel = 'ui', language = 'en', text, enabled = true }) {
  useEffect(() => {
    if (!enabled || !text) return undefined;
    const timerId = setTimeout(() => {
      audioManager.playVoice({ channel, language, text });
    }, 60);
    return () => {
      clearTimeout(timerId);
      audioManager.stopNonReminderAudio();
    };
  }, [channel, language, text, enabled]);
}
