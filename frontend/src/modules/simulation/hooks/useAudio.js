import { useCallback, useEffect, useRef, useState } from 'react';
import { AUDIO_MANIFEST } from '../data/audioManifest';
import { audioManager } from '../../../services/audioManager.js';

/**
 * Plays a gentle, pleasant Web Audio API chime for correct answers.
 */
export function playSuccessChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.08 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.38);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignore Web Audio errors in restricted environments
  }
}

/**
 * Reusable bilingual (Tamil + English) audio controller hook.
 * - Plays pre-generated MP3s from AUDIO_MANIFEST[language]
 * - Falls back to browser speech synthesis (ta-IN / en-IN, slow & clear)
 * - Prevents overlapping audio, duplicate playback, and React Strict Mode double-starts
 * - Supports sequential playback awaited via audio completion events
 */
export function useAudio(language = 'ta') {
  const audioRef = useRef(null);
  const playTokenRef = useRef(0);
  const seqTokenRef = useRef(0);
  const lastKeysRef = useRef([]);
  const pendingKeysRef = useRef(null);
  const languageRef = useRef(language);
  const resolveActiveRef = useRef(null);
  const interruptedByReminderRef = useRef(false);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [activeKey, setActiveKey] = useState(null);
  const [audioFailed, setAudioFailed] = useState(false);
  const [resumeTick, setResumeTick] = useState(0);

  const haltPlayback = useCallback((isExternalInterrupt = false) => {
    playTokenRef.current += 1;
    seqTokenRef.current += 1;

    if (isExternalInterrupt && audioManager.reminderActive) {
      interruptedByReminderRef.current = true;
    } else if (!isExternalInterrupt) {
      interruptedByReminderRef.current = false;
    }

    if (resolveActiveRef.current) {
      const resolveFn = resolveActiveRef.current;
      resolveActiveRef.current = null;
      resolveFn(false);
    }

    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }
      } catch {
        // Ignore speechSynthesis cancel errors
      }
    }

    setIsPlaying(false);
    setActiveKey(null);
  }, []);

  const stop = useCallback(() => {
    haltPlayback(false);
    audioManager.releaseChannel('simulation');
  }, [haltPlayback]);

  useEffect(() => {
    return audioManager.subscribeReminderCleared(() => {
      if (interruptedByReminderRef.current) {
        interruptedByReminderRef.current = false;
        setResumeTick((t) => t + 1);
      }
    });
  }, []);

  const speakFallback = useCallback((text, lang, token) => {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setAudioFailed(true);
        if (playTokenRef.current === token) {
          setIsPlaying(false);
          setActiveKey(null);
        }
        resolve(false);
        return;
      }

      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }

        const utterance = new SpeechSynthesisUtterance(text);
        const langPrefix = lang === 'en' ? 'en' : 'ta';
        utterance.lang = lang === 'en' ? 'en-IN' : 'ta-IN';
        utterance.rate = 0.85;
        utterance.pitch = 1.05;

        const voices = window.speechSynthesis.getVoices();
        const femaleVoice = voices.find(
          (v) =>
            v.lang &&
            v.lang.toLowerCase().startsWith(langPrefix) &&
            /female|kalpana|pallavi|vani|lekha|heera|shruti|samantha|zira|neerja/i.test(
              v.name
            )
        );
        const matchedVoice =
          femaleVoice ||
          voices.find(
            (v) => v.lang && v.lang.toLowerCase().startsWith(langPrefix)
          );

        if (matchedVoice) {
          utterance.voice = matchedVoice;
        }

        let settled = false;
        const finish = (ok) => {
          if (settled) return;
          settled = true;
          if (playTokenRef.current === token) {
            setIsPlaying(false);
            setActiveKey(null);
          }
          resolve(ok);
        };

        utterance.onend = () => finish(true);
        utterance.onerror = () => finish(true);

        const maxDurationMs = Math.max(4000, text.length * 140);
        setTimeout(() => finish(true), maxDurationMs);

        setAudioFailed(false);
        setTimeout(() => {
          if (playTokenRef.current !== token) {
            finish(false);
            return;
          }
          window.speechSynthesis.speak(utterance);
        }, 30);
      } catch {
        setAudioFailed(true);
        if (playTokenRef.current === token) {
          setIsPlaying(false);
          setActiveKey(null);
        }
        resolve(false);
      }
    });
  }, []);

  const playSingle = useCallback(
    async (key) => {
      const lang = languageRef.current === 'en' ? 'en' : 'ta';
      const manifestForLang = AUDIO_MANIFEST[lang] || AUDIO_MANIFEST.ta;
      const entry = manifestForLang[key];
      if (!entry) return false;

      // Coordinate with shared MediSense audioManager (reminders interrupt simulation)
      const claimed = audioManager.claimChannel('simulation', () => {
        haltPlayback(true);
      });
      if (!claimed) {
        if (audioManager.reminderActive) {
          interruptedByReminderRef.current = true;
        }
        return false;
      }

      playTokenRef.current += 1;
      if (resolveActiveRef.current) {
        const prevResolve = resolveActiveRef.current;
        resolveActiveRef.current = null;
        prevResolve(false);
      }
      if (audioRef.current) {
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        audioRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
            window.speechSynthesis.cancel();
          }
        } catch {
          // Ignore
        }
      }

      const token = playTokenRef.current;
      setIsPlaying(true);
      setActiveKey(key);
      setAudioFailed(false);

      return new Promise((resolve) => {
        const audio = new Audio(entry.src);
        audio.preload = 'auto';
        audioRef.current = audio;

        let handled = false;
        let fallbackStarted = false;

        const cleanupAndResolve = (completed) => {
          if (handled) return;
          handled = true;
          if (resolveActiveRef.current === cleanupAndResolve) {
            resolveActiveRef.current = null;
          }
          if (playTokenRef.current === token) {
            setIsPlaying(false);
            setActiveKey(null);
            audioManager.releaseChannel('simulation');
          }
          resolve(completed);
        };

        resolveActiveRef.current = cleanupAndResolve;

        const runFallbackOnce = async () => {
          if (fallbackStarted || handled) return;
          fallbackStarted = true;
          audio.onended = null;
          audio.onerror = null;
          if (playTokenRef.current !== token) {
            cleanupAndResolve(false);
            return;
          }
          const spoke = await speakFallback(entry.text, lang, token);
          cleanupAndResolve(spoke && playTokenRef.current === token);
        };

        audio.onended = () => {
          if (playTokenRef.current !== token) {
            cleanupAndResolve(false);
            return;
          }
          cleanupAndResolve(true);
        };

        audio.onerror = () => {
          runFallbackOnce();
        };

        audio.play().then(
          () => {
            setAudioFailed(false);
          },
          (err) => {
            if (playTokenRef.current !== token) {
              cleanupAndResolve(false);
              return;
            }
            if (err && err.name === 'NotAllowedError') {
              fallbackStarted = true;
              setAudioFailed(true);
              cleanupAndResolve(false);
              return;
            }
            runFallbackOnce();
          }
        );
      });
    },
    [haltPlayback, speakFallback]
  );

  const play = useCallback(
    async (key) => {
      seqTokenRef.current += 1;
      lastKeysRef.current = [key];
      const ok = await playSingle(key);
      if (!ok && !interruptedByReminderRef.current) {
        pendingKeysRef.current = [key];
      }
      return ok;
    },
    [playSingle]
  );

  const playSequence = useCallback(
    async (keys) => {
      const validKeys = (keys || []).filter(Boolean);
      if (validKeys.length === 0) return true;

      stop();
      const mySeqToken = seqTokenRef.current;
      lastKeysRef.current = validKeys;

      for (const key of validKeys) {
        if (seqTokenRef.current !== mySeqToken) {
          return false;
        }
        const ok = await playSingle(key);
        if (!ok || seqTokenRef.current !== mySeqToken) {
          if (!ok && !interruptedByReminderRef.current) {
            pendingKeysRef.current = validKeys;
          }
          return false;
        }
      }
      return true;
    },
    [playSingle, stop]
  );

  const replay = useCallback(() => {
    if (lastKeysRef.current.length > 0) {
      return playSequence(lastKeysRef.current);
    }
    return Promise.resolve(false);
  }, [playSequence]);

  useEffect(() => {
    const handleUnlock = () => {
      if (pendingKeysRef.current && pendingKeysRef.current.length > 0) {
        const queued = pendingKeysRef.current;
        pendingKeysRef.current = null;
        playSequence(queued);
      }
    };

    window.addEventListener('pointerdown', handleUnlock, { once: true });
    window.addEventListener('keydown', handleUnlock, { once: true });

    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, [playSequence]);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return {
    play,
    playSequence,
    replay,
    stop,
    isPlaying,
    activeKey,
    audioFailed,
    resumeTick,
  };
}
