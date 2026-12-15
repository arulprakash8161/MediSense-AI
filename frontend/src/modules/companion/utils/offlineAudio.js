/**
 * Local offline audio fallback for when internet connectivity fails
 * or ElevenLabs TTS is unreachable.
 */

let activeSpeechToken = 0;

function playGentleChime() {
  return new Promise((resolve) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        resolve();
        return;
      }
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.14);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.12, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
      osc.onended = () => {
        ctx.close().catch(() => {});
        resolve();
      };
    } catch {
      resolve();
    }
  });
}

export function stopLocalFallbackSpeech() {
  activeSpeechToken += 1;
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore
  }
}

export function playLocalFallbackSpeech(text, language = 'en') {
  return new Promise((resolve) => {
    const token = ++activeSpeechToken;

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      playGentleChime().then(resolve);
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language === 'ta' ? 'ta-IN' : 'en-US';
      utterance.rate = 0.92;
      utterance.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const prefix = language === 'ta' ? 'ta' : 'en';
      const preferredFemaleRegex =
        /google.*tamil|google\s*தமிழ்|pallavi|vani|kalpana|shruti|heera|lekha|neerja|samantha|zira|female/i;
      const matchingVoice =
        voices.find(
          (v) => v.lang?.toLowerCase().startsWith(prefix) && preferredFemaleRegex.test(v.name || '')
        ) ||
        voices.find((v) => v.lang?.toLowerCase().startsWith(prefix));
      if (matchingVoice) {
        utterance.voice = matchingVoice;
      }

      let settled = false;
      let timeoutId = null;
      const finish = () => {
        if (!settled) {
          settled = true;
          if (timeoutId) clearTimeout(timeoutId);
          resolve();
        }
      };

      utterance.onend = finish;
      utterance.onerror = () => {
        if (token !== activeSpeechToken) {
          finish();
          return;
        }
        playGentleChime().then(finish);
      };

      // Small delay after cancel() avoids the Chromium same-tick speechSynthesis stall bug
      setTimeout(() => {
        if (token !== activeSpeechToken) {
          finish();
          return;
        }
        try {
          window.speechSynthesis.speak(utterance);
        } catch {
          playGentleChime().then(finish);
        }
      }, 60);

      // Safety timeout in case speechSynthesis hangs on some browsers
      timeoutId = setTimeout(finish, 8_000);
    } catch {
      playGentleChime().then(resolve);
    }
  });
}
