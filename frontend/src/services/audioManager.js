/**
 * Shared Audio Management Service (Section 24).
 * - Guarantees only one voice instruction plays at a time.
 * - Gives medication reminders highest priority (interrupting Companion / Simulation / UI).
 * - Stops microphone recording before playing reminder audio.
 * - Handles browser autoplay restrictions gracefully.
 * - Uses local audio assets when provided, falling back to browser SpeechSynthesis for development.
 */

const PRIORITY = {
  ui: 1,
  simulation: 2,
  companion: 2,
  emergency: 3,
  reminder: 4,
};

class AudioManager {
  constructor() {
    this.currentAudioEl = null;
    this.currentChannel = null;
    this.currentPriority = 0;
    this.micStoppers = new Set();
    this.companionInterrupters = new Set();
    this.reminderClearedListeners = new Set();
    this.externalStopper = null;
    this.reminderActive = false;
    this.listeners = new Set();
    this.audioBlocked = false;
    this.enabled = true;
    this.rate = 0.9;
    this.audioCtx = null;
    this.voiceClipCache = new Map();
    this.activeFetchController = null;
    this.playSequenceToken = 0;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    const snapshot = {
      isPlaying: Boolean(this.currentChannel),
      channel: this.currentChannel,
      audioBlocked: this.audioBlocked,
      enabled: this.enabled,
    };
    this.listeners.forEach((fn) => fn(snapshot));
  }

  setPreferences({ enabled, rate }) {
    if (typeof enabled === 'boolean') {
      this.enabled = enabled;
      if (!enabled) this.stopAll();
    }
    if (typeof rate === 'number' && rate > 0.4 && rate <= 1.5) {
      this.rate = rate;
    }
  }

  registerMicStopper(fn) {
    this.micStoppers.add(fn);
    return () => this.micStoppers.delete(fn);
  }

  registerCompanionInterrupter(fn) {
    this.companionInterrupters.add(fn);
    return () => this.companionInterrupters.delete(fn);
  }

  subscribeReminderCleared(fn) {
    this.reminderClearedListeners.add(fn);
    return () => this.reminderClearedListeners.delete(fn);
  }

  setReminderActive(active) {
    const next = Boolean(active);
    const wasActive = this.reminderActive;
    this.reminderActive = next;

    if (next) {
      this.stopActiveMicrophones();
      this.interruptCompanion();
      if (this.currentChannel && this.currentChannel !== 'reminder') {
        this.stopAll();
      }
    } else if (wasActive && !next) {
      this.reminderClearedListeners.forEach((fn) => {
        try {
          fn();
        } catch {
          // Ignore callback errors
        }
      });
    }
  }

  claimChannel(channel, externalStopFn = null) {
    if (!this.enabled) return false;
    const nextPriority = PRIORITY[channel] || 1;
    if (this.reminderActive && channel !== 'reminder') {
      return false;
    }
    if (this.currentChannel && nextPriority < this.currentPriority) {
      return false;
    }

    if (this.externalStopper && this.externalStopper !== externalStopFn) {
      try {
        this.externalStopper('interrupted');
      } catch {
        // Ignore
      }
    }

    if (this.currentAudioEl) {
      const oldAudio = this.currentAudioEl;
      this.currentAudioEl = null;
      try {
        oldAudio.onended = null;
        oldAudio.onerror = null;
        oldAudio.pause();
        oldAudio.currentTime = 0;
      } catch {
        // Ignore
      }
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }

    this.currentChannel = channel;
    this.currentPriority = nextPriority;
    this.externalStopper = externalStopFn;
    this.playSequenceToken += 1;
    if (this.activeFetchController) {
      try {
        this.activeFetchController.abort();
      } catch {
        // Ignore
      }
      this.activeFetchController = null;
    }
    this.notify();
    return true;
  }

  releaseChannel(channel) {
    if (this.currentChannel === channel) {
      this.currentChannel = null;
      this.currentPriority = 0;
      this.externalStopper = null;
      this.notify();
    }
  }

  stopActiveMicrophones() {
    this.micStoppers.forEach((stopFn) => {
      try {
        stopFn();
      } catch {
        // Ignore cleanup errors from unmounted listeners
      }
    });
  }

  interruptCompanion() {
    this.companionInterrupters.forEach((pauseFn) => {
      try {
        pauseFn();
      } catch {
        // Ignore cleanup errors
      }
    });
  }

  stopAll() {
    this.playSequenceToken += 1;
    if (this.activeFetchController) {
      try {
        this.activeFetchController.abort();
      } catch {
        // Ignore
      }
      this.activeFetchController = null;
    }

    if (this.externalStopper) {
      const ext = this.externalStopper;
      this.externalStopper = null;
      try {
        ext('interrupted');
      } catch {
        // Ignore
      }
    }

    if (this.currentAudioEl) {
      const oldAudio = this.currentAudioEl;
      this.currentAudioEl = null;
      try {
        oldAudio.onended = null;
        oldAudio.onerror = null;
        oldAudio.pause();
        oldAudio.currentTime = 0;
      } catch {
        // Ignore
      }
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }

    this.currentChannel = null;
    this.currentPriority = 0;
    this.notify();
  }

  stopNonReminderAudio() {
    if (this.currentChannel && this.currentChannel !== 'reminder') {
      this.stopAll();
    }
  }

  unlock() {
    this.audioBlocked = false;
    try {
      if (!this.audioCtx && typeof window !== 'undefined') {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) this.audioCtx = new Ctx();
      }
      if (this.audioCtx?.state === 'suspended') {
        this.audioCtx.resume();
      }
    } catch {
      // Ignore
    }
    this.notify();
  }

  playTone(type = 'confirm') {
    if (!this.enabled || typeof window === 'undefined') return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!this.audioCtx) this.audioCtx = new Ctx();
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }

      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      if (type === 'confirm') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.09);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.28);
      } else if (type === 'alert') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.setValueAtTime(587.33, now + 0.14);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.start(now);
        osc.stop(now + 0.36);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, now);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.22);
      }
    } catch {
      // Non-fatal if browser blocks WebAudio before user gesture
    }
  }

  /**
   * Checks whether a Tamil SpeechSynthesis voice is actually installed on the client.
   */
  hasTamilSpeechVoice() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
    const voices = window.speechSynthesis.getVoices() || [];
    return voices.some((v) => v.lang?.toLowerCase().startsWith('ta'));
  }

  async playVoice({ channel = 'ui', language = 'en', text, audioAssetUrl = null, onEnded = null }) {
    let endedCalled = false;
    const finishCallback = () => {
      if (endedCalled) return;
      endedCalled = true;
      if (typeof onEnded === 'function') {
        try {
          onEnded();
        } catch {
          // Ignore callback errors
        }
      }
    };

    if (!this.enabled) {
      finishCallback();
      return { played: false, reason: 'disabled' };
    }

    const nextPriority = PRIORITY[channel] || 1;
    if (this.currentChannel && nextPriority < this.currentPriority) {
      finishCallback();
      return { played: false, reason: 'lower_priority_blocked' };
    }

    if (channel === 'reminder') {
      this.stopActiveMicrophones();
      this.interruptCompanion();
    }

    this.stopAll();
    const myToken = ++this.playSequenceToken;
    this.currentChannel = channel;
    this.currentPriority = nextPriority;
    this.notify();

    let resolvedAssetUrl = audioAssetUrl;

    // 1. Prefer cached or live locked ElevenLabs voice (/api/speak -> EXAVITQu4vr4xnSDxMaL)
    if (!resolvedAssetUrl && typeof text === 'string' && text.trim()) {
      const normalizedLang = language === 'ta' ? 'ta' : 'en';
      const trimmed = text.trim();
      const cacheKey = `${normalizedLang}:${trimmed}`;

      if (this.voiceClipCache.has(cacheKey)) {
        resolvedAssetUrl = this.voiceClipCache.get(cacheKey);
      } else if (typeof fetch === 'function') {
        const controller = new AbortController();
        this.activeFetchController = controller;
        const timeoutId = setTimeout(() => controller.abort(), 3200);
        try {
          const resp = await fetch('/api/speak', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: trimmed, language: normalizedLang }),
            signal: controller.signal,
          });
          if (resp.ok && myToken === this.playSequenceToken) {
            const blob = await resp.blob();
            if (blob && blob.size > 0 && myToken === this.playSequenceToken) {
              const objUrl = URL.createObjectURL(blob);
              if (this.voiceClipCache.size >= 40) {
                const oldestKey = this.voiceClipCache.keys().next().value;
                const oldestUrl = this.voiceClipCache.get(oldestKey);
                this.voiceClipCache.delete(oldestKey);
                if (oldestUrl) URL.revokeObjectURL(oldestUrl);
              }
              this.voiceClipCache.set(cacheKey, objUrl);
              resolvedAssetUrl = objUrl;
            }
          }
        } catch {
          // Fall back smoothly to locked browser speech if offline or interrupted
        } finally {
          clearTimeout(timeoutId);
          if (this.activeFetchController === controller) {
            this.activeFetchController = null;
          }
        }
      }
    }

    if (myToken !== this.playSequenceToken) {
      finishCallback();
      return { played: false, reason: 'interrupted' };
    }

    // 2. Play local or cached ElevenLabs audio asset when available
    if (resolvedAssetUrl) {
      try {
        if (myToken !== this.playSequenceToken) {
          finishCallback();
          return { played: false, reason: 'interrupted' };
        }
        const audio = new Audio(resolvedAssetUrl);
        this.currentAudioEl = audio;
        audio.onended = () => {
          if (this.currentAudioEl === audio) {
            this.currentAudioEl = null;
            this.currentChannel = null;
            this.currentPriority = 0;
            this.notify();
          }
          finishCallback();
        };
        audio.onerror = () => {
          if (this.currentAudioEl === audio) {
            this.currentAudioEl = null;
            this.currentChannel = null;
            this.currentPriority = 0;
            this.notify();
          }
          if (myToken === this.playSequenceToken) {
            finishCallback();
          }
        };
        await audio.play();
        if (myToken !== this.playSequenceToken) {
          audio.onended = null;
          audio.onerror = null;
          audio.pause();
          audio.currentTime = 0;
          finishCallback();
          return { played: false, reason: 'interrupted' };
        }
        this.audioBlocked = false;
        this.notify();
        return { played: true, engine: audioAssetUrl ? 'asset' : 'elevenlabs_locked' };
      } catch (err) {
        if (myToken !== this.playSequenceToken || err?.name === 'AbortError') {
          finishCallback();
          return { played: false, reason: 'interrupted' };
        }
        if (err?.name === 'NotAllowedError') {
          this.audioBlocked = true;
          this.currentChannel = null;
          this.currentPriority = 0;
          this.notify();
          finishCallback();
          return { played: false, reason: 'autoplay_blocked' };
        }
        // Only fall back to SpeechSynthesis if THIS playback attempt is still active
      }
    }

    if (myToken !== this.playSequenceToken) {
      finishCallback();
      return { played: false, reason: 'interrupted' };
    }

    // 3. Locked Browser SpeechSynthesis offline fallback (female Tamil priority)
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && text) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        const voices = window.speechSynthesis.getVoices() || [];
        const targetPrefix = language === 'ta' ? 'ta' : 'en';
        const preferredFemaleRegex =
          /google.*tamil|google\s*தமிழ்|pallavi|vani|kalpana|shruti|heera|lekha|neerja|samantha|zira|female/i;
        const matchedVoice =
          voices.find(
            (v) => v.lang?.toLowerCase().startsWith(targetPrefix) && preferredFemaleRegex.test(v.name || '')
          ) ||
          voices.find((v) => v.lang?.toLowerCase().startsWith(targetPrefix));
        if (matchedVoice) {
          utterance.voice = matchedVoice;
          utterance.lang = matchedVoice.lang;
        } else {
          utterance.lang = language === 'ta' ? 'ta-IN' : 'en-IN';
        }
        utterance.rate = this.rate;
        utterance.onend = () => {
          if (myToken === this.playSequenceToken) {
            this.currentChannel = null;
            this.currentPriority = 0;
            this.notify();
          }
          finishCallback();
        };
        utterance.onerror = () => {
          if (myToken === this.playSequenceToken) {
            this.currentChannel = null;
            this.currentPriority = 0;
            this.notify();
          }
          finishCallback();
        };
        if (myToken !== this.playSequenceToken) {
          finishCallback();
          return { played: false, reason: 'interrupted' };
        }
        window.speechSynthesis.speak(utterance);
        return {
          played: true,
          engine: 'speech_synthesis',
          nativeLanguageVoiceAvailable: Boolean(matchedVoice),
        };
      } catch {
        this.currentChannel = null;
        this.currentPriority = 0;
        this.notify();
        finishCallback();
        return { played: false, reason: 'speech_unavailable' };
      }
    }

    this.currentChannel = null;
    this.currentPriority = 0;
    this.notify();
    finishCallback();
    return { played: false, reason: 'no_audio_source' };
  }
}

export const audioManager = new AudioManager();
