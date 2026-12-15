const BAR_COUNT = 25;

/**
 * Attaches a Web Audio AnalyserNode to a MediaStream (microphone)
 * and emits normalized frequency bar levels on each animation frame.
 */
export function startStreamAnalyser(stream, onLevels) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx || !stream) {
    return () => {};
  }

  let rafId = null;
  let closed = false;
  const ctx = new AudioCtx();
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.72;
  source.connect(analyser);

  const freqData = new Uint8Array(analyser.frequencyBinCount);
  const timeData = new Uint8Array(analyser.fftSize);
  const binHz = (ctx.sampleRate || 48000) / analyser.fftSize;
  const startVoiceBin = Math.max(1, Math.floor(300 / binHz));
  const endVoiceBin = Math.min(freqData.length - 1, Math.ceil(3400 / binHz));

  const tick = () => {
    if (closed) return;
    analyser.getByteFrequencyData(freqData);
    analyser.getByteTimeDomainData(timeData);

    const levels = [];
    let sum = 0;
    const usableBins = Math.max(BAR_COUNT, Math.floor(freqData.length * 0.65));
    for (let i = 0; i < BAR_COUNT; i++) {
      const idx = Math.floor((i / BAR_COUNT) * usableBins);
      const val = freqData[idx] / 255;
      levels.push(val);
      sum += val;
    }

    let voiceSum = 0;
    const voiceBinCount = Math.max(1, endVoiceBin - startVoiceBin + 1);
    for (let b = startVoiceBin; b <= endVoiceBin; b++) {
      voiceSum += freqData[b] / 255;
    }
    const voiceEnergy = voiceSum / voiceBinCount;

    let sumSq = 0;
    for (let i = 0; i < timeData.length; i++) {
      const centered = (timeData[i] - 128) / 128;
      sumSq += centered * centered;
    }
    const rms = Math.sqrt(sumSq / timeData.length);

    onLevels(levels, sum / BAR_COUNT, rms, voiceEnergy);
    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);

  return () => {
    closed = true;
    if (rafId) cancelAnimationFrame(rafId);
    try {
      source.disconnect();
      analyser.disconnect();
      if (ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
    } catch {
      // Ignore cleanup errors
    }
  };
}

function startSyntheticVisualizer(shouldEmit, onLevels) {
  let rafId = null;
  let closed = false;
  let phase = 0;

  const tick = () => {
    if (closed) return;
    if (shouldEmit()) {
      phase += 0.18;
      const levels = [];
      let sum = 0;
      for (let i = 0; i < BAR_COUNT; i++) {
        const wave =
          0.35 +
          0.35 * Math.sin(phase + i * 0.45) +
          0.25 * Math.cos(phase * 1.7 - i * 0.3);
        const val = Math.max(0.1, Math.min(1, wave));
        levels.push(val);
        sum += val;
      }
      onLevels(levels, sum / BAR_COUNT);
    }
    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);

  return () => {
    closed = true;
    if (rafId) cancelAnimationFrame(rafId);
  };
}

/**
 * Generates smooth synthetic speaking levels synced to audio playback
 * without mutating or locking the HTMLAudioElement's MediaElementSource.
 */
export function startSpeakingVisualizer(audioEl, onLevels) {
  return startSyntheticVisualizer(
    () => Boolean(audioEl && !audioEl.paused && !audioEl.ended),
    onLevels
  );
}

/**
 * Generates smooth synthetic speaking levels while local browser speechSynthesis plays.
 */
export function startFallbackVisualizer(onLevels) {
  return startSyntheticVisualizer(() => true, onLevels);
}
