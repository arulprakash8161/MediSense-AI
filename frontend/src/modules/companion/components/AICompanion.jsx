import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  ArrowLeft,
  Mic,
  MicOff,
  PhoneOff,
  PhoneCall,
  Volume2,
  RotateCcw,
} from 'lucide-react';
import { RobotAvatar } from './RobotAvatar.jsx';
import { AudioWaveform } from './AudioWaveform.jsx';
import { getVoiceMessages } from '../constants/voiceMessages.js';
import {
  startStreamAnalyser,
  startSpeakingVisualizer,
  startFallbackVisualizer,
} from '../utils/audioAnalyzer.js';
import {
  playLocalFallbackSpeech,
  stopLocalFallbackSpeech,
} from '../utils/offlineAudio.js';
import {
  sendVoiceTurn,
  synthesizeSpeech,
  clearSession,
  CompanionApiError,
} from '../utils/companionApi.js';
import { audioManager } from '../../../services/audioManager.js';

const ECHO_SETTLE_MS = 180;
const CALIBRATION_MS = 200;
const MIN_SPEECH_RMS = 0.022;
const MAX_SPEECH_RMS = 0.06;
const MIN_VOICE_ENERGY = 0.045;
const MAX_VOICE_ENERGY = 0.16;
const REQUIRED_SPEECH_MS = 200;
const SILENCE_AFTER_SPEECH_MS = 650;
const SILENT_RECYCLE_MS = 7000;
const MAX_UTTERANCE_MS = 15000;

function createSessionId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function getPreferredMimeType() {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * MediSense AI — Zero-Text Hands-Free Voice-First AI Companion Component.
 * Plays greeting automatically, then listens continuously like a phone call
 * until the patient presses the red cut-call button.
 *
 * @param {Object} props
 * @param {'ta' | 'en'} [props.language='en'] - Active conversation language
 * @param {() => void} [props.onBack] - Callback for top-left back navigation
 * @param {() => void} [props.onHome] - Callback invoked after farewell audio completes
 * @param {string} [props.apiBaseUrl=''] - Optional backend base URL for host app integration
 * @param {{ patientName?: string, notes?: string }} [props.patientContext] - Optional sanitized patient context passed to Gemini
 * @param {() => void} [props.onEmergency] - Optional callback rendering a top-right emergency trigger icon
 * @param {() => void} [props.onEmergencyDetected] - Optional callback fired when urgent distress/emergency speech is detected
 * @param {(status: string) => void} [props.onStatusChange] - Optional callback fired when companion state changes
 * @param {string} [props.className=''] - Optional extra className for embedded host layouts
 */
export function AICompanion({
  language = 'en',
  onBack,
  onHome,
  apiBaseUrl = '',
  patientContext,
  onEmergency,
  onEmergencyDetected,
  onStatusChange,
  className = '',
}) {
  const [status, setStatus] = useState('greeting'); // greeting | idle | listening | thinking | speaking | error | ending
  const [waveLevels, setWaveLevels] = useState([]);
  const [audioLevel, setAudioLevel] = useState(0);
  const [hasReplayAudio, setHasReplayAudio] = useState(false);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);
  const [needsMicPermission, setNeedsMicPermission] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [emergencyAlert, setEmergencyAlert] = useState(false);

  const sessionIdRef = useRef(createSessionId());
  const mountedRef = useRef(true);
  const endingRef = useRef(false);
  const mutedRef = useRef(false);
  const actionTokenRef = useRef(0);
  const abortControllerRef = useRef(null);

  const mediaStreamRef = useRef(null);
  const activeRecorderCleanupRef = useRef(null);
  const stopAnalyserRef = useRef(null);

  const audioElRef = useRef(null);
  const activeObjectUrlRef = useRef(null);
  const playbackCancelRef = useRef(null);
  const latestAudioBlobRef = useRef(null);
  const latestReplyTextRef = useRef('');
  const interruptedByReminderRef = useRef(false);
  const greetingDoneRef = useRef(false);

  const startHandsFreeRef = useRef(null);

  const messages = getVoiceMessages(language);

  const stopAnalyser = useCallback(() => {
    if (stopAnalyserRef.current) {
      stopAnalyserRef.current();
      stopAnalyserRef.current = null;
    }
    setWaveLevels([]);
    setAudioLevel(0);
  }, []);

  const setMicTracksEnabled = useCallback((enabled) => {
    if (!mediaStreamRef.current) return;
    mediaStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = enabled;
    });
  }, []);

  const stopActiveRecorderOnly = useCallback(() => {
    stopAnalyser();
    if (activeRecorderCleanupRef.current) {
      const cleanup = activeRecorderCleanupRef.current;
      activeRecorderCleanupRef.current = null;
      cleanup();
    }
  }, [stopAnalyser]);

  const releaseMicrophone = useCallback(() => {
    stopActiveRecorderOnly();
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }, [stopActiveRecorderOnly]);

  const stopPlayback = useCallback(() => {
    stopAnalyser();
    stopLocalFallbackSpeech();
    if (playbackCancelRef.current) {
      const cancel = playbackCancelRef.current;
      playbackCancelRef.current = null;
      cancel();
    }
    if (audioElRef.current) {
      try {
        audioElRef.current.onended = null;
        audioElRef.current.onerror = null;
        audioElRef.current.pause();
        audioElRef.current.currentTime = 0;
      } catch {
        // Ignore
      }
      audioElRef.current = null;
    }
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }
  }, [stopAnalyser]);

  const abortPendingRequests = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const cleanupAll = useCallback(() => {
    actionTokenRef.current += 1;
    releaseMicrophone();
    stopPlayback();
    abortPendingRequests();
    audioManager.releaseChannel('companion');
  }, [releaseMicrophone, stopPlayback, abortPendingRequests]);

  useEffect(() => {
    onStatusChange?.(status);
  }, [status, onStatusChange]);

  /**
   * Plays an audio Blob cleanly while keeping mic tracks muted to prevent echo.
   */
  const playAudioBlob = useCallback(
    (blob) =>
      new Promise((resolve, reject) => {
        stopActiveRecorderOnly();
        setMicTracksEnabled(false);
        stopPlayback();

        const claimed = audioManager.claimChannel('companion', () => {
          stopPlayback();
        });
        if (!claimed) {
          if (audioManager.reminderActive) {
            interruptedByReminderRef.current = true;
          }
          const abortErr = new Error('PLAYBACK_BLOCKED_BY_PRIORITY');
          abortErr.name = 'AbortError';
          reject(abortErr);
          return;
        }

        const url = URL.createObjectURL(blob);
        activeObjectUrlRef.current = url;
        const audio = new Audio(url);
        audioElRef.current = audio;

        let settled = false;
        playbackCancelRef.current = () => {
          if (!settled) {
            settled = true;
            audioManager.releaseChannel('companion');
            const abortErr = new Error('PLAYBACK_CANCELLED');
            abortErr.name = 'AbortError';
            reject(abortErr);
          }
        };

        stopAnalyserRef.current = startSpeakingVisualizer(audio, (levels, avg) => {
          if (mountedRef.current) {
            setWaveLevels(levels);
            setAudioLevel(avg);
          }
        });

        const finish = () => {
          if (settled) return;
          settled = true;
          playbackCancelRef.current = null;
          stopPlayback();
          audioManager.releaseChannel('companion');
          resolve();
        };

        audio.onended = finish;
        audio.onerror = () => {
          if (settled) return;
          settled = true;
          playbackCancelRef.current = null;
          stopPlayback();
          audioManager.releaseChannel('companion');
          reject(new Error('AUDIO_PLAYBACK_FAILED'));
        };

        audio.play().catch((err) => {
          if (settled) return;
          settled = true;
          playbackCancelRef.current = null;
          stopPlayback();
          audioManager.releaseChannel('companion');
          reject(err);
        });
      }),
    [stopActiveRecorderOnly, setMicTracksEnabled, stopPlayback]
  );

  const playFallbackWithVisualizer = useCallback(
    async (text, token = actionTokenRef.current) => {
      stopActiveRecorderOnly();
      setMicTracksEnabled(false);
      stopPlayback();
      if (!mountedRef.current || actionTokenRef.current !== token) return;

      const claimed = audioManager.claimChannel('companion', () => {
        stopPlayback();
      });
      if (!claimed) {
        if (audioManager.reminderActive) {
          interruptedByReminderRef.current = true;
        }
        return;
      }

      stopAnalyserRef.current = startFallbackVisualizer((levels, avg) => {
        if (mountedRef.current && actionTokenRef.current === token) {
          setWaveLevels(levels);
          setAudioLevel(avg);
        }
      });
      try {
        await playLocalFallbackSpeech(text, language);
      } finally {
        audioManager.releaseChannel('companion');
        if (actionTokenRef.current === token) {
          stopAnalyser();
        }
      }
    },
    [language, stopActiveRecorderOnly, setMicTracksEnabled, stopPlayback, stopAnalyser]
  );

  /**
   * Synthesizes and plays a system prompt (greeting, error guidance, farewell),
   * falling back to local offline speech if the network or TTS API is unavailable.
   */
  const speakSystemPrompt = useCallback(
    async (text, { saveForReplay = false, signal, token = actionTokenRef.current } = {}) => {
      try {
        const blob = await synthesizeSpeech({
          text,
          language,
          apiBaseUrl,
          signal,
        });
        if (!mountedRef.current || actionTokenRef.current !== token) return;
        if (saveForReplay) {
          latestReplyTextRef.current = text;
          latestAudioBlobRef.current = blob;
          setHasReplayAudio(true);
        }
        await playAudioBlob(blob);
      } catch (err) {
        if (err?.name === 'AbortError' || signal?.aborted) throw err;
        if (err?.name === 'NotAllowedError') throw err;
        if (!mountedRef.current || actionTokenRef.current !== token) return;
        if (saveForReplay) {
          latestReplyTextRef.current = text;
          latestAudioBlobRef.current = null;
          setHasReplayAudio(true);
        }
        await playFallbackWithVisualizer(text, token);
      }
    },
    [language, apiBaseUrl, playAudioBlob, playFallbackWithVisualizer]
  );

  const resumeHandsFreeAfterPlayback = useCallback(async (expectedToken) => {
    await sleep(ECHO_SETTLE_MS);
    if (
      !mountedRef.current ||
      endingRef.current ||
      mutedRef.current ||
      actionTokenRef.current !== expectedToken
    ) {
      if (mountedRef.current && !endingRef.current && actionTokenRef.current === expectedToken) {
        setStatus('idle');
      }
      return;
    }
    await startHandsFreeRef.current?.({ fromUserTap: false });
  }, []);

  /**
   * Processes recorded patient speech: STT -> Gemini -> TTS -> Playback -> Auto-resume listening.
   */
  const processRecordedAudio = useCallback(
    async (audioBlob) => {
      if (!mountedRef.current || endingRef.current) return;

      const token = ++actionTokenRef.current;

      if (!audioBlob || audioBlob.size < 256) {
        await resumeHandsFreeAfterPlayback(token);
        return;
      }

      setStatus('thinking');
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const {
          audioBlob: replyAudioBlob,
          replyText,
          emergencySuggested,
          ttsFallback,
        } = await sendVoiceTurn({
          audioBlob,
          sessionId: sessionIdRef.current,
          language,
          context: patientContext,
          apiBaseUrl,
          signal: controller.signal,
        });

        if (!mountedRef.current || endingRef.current || actionTokenRef.current !== token) return;

        if (emergencySuggested) {
          setEmergencyAlert(true);
          onEmergencyDetected?.();
        }

        latestReplyTextRef.current = replyText || '';

        if (ttsFallback || !replyAudioBlob) {
          latestAudioBlobRef.current = null;
          setHasReplayAudio(Boolean(replyText));
          setStatus('speaking');
          await playFallbackWithVisualizer(replyText, token);
        } else {
          latestAudioBlobRef.current = replyAudioBlob;
          setHasReplayAudio(true);
          setStatus('speaking');
          try {
            await playAudioBlob(replyAudioBlob);
          } catch (playErr) {
            if (
              playErr?.name === 'AbortError' ||
              controller.signal.aborted ||
              endingRef.current ||
              !mountedRef.current ||
              actionTokenRef.current !== token
            ) {
              throw playErr;
            }
            if (replyText) {
              await playFallbackWithVisualizer(replyText, token);
            }
          }
        }

        await resumeHandsFreeAfterPlayback(token);
      } catch (err) {
        if (
          err?.name === 'AbortError' ||
          endingRef.current ||
          !mountedRef.current ||
          actionTokenRef.current !== token
        ) {
          return;
        }

        if (err instanceof CompanionApiError && err.code === 'UNRECOGNIZED_SPEECH') {
          setStatus('error');
          await speakSystemPrompt(messages.unrecognized, { token }).catch(() => {});
        } else if (err instanceof CompanionApiError && err.code === 'OFFLINE') {
          setStatus('error');
          await playFallbackWithVisualizer(messages.offline, token).catch(() => {});
        } else {
          setStatus('error');
          await speakSystemPrompt(messages.genericError, { token }).catch(() => {});
        }

        await resumeHandsFreeAfterPlayback(token);
      }
    },
    [
      language,
      apiBaseUrl,
      patientContext,
      onEmergencyDetected,
      messages,
      playAudioBlob,
      playFallbackWithVisualizer,
      speakSystemPrompt,
      resumeHandsFreeAfterPlayback,
    ]
  );

  const ensureMicStream = useCallback(async () => {
    const existing = mediaStreamRef.current;
    if (
      existing &&
      existing.getAudioTracks().some((track) => track.readyState === 'live')
    ) {
      return existing;
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (constraintErr) {
      if (
        constraintErr?.name === 'NotAllowedError' ||
        constraintErr?.name === 'PermissionDeniedError'
      ) {
        throw constraintErr;
      }
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }

    mediaStreamRef.current = stream;
    return stream;
  }, []);

  /**
   * Starts one noise-floor-calibrated listening cycle on the persistent mic stream.
   * Silently recycles every 8s if no speech occurs so the bot stays ready indefinitely.
   */
  const beginListeningCycle = useCallback(
    (stream, token) => {
      if (
        !mountedRef.current ||
        endingRef.current ||
        mutedRef.current ||
        actionTokenRef.current !== token
      ) {
        return;
      }

      stopActiveRecorderOnly();
      setMicTracksEnabled(true);

      const chunks = [];
      const mimeType = getPreferredMimeType();
      let recorder;
      try {
        const opts = mimeType
          ? { mimeType, audioBitsPerSecond: 32000 }
          : { audioBitsPerSecond: 32000 };
        recorder = new MediaRecorder(stream, opts);
      } catch {
        recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);
      }

      const cycleStart = Date.now();
      const noiseSamples = [];
      const voiceSamples = [];
      let calibrated = false;
      let noiseFloor = 0.008;
      let voiceNoiseFloor = 0.02;
      let speechThreshold = MIN_SPEECH_RMS;
      let silenceThreshold = MIN_SPEECH_RMS * 0.7;
      let voiceSpeechThreshold = MIN_VOICE_ENERGY;
      let voiceSilenceThreshold = MIN_VOICE_ENERGY * 0.68;
      let accumulatedSpeechMs = 0;
      let hasDetectedSpeech = false;
      let peakSpeechRms = 0;
      let peakVoiceEnergy = 0;
      let lastSpeechAt = cycleStart;
      let lastFrameAt = cycleStart;
      let stopReason = null; // 'speech_end' | 'silent_recycle' | 'discard'

      let silentRecycleTimer = null;
      let maxUtteranceTimer = null;

      const clearCycleTimers = () => {
        if (silentRecycleTimer) {
          clearTimeout(silentRecycleTimer);
          silentRecycleTimer = null;
        }
        if (maxUtteranceTimer) {
          clearTimeout(maxUtteranceTimer);
          maxUtteranceTimer = null;
        }
      };

      const stopCycleRecorder = (reason) => {
        if (stopReason) return;
        stopReason = reason;
        clearCycleTimers();
        if (recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch {
            // Ignore
          }
        }
      };

      activeRecorderCleanupRef.current = () => {
        stopReason = 'discard';
        clearCycleTimers();
        recorder.ondataavailable = null;
        recorder.onstop = null;
        if (recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch {
            // Ignore
          }
        }
      };

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      recorder.onstop = () => {
        clearCycleTimers();
        stopAnalyser();
        if (activeRecorderCleanupRef.current) {
          activeRecorderCleanupRef.current = null;
        }

        if (
          !mountedRef.current ||
          endingRef.current ||
          mutedRef.current ||
          actionTokenRef.current !== token ||
          stopReason === 'discard'
        ) {
          return;
        }

        if (stopReason === 'silent_recycle' || !hasDetectedSpeech) {
          beginListeningCycle(stream, token);
          return;
        }

        setMicTracksEnabled(false);
        const recordedType = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunks, { type: recordedType });
        processRecordedAudio(blob);
      };

      stopAnalyserRef.current = startStreamAnalyser(stream, (levels, avg, rms = 0, voiceEnergy = 0) => {
        if (
          !mountedRef.current ||
          endingRef.current ||
          mutedRef.current ||
          actionTokenRef.current !== token ||
          stopReason
        ) {
          return;
        }

        setWaveLevels(levels);
        setAudioLevel(avg);

        const now = Date.now();
        const dt = Math.min(100, Math.max(0, now - lastFrameAt));
        lastFrameAt = now;

        const elapsed = now - cycleStart;
        if (!calibrated) {
          if (rms <= MAX_SPEECH_RMS) {
            noiseSamples.push(rms);
          }
          if (voiceEnergy <= MAX_VOICE_ENERGY) {
            voiceSamples.push(voiceEnergy);
          }
          if (elapsed >= CALIBRATION_MS) {
            calibrated = true;
            noiseFloor =
              noiseSamples.length > 0
                ? noiseSamples.reduce((a, b) => a + b, 0) / noiseSamples.length
                : 0.008;
            voiceNoiseFloor =
              voiceSamples.length > 0
                ? voiceSamples.reduce((a, b) => a + b, 0) / voiceSamples.length
                : 0.02;
          }
        } else if (!hasDetectedSpeech) {
          if (rms <= speechThreshold) {
            noiseFloor = noiseFloor * 0.96 + rms * 0.04;
          }
          if (voiceEnergy <= voiceSpeechThreshold) {
            voiceNoiseFloor = voiceNoiseFloor * 0.96 + voiceEnergy * 0.04;
          }
        }

        speechThreshold = Math.min(
          MAX_SPEECH_RMS,
          Math.max(MIN_SPEECH_RMS, noiseFloor * 2.1)
        );
        silenceThreshold = speechThreshold * 0.7;
        voiceSpeechThreshold = Math.min(
          MAX_VOICE_ENERGY,
          Math.max(MIN_VOICE_ENERGY, voiceNoiseFloor * 1.9)
        );
        voiceSilenceThreshold = voiceSpeechThreshold * 0.68;

        const activeRmsThreshold = calibrated ? speechThreshold : MAX_SPEECH_RMS;
        const activeVoiceThreshold = calibrated ? voiceSpeechThreshold : MAX_VOICE_ENERGY;

        if (!hasDetectedSpeech) {
          if (rms > activeRmsThreshold && voiceEnergy > activeVoiceThreshold) {
            accumulatedSpeechMs += dt;
            lastSpeechAt = now;
            peakSpeechRms = Math.max(peakSpeechRms, rms);
            peakVoiceEnergy = Math.max(peakVoiceEnergy, voiceEnergy);
            if (accumulatedSpeechMs >= REQUIRED_SPEECH_MS) {
              hasDetectedSpeech = true;
            }
          } else {
            accumulatedSpeechMs = Math.max(0, accumulatedSpeechMs - dt * 0.5);
          }
        } else {
          peakSpeechRms = Math.max(peakSpeechRms, rms);
          peakVoiceEnergy = Math.max(peakVoiceEnergy, voiceEnergy);
          const dynamicRmsHold = Math.max(silenceThreshold, peakSpeechRms * 0.35);
          const dynamicVoiceHold = Math.max(voiceSilenceThreshold, peakVoiceEnergy * 0.35);

          if (rms > dynamicRmsHold && voiceEnergy > dynamicVoiceHold) {
            lastSpeechAt = now;
          } else if (now - lastSpeechAt >= SILENCE_AFTER_SPEECH_MS) {
            stopCycleRecorder('speech_end');
          }
        }
      });

      silentRecycleTimer = setTimeout(() => {
        if (!hasDetectedSpeech && recorder.state === 'recording') {
          stopCycleRecorder('silent_recycle');
        }
      }, SILENT_RECYCLE_MS);

      maxUtteranceTimer = setTimeout(() => {
        if (recorder.state === 'recording') {
          stopCycleRecorder(hasDetectedSpeech ? 'speech_end' : 'silent_recycle');
        }
      }, MAX_UTTERANCE_MS);

      recorder.start(250);
      setStatus('listening');
    },
    [stopActiveRecorderOnly, setMicTracksEnabled, stopAnalyser, processRecordedAudio]
  );

  const startHandsFreeListening = useCallback(
    async ({ fromUserTap = false } = {}) => {
      if (endingRef.current || !mountedRef.current || mutedRef.current) return;

      const token = ++actionTokenRef.current;
      stopPlayback();
      stopActiveRecorderOnly();
      setNeedsAudioUnlock(false);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setNeedsMicPermission(true);
        setStatus('idle');
        if (fromUserTap) {
          await playFallbackWithVisualizer(messages.micDenied, token).catch(() => {});
        }
        return;
      }

      try {
        const stream = await ensureMicStream();
        if (
          !mountedRef.current ||
          endingRef.current ||
          mutedRef.current ||
          actionTokenRef.current !== token
        ) {
          return;
        }
        setNeedsMicPermission(false);
        beginListeningCycle(stream, token);
      } catch {
        if (!mountedRef.current || endingRef.current || actionTokenRef.current !== token) {
          return;
        }
        setNeedsMicPermission(true);
        setStatus('idle');
        if (fromUserTap) {
          setStatus('error');
          await playFallbackWithVisualizer(messages.micDenied, token).catch(() => {});
        }
      }
    },
    [
      stopPlayback,
      stopActiveRecorderOnly,
      ensureMicStream,
      beginListeningCycle,
      playFallbackWithVisualizer,
      messages.micDenied,
    ]
  );

  useEffect(() => {
    startHandsFreeRef.current = startHandsFreeListening;
  }, [startHandsFreeListening]);

  /**
   * Plays the initial greeting when the companion opens, then automatically listens.
   */
  const startGreeting = useCallback(async () => {
    if (!mountedRef.current || endingRef.current) return;
    if (audioManager.reminderActive) {
      interruptedByReminderRef.current = true;
      setStatus('idle');
      return;
    }
    const token = ++actionTokenRef.current;
    setNeedsAudioUnlock(false);
    setStatus('greeting');

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      await speakSystemPrompt(messages.greeting, {
        saveForReplay: true,
        signal: controller.signal,
        token,
      });
      greetingDoneRef.current = true;
      await resumeHandsFreeAfterPlayback(token);
    } catch (err) {
      if (err?.name === 'AbortError' || actionTokenRef.current !== token) return;
      if (err?.name === 'NotAllowedError') {
        if (mountedRef.current) {
          setNeedsAudioUnlock(true);
          setStatus('idle');
        }
        return;
      }
      greetingDoneRef.current = true;
      await resumeHandsFreeAfterPlayback(token);
    }
  }, [messages.greeting, speakSystemPrompt, resumeHandsFreeAfterPlayback]);

  useEffect(() => {
    mountedRef.current = true;
    endingRef.current = false;
    mutedRef.current = false;
    greetingDoneRef.current = false;
    interruptedByReminderRef.current = false;
    setIsMuted(false);
    sessionIdRef.current = createSessionId();

    const unregMic = audioManager.registerMicStopper(() => {
      stopActiveRecorderOnly();
      setMicTracksEnabled(false);
    });
    const unregPause = audioManager.registerCompanionInterrupter(() => {
      if (endingRef.current) return;
      interruptedByReminderRef.current = true;
      actionTokenRef.current += 1;
      stopPlayback();
      stopActiveRecorderOnly();
      setMicTracksEnabled(false);
      abortPendingRequests();
      if (mountedRef.current) {
        setStatus('idle');
      }
    });
    const unsubCleared = audioManager.subscribeReminderCleared(() => {
      if (!interruptedByReminderRef.current || !mountedRef.current || endingRef.current) return;
      interruptedByReminderRef.current = false;
      if (!greetingDoneRef.current) {
        startGreeting();
      } else if (!mutedRef.current) {
        startHandsFreeRef.current?.({ fromUserTap: false });
      }
    });

    startGreeting();

    return () => {
      mountedRef.current = false;
      unregMic();
      unregPause();
      unsubCleared();
      cleanupAll();
      clearSession({ sessionId: sessionIdRef.current, apiBaseUrl });
    };
  }, [
    language,
    apiBaseUrl,
    startGreeting,
    cleanupAll,
    stopActiveRecorderOnly,
    setMicTracksEnabled,
    stopPlayback,
    abortPendingRequests,
  ]);

  const handleToggleMuteOrUnlock = useCallback(() => {
    if (endingRef.current || status === 'thinking' || status === 'ending') return;

    if (needsMicPermission) {
      mutedRef.current = false;
      setIsMuted(false);
      startHandsFreeListening({ fromUserTap: true });
      return;
    }

    if (!isMuted) {
      actionTokenRef.current += 1;
      mutedRef.current = true;
      setIsMuted(true);
      stopActiveRecorderOnly();
      setMicTracksEnabled(false);
      if (status === 'listening') {
        setStatus('idle');
      }
    } else {
      mutedRef.current = false;
      setIsMuted(false);
      abortPendingRequests();
      startHandsFreeListening({ fromUserTap: true });
    }
  }, [
    status,
    needsMicPermission,
    isMuted,
    stopActiveRecorderOnly,
    setMicTracksEnabled,
    abortPendingRequests,
    startHandsFreeListening,
  ]);

  const handleReplay = useCallback(async () => {
    if (
      (!latestAudioBlobRef.current && !latestReplyTextRef.current) ||
      status === 'thinking' ||
      status === 'ending' ||
      status === 'greeting' ||
      status === 'speaking'
    ) {
      return;
    }
    const token = ++actionTokenRef.current;
    try {
      setStatus('speaking');
      if (latestAudioBlobRef.current) {
        await playAudioBlob(latestAudioBlobRef.current);
      } else if (latestReplyTextRef.current) {
        await playFallbackWithVisualizer(latestReplyTextRef.current, token);
      }
      await resumeHandsFreeAfterPlayback(token);
    } catch {
      if (mountedRef.current && !endingRef.current && actionTokenRef.current === token) {
        await resumeHandsFreeAfterPlayback(token);
      }
    }
  }, [status, playAudioBlob, playFallbackWithVisualizer, resumeHandsFreeAfterPlayback]);

  const handleBack = useCallback(() => {
    endingRef.current = true;
    cleanupAll();
    clearSession({ sessionId: sessionIdRef.current, apiBaseUrl });
    onBack?.();
  }, [cleanupAll, apiBaseUrl, onBack]);

  const handleEndConversation = useCallback(async () => {
    if (endingRef.current) return;
    endingRef.current = true;
    setStatus('ending');

    cleanupAll();
    clearSession({ sessionId: sessionIdRef.current, apiBaseUrl });

    const token = actionTokenRef.current;
    try {
      await speakSystemPrompt(messages.farewell, { token });
    } catch {
      // Proceed home even if farewell audio fails
    }

    if (mountedRef.current) {
      onHome?.();
    }
  }, [cleanupAll, apiBaseUrl, speakSystemPrompt, messages.farewell, onHome]);

  const isProcessing = status === 'thinking' || status === 'ending';
  const isListening = status === 'listening';
  const isError = status === 'error';

  return (
    <div
      className={`relative flex flex-col justify-between min-h-dvh w-full overflow-hidden bg-white text-slate-900 ${className}`.trim()}
    >
      {/* Subtle glowing emerald-green wave background on clean white */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[540px] h-[540px] rounded-full bg-emerald-200/35 blur-[120px]" />
        <div className="absolute -bottom-40 left-1/2 -translate-x-1/2 w-[620px] h-[420px] rounded-full bg-teal-100/40 blur-[130px]" />

        <svg
          className="absolute bottom-0 left-0 w-[110%] h-64 opacity-35 animate-wave-drift"
          viewBox="0 0 1440 320"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="bgWaveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.08" />
              <stop offset="50%" stopColor="#10b981" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.08" />
            </linearGradient>
          </defs>
          <path
            fill="none"
            stroke="url(#bgWaveGrad)"
            strokeWidth="2.5"
            d="M0,192 C240,128 480,256 720,192 C960,128 1200,256 1440,192"
          />
          <path
            fill="none"
            stroke="url(#bgWaveGrad)"
            strokeWidth="1.5"
            d="M0,236 C300,172 600,290 900,224 C1140,174 1320,248 1440,220"
          />
        </svg>
      </div>

      {/* Top Bar: Back arrow & optional emergency trigger */}
      <header className="relative z-10 flex items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Back"
          className="flex items-center justify-center w-14 h-14 rounded-full bg-slate-100 hover:bg-slate-200 active:scale-95 border border-slate-200 text-slate-700 shadow-sm transition-all cursor-pointer"
        >
          <ArrowLeft className="w-7 h-7" />
        </button>

        {onEmergency && (
          <button
            type="button"
            onClick={() => {
              setEmergencyAlert(false);
              onEmergency();
            }}
            aria-label="Emergency"
            className={`flex items-center justify-center w-14 h-14 rounded-full border transition-all cursor-pointer active:scale-95 ${
              emergencyAlert
                ? 'bg-red-600 border-red-300 text-white shadow-[0_0_28px_rgba(239,68,68,0.65)] animate-pulse'
                : 'bg-red-50 hover:bg-red-100 border-red-300 text-red-600 shadow-sm'
            }`}
          >
            <PhoneCall className="w-6 h-6" />
          </button>
        )}
      </header>

      {/* Center Stage: Friendly 3D Robot + Audio Waveform */}
      <main className="relative z-10 flex flex-col items-center justify-center flex-1 px-6 gap-6">
        <RobotAvatar state={status} audioLevel={audioLevel} />
        <AudioWaveform levels={waveLevels} state={status} />

        {/* Audio unlock tap target shown only if browser blocked autoplay */}
        {needsAudioUnlock && (
          <button
            type="button"
            onClick={startGreeting}
            aria-label="Play greeting"
            className="flex items-center justify-center w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-600 active:scale-95 border border-emerald-400 text-white shadow-lg animate-pulse transition-all cursor-pointer"
          >
            <Volume2 className="w-8 h-8" />
          </button>
        )}
      </main>

      {/* Bottom Phone-Call Controls: Replay | Cut Call (Primary) | Mic Mute/Unlock */}
      <footer className="relative z-10 flex items-center justify-center gap-6 sm:gap-8 px-6 pb-9 pt-4">
        {/* Replay latest response button (or retry icon in error state) */}
        {isError ? (
          <button
            type="button"
            onClick={() => startHandsFreeListening({ fromUserTap: true })}
            aria-label="Retry"
            className="flex items-center justify-center w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-amber-50 hover:bg-amber-100 active:scale-95 border border-amber-300 text-amber-600 shadow-sm transition-all cursor-pointer"
          >
            <RotateCcw className="w-7 h-7 sm:w-8 sm:h-8" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleReplay}
            disabled={
              !hasReplayAudio ||
              isProcessing ||
              status === 'greeting' ||
              status === 'speaking'
            }
            aria-label="Replay audio"
            className={`flex items-center justify-center w-16 h-16 sm:w-18 sm:h-18 rounded-full border transition-all ${
              hasReplayAudio &&
              !isProcessing &&
              status !== 'greeting' &&
              status !== 'speaking'
                ? 'bg-emerald-50 hover:bg-emerald-100 active:scale-95 border-emerald-300 text-emerald-700 shadow-sm cursor-pointer'
                : 'bg-slate-100 border-slate-200 text-slate-300 cursor-not-allowed'
            }`}
          >
            <Volume2 className="w-7 h-7 sm:w-8 sm:h-8" />
          </button>
        )}

        {/* Large Red Cut-Call / Disconnect Button (Primary call control) */}
        <button
          type="button"
          onClick={handleEndConversation}
          disabled={status === 'ending'}
          aria-label="End conversation"
          className="flex items-center justify-center w-22 h-22 sm:w-24 sm:h-24 rounded-full bg-gradient-to-b from-red-500 to-red-600 hover:brightness-105 active:scale-95 border-2 border-red-400 text-white shadow-[0_12px_32px_rgba(239,68,68,0.4)] transition-all cursor-pointer disabled:opacity-50"
        >
          <PhoneOff className="w-10 h-10" />
        </button>

        {/* Secondary Mic Mute / Permission Unlock Button */}
        <div className="relative flex items-center justify-center">
          {(isListening || needsMicPermission) && (
            <span
              className="absolute inset-0 rounded-full bg-emerald-400/35 animate-pulse-ring pointer-events-none"
              aria-hidden="true"
            />
          )}
          <button
            type="button"
            onClick={handleToggleMuteOrUnlock}
            disabled={isProcessing}
            aria-label={
              needsMicPermission
                ? 'Enable microphone'
                : isMuted
                  ? 'Unmute microphone'
                  : 'Mute microphone'
            }
            className={`relative flex items-center justify-center w-16 h-16 sm:w-18 sm:h-18 rounded-full border transition-all ${
              isProcessing
                ? 'bg-slate-100 border-slate-200 text-slate-300 cursor-not-allowed'
                : needsMicPermission
                  ? 'bg-emerald-500 hover:bg-emerald-600 border-emerald-400 text-white shadow-[0_0_28px_rgba(16,185,129,0.5)] animate-pulse active:scale-95 cursor-pointer'
                  : isMuted
                    ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-500 shadow-sm active:scale-95 cursor-pointer'
                    : isListening
                      ? 'bg-emerald-500 hover:bg-emerald-600 border-emerald-300 text-white shadow-[0_0_24px_rgba(16,185,129,0.45)] active:scale-95 cursor-pointer'
                      : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-700 shadow-sm active:scale-95 cursor-pointer'
            }`}
          >
            {isMuted ? (
              <MicOff className="w-7 h-7 sm:w-8 sm:h-8" />
            ) : (
              <Mic className="w-7 h-7 sm:w-8 sm:h-8" />
            )}
          </button>
        </div>
      </footer>
    </div>
  );
}
