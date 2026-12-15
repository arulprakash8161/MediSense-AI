import express from 'express';
import cors from 'cors';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { getSystemInstruction } from './prompts.js';
import {
  getSessionHistory,
  appendSessionTurn,
  clearSessionHistory,
} from './sessionStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/ogg',
  'audio/x-m4a',
  'audio/aac',
  'audio/x-webm',
  'audio/flac',
  'video/webm',
]);

const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB
const API_TIMEOUT_MS = 18_000;
const MODEL_ATTEMPT_TIMEOUT_MS = 6_000;
const TTS_CACHE_MAX_ENTRIES = 16;
const LOCKED_ELEVENLABS_VOICE_ID = 'EXAVITQu4vr4xnSDxMaL';

const genAiClientCache = new Map();

class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

function getCachedGenAiClient(apiKey) {
  let client = genAiClientCache.get(apiKey);
  if (!client) {
    client = new GoogleGenAI({ apiKey });
    if (genAiClientCache.size >= 8) {
      genAiClientCache.clear();
    }
    genAiClientCache.set(apiKey, client);
  }
  return client;
}

const ENGLISH_EMERGENCY_CUES = [
  'chest pain',
  "can't breathe",
  'cannot breathe',
  'difficulty breathing',
  'heart attack',
  'fainting',
  'fainted',
  'stroke',
  'severe bleeding',
  'call ambulance',
  'emergency',
];

const TAMIL_EMERGENCY_CUES = [
  'நெஞ்சு வலி',
  'மூச்சு விட முடியல',
  'மூச்சுத் திணறல்',
  'மயக்கம்',
  'அவசரம்',
  'ஆம்புலன்ஸ்',
];

function normalizeMimeType(mimeType = '') {
  return mimeType.split(';')[0].trim().toLowerCase();
}

function normalizeLanguage(lang) {
  return lang === 'ta' ? 'ta' : 'en';
}

function getExtensionForMime(mime) {
  if (mime.includes('mp4') || mime.includes('m4a')) return 'mp4';
  if (mime.includes('mpeg') || mime.includes('mp3')) return 'mp3';
  if (mime.includes('wav')) return 'wav';
  if (mime.includes('ogg')) return 'ogg';
  return 'webm';
}

function sanitizeContextField(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function sanitizeContext(rawContext) {
  if (!rawContext || typeof rawContext !== 'object' || Array.isArray(rawContext)) {
    return null;
  }
  const patientName = sanitizeContextField(rawContext.patientName, 80);
  const notes = sanitizeContextField(rawContext.notes, 300);
  if (!patientName && !notes) return null;
  return { patientName, notes };
}

function stripMarkdownForSpeech(text) {
  return text
    .replace(/\*\*/g, '')
    .replace(/[*_`#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractCleanTranscript(data) {
  if (Array.isArray(data?.words) && data.words.length > 0) {
    const hasSpokenWord = data.words.some((w) => w?.type === 'word');
    if (!hasSpokenWord) return '';
  }
  const rawText = typeof data?.text === 'string' ? data.text : '';
  const cleaned = rawText
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || !/[\p{L}\p{N}]/u.test(cleaned)) {
    return '';
  }
  return cleaned;
}

function detectEmergencyCue(message) {
  const lower = message.toLowerCase();
  return (
    ENGLISH_EMERGENCY_CUES.some((cue) => lower.includes(cue)) ||
    TAMIL_EMERGENCY_CUES.some((cue) => message.includes(cue))
  );
}

function raceWithTimeout(promise, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const timeoutErr = new Error('REQUEST_TIMEOUT');
      timeoutErr.name = 'TimeoutError';
      reject(timeoutErr);
    }, timeoutMs);

    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

/**
 * Creates an Express Router containing all MediSense AI Companion API endpoints.
 * Mount into an existing host server via `app.use('/api', createCompanionRouter())`.
 */
export function createCompanionRouter({ fetchImpl = globalThis.fetch, genaiClientFactory } = {}) {
  const router = express.Router();
  const ttsPromptCache = new Map();

  router.use(express.json({ limit: '64kb' }));

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'RATE_LIMITED' },
  });

  router.use(apiLimiter);

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_AUDIO_BYTES,
      files: 1,
    },
    fileFilter: (_req, file, cb) => {
      const baseMime = normalizeMimeType(file.mimetype);
      if (!ALLOWED_AUDIO_MIMES.has(baseMime)) {
        const err = new Error('UNSUPPORTED_AUDIO_FORMAT');
        err.statusCode = 400;
        return cb(err);
      }
      cb(null, true);
    },
  });

  async function transcribeBuffer({ buffer, mimetype, language }) {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      console.error('[transcribe] ELEVENLABS_API_KEY is not configured');
      throw new HttpError(503, 'SERVICE_UNAVAILABLE');
    }

    const baseMime = normalizeMimeType(mimetype) || 'audio/webm';
    const ext = getExtensionForMime(baseMime);

    const formData = new FormData();
    const audioBlob = new Blob([buffer], { type: baseMime });
    formData.append('file', audioBlob, `recording.${ext}`);
    formData.append('model_id', process.env.ELEVENLABS_STT_MODEL || 'scribe_v2');
    formData.append('language_code', language);
    formData.append('tag_audio_events', 'false');

    const response = await fetchImpl('https://api.elevenlabs.io/v1/speech-to-text', {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
      },
      body: formData,
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });

    if (!response.ok) {
      console.error(`[transcribe] ElevenLabs STT failed with status ${response.status}`);
      throw new HttpError(502, 'TRANSCRIPTION_FAILED');
    }

    const data = await response.json();
    const text = extractCleanTranscript(data);
    if (!text) {
      throw new HttpError(422, 'UNRECOGNIZED_SPEECH');
    }

    return text;
  }

  async function generateChatReply({ sessionId, message, language, context }) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error('[chat] GEMINI_API_KEY is not configured');
      throw new HttpError(503, 'SERVICE_UNAVAILABLE');
    }

    const sanitizedContext = sanitizeContext(context);
    const primaryModel = process.env.GEMINI_MODEL || 'gemini-3.6-flash';
    const candidateModels = [
      ...new Set([
        primaryModel,
        'gemini-3.6-flash',
        'gemini-3.5-flash',
        'gemini-3.1-flash-lite',
        'gemini-2.5-flash',
      ]),
    ];
    const trimmedMessage = message.trim();
    const emergencySuggested = detectEmergencyCue(trimmedMessage);

    const history = getSessionHistory(sessionId);
    const contents = [
      ...history.map((turn) => ({
        role: turn.role,
        parts: [{ text: turn.text }],
      })),
      {
        role: 'user',
        parts: [{ text: trimmedMessage }],
      },
    ];

    const ai = genaiClientFactory
      ? genaiClientFactory(apiKey)
      : getCachedGenAiClient(apiKey);

    const overallDeadline = Date.now() + API_TIMEOUT_MS;
    const systemInstruction = getSystemInstruction(language, sanitizedContext);

    let result;
    let lastErr;
    for (const model of candidateModels) {
      const remainingMs = overallDeadline - Date.now();
      if (remainingMs <= 0) {
        const timeoutErr = new Error('REQUEST_TIMEOUT');
        timeoutErr.name = 'TimeoutError';
        lastErr = timeoutErr;
        break;
      }

      const attemptTimeoutMs = Math.min(MODEL_ATTEMPT_TIMEOUT_MS, remainingMs);
      const config = {
        systemInstruction,
        temperature: 0.7,
        maxOutputTokens: 160,
      };
      if (model.startsWith('gemini-2.5') || model.startsWith('gemini-3')) {
        config.thinkingConfig = { thinkingBudget: 0 };
      }

      try {
        result = await raceWithTimeout(
          ai.models.generateContent({
            model,
            contents,
            config,
          }),
          attemptTimeoutMs
        );
        lastErr = null;
        break;
      } catch (modelErr) {
        lastErr = modelErr;
        const status = modelErr?.status;
        const isTimeout = modelErr?.name === 'TimeoutError' || modelErr?.name === 'AbortError';
        const canRetryOnTimeout = isTimeout && Date.now() < overallDeadline;

        if (status === 503 || status === 429 || status === 404 || status === 500 || canRetryOnTimeout) {
          console.warn(
            `[chat] Model ${model} unavailable (${status || modelErr?.name || 'error'}), trying fallback`
          );
          continue;
        }
        throw modelErr;
      }
    }
    if (lastErr) throw lastErr;

    const rawReply = typeof result?.text === 'string' ? result.text.trim() : '';
    const reply = stripMarkdownForSpeech(rawReply);
    if (!reply) {
      console.error('[chat] Gemini returned empty response');
      throw new HttpError(502, 'EMPTY_AI_RESPONSE');
    }

    appendSessionTurn(sessionId, 'user', trimmedMessage);
    appendSessionTurn(sessionId, 'model', reply);

    return { reply, emergencySuggested };
  }

  async function synthesizeBuffer({ text, language }) {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    const voiceId = LOCKED_ELEVENLABS_VOICE_ID;
    if (!apiKey || !voiceId) {
      console.error('[speak] ElevenLabs credentials or voice ID not configured');
      throw new HttpError(503, 'SERVICE_UNAVAILABLE');
    }

    const trimmedText = text.trim();
    const ttsModel = process.env.ELEVENLABS_TTS_MODEL || 'eleven_flash_v2_5';
    const cacheKey = trimmedText.length <= 220 ? `${ttsModel}:${voiceId}:${language}:${trimmedText}` : '';
    if (cacheKey && ttsPromptCache.has(cacheKey)) {
      return ttsPromptCache.get(cacheKey);
    }

    const ttsBody = {
      text: trimmedText,
      model_id: ttsModel,
      voice_settings: {
        stability: 0.55,
        similarity_boost: 0.75,
        style: 0.15,
        use_speaker_boost: true,
      },
    };
    if (ttsModel !== 'eleven_multilingual_v2') {
      ttsBody.language_code = language;
    }

    const response = await fetchImpl(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_22050_32`,
      {
        method: 'POST',
        headers: {
          Accept: 'audio/mpeg',
          'Content-Type': 'application/json',
          'xi-api-key': apiKey,
        },
        body: JSON.stringify(ttsBody),
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
      }
    );

    if (!response.ok) {
      console.error(`[speak] ElevenLabs TTS failed with status ${response.status}`);
      throw new HttpError(502, 'SPEECH_FAILED');
    }

    const audioBuffer = Buffer.from(await response.arrayBuffer());
    if (cacheKey) {
      if (ttsPromptCache.size >= TTS_CACHE_MAX_ENTRIES) {
        const oldestKey = ttsPromptCache.keys().next().value;
        ttsPromptCache.delete(oldestKey);
      }
      ttsPromptCache.set(cacheKey, audioBuffer);
    }
    return audioBuffer;
  }

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      configured: {
        gemini: Boolean(process.env.GEMINI_API_KEY),
        elevenlabs: Boolean(process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_VOICE_ID),
      },
    });
  });

  /**
   * POST /transcribe (mounted at /api/transcribe)
   * Converts uploaded patient voice recording into text via ElevenLabs Speech-to-Text.
   */
  router.post('/transcribe', upload.single('audio'), async (req, res) => {
    const language = normalizeLanguage(req.body?.language);
    try {
      if (!req.file || req.file.size === 0) {
        return res.status(400).json({ error: 'AUDIO_REQUIRED' });
      }

      const text = await transcribeBuffer({
        buffer: req.file.buffer,
        mimetype: req.file.mimetype,
        language,
      });

      console.log(`[transcribe] lang=${language} bytes=${req.file.size} status=200`);
      return res.json({ text });
    } catch (err) {
      if (err instanceof HttpError) {
        if (err.status === 422) {
          console.log(`[transcribe] lang=${language} bytes=${req.file?.size || 0} status=422`);
        }
        return res.status(err.status).json({ error: err.code });
      }
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
        console.error('[transcribe] Request timed out');
        return res.status(504).json({ error: 'REQUEST_TIMEOUT' });
      }
      console.error('[transcribe] Unexpected error:', err?.message || 'unknown');
      return res.status(500).json({ error: 'TRANSCRIPTION_FAILED' });
    }
  });

  /**
   * POST /chat (mounted at /api/chat)
   * Generates a warm, short conversational response via Google Gemini.
   */
  router.post('/chat', async (req, res) => {
    try {
      const { sessionId, message, language: rawLanguage, context: rawContext } = req.body || {};

      if (typeof sessionId !== 'string' || sessionId.length < 1 || sessionId.length > 128) {
        return res.status(400).json({ error: 'INVALID_SESSION' });
      }

      if (typeof message !== 'string' || !message.trim() || message.length > 2000) {
        return res.status(400).json({ error: 'INVALID_MESSAGE' });
      }

      const language = normalizeLanguage(rawLanguage);
      const { reply, emergencySuggested } = await generateChatReply({
        sessionId,
        message,
        language,
        context: rawContext,
      });

      console.log(`[chat] lang=${language} emergency=${emergencySuggested} status=200`);
      return res.json({ reply, emergencySuggested });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.code });
      }
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
        console.error('[chat] Gemini request timed out');
        return res.status(504).json({ error: 'REQUEST_TIMEOUT' });
      }
      console.error('[chat] Gemini error:', err?.status || err?.message || 'unknown');
      return res.status(502).json({ error: 'CHAT_FAILED' });
    }
  });

  /**
   * POST /speak (mounted at /api/speak)
   * Converts companion reply text to natural speech via ElevenLabs Text-to-Speech.
   */
  router.post('/speak', async (req, res) => {
    try {
      const { text, language: rawLanguage } = req.body || {};

      if (typeof text !== 'string' || !text.trim() || text.length > 1500) {
        return res.status(400).json({ error: 'INVALID_TEXT' });
      }

      const language = normalizeLanguage(rawLanguage);
      const audioBuffer = await synthesizeBuffer({ text, language });

      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'no-store');
      console.log(`[speak] lang=${language} status=200`);
      return res.send(audioBuffer);
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.code });
      }
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
        console.error('[speak] Request timed out');
        return res.status(504).json({ error: 'REQUEST_TIMEOUT' });
      }
      console.error('[speak] Unexpected error:', err?.message || 'unknown');
      return res.status(500).json({ error: 'SPEECH_FAILED' });
    }
  });

  /**
   * POST /voice-turn (mounted at /api/voice-turn)
   * Single-round-trip pipeline: STT -> Gemini -> TTS in one request.
   */
  router.post('/voice-turn', upload.single('audio'), async (req, res) => {
    const tStart = Date.now();
    const language = normalizeLanguage(req.body?.language);
    try {
      if (!req.file || req.file.size === 0) {
        return res.status(400).json({ error: 'AUDIO_REQUIRED' });
      }

      const sessionId = req.body?.sessionId;
      if (typeof sessionId !== 'string' || sessionId.length < 1 || sessionId.length > 128) {
        return res.status(400).json({ error: 'INVALID_SESSION' });
      }

      let parsedContext = null;
      if (typeof req.body?.context === 'string' && req.body.context.trim()) {
        try {
          parsedContext = JSON.parse(req.body.context);
        } catch {
          parsedContext = null;
        }
      }

      const tStt = Date.now();
      const transcript = await transcribeBuffer({
        buffer: req.file.buffer,
        mimetype: req.file.mimetype,
        language,
      });
      const sttMs = Date.now() - tStt;

      const tChat = Date.now();
      const { reply, emergencySuggested } = await generateChatReply({
        sessionId,
        message: transcript,
        language,
        context: parsedContext,
      });
      const chatMs = Date.now() - tChat;

      const tTts = Date.now();
      try {
        const audioBuffer = await synthesizeBuffer({ text: reply, language });
        const ttsMs = Date.now() - tTts;
        const totalMs = Date.now() - tStart;
        console.log(
          `[voice-turn] lang=${language} bytes=${req.file.size} stt=${sttMs}ms chat=${chatMs}ms tts=${ttsMs}ms total=${totalMs}ms status=200`
        );
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Emergency-Suggested', emergencySuggested ? 'true' : 'false');
        res.setHeader('X-Reply-Preview', encodeURIComponent(reply.slice(0, 500)));
        return res.send(audioBuffer);
      } catch {
        const totalMs = Date.now() - tStart;
        console.log(
          `[voice-turn] lang=${language} bytes=${req.file.size} stt=${sttMs}ms chat=${chatMs}ms tts=fallback total=${totalMs}ms status=200`
        );
        return res.json({ reply, emergencySuggested, ttsFallback: true });
      }
    } catch (err) {
      if (err instanceof HttpError) {
        if (err.status === 422) {
          console.log(
            `[voice-turn] lang=${language} bytes=${req.file?.size || 0} total=${Date.now() - tStart}ms status=422`
          );
        }
        return res.status(err.status).json({ error: err.code });
      }
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
        console.error('[voice-turn] Request timed out');
        return res.status(504).json({ error: 'REQUEST_TIMEOUT' });
      }
      console.error('[voice-turn] Unexpected error:', err?.status || err?.message || 'unknown');
      return res.status(502).json({ error: 'CHAT_FAILED' });
    }
  });

  /**
   * POST /session/clear (mounted at /api/session/clear)
   * Clears in-memory conversation history when the patient ends the session.
   */
  router.post('/session/clear', (req, res) => {
    const { sessionId } = req.body || {};
    if (typeof sessionId === 'string' && sessionId.length > 0) {
      clearSessionHistory(sessionId);
    }
    res.json({ cleared: true });
  });

  // Multer & validation error handler
  router.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ error: 'AUDIO_TOO_LARGE' });
      }
      return res.status(400).json({ error: 'INVALID_UPLOAD' });
    }
    if (err?.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('[server] Unhandled error:', err?.message || 'unknown');
    return res.status(500).json({ error: 'INTERNAL_ERROR' });
  });

  return router;
}

export function createApp({ fetchImpl = globalThis.fetch, genaiClientFactory } = {}) {
  const app = express();

  const allowedOrigin = process.env.ALLOWED_ORIGIN
    ? process.env.ALLOWED_ORIGIN.split(',').map((o) => o.trim())
    : ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:5174'];
  app.use(
    cors({
      origin: allowedOrigin,
      methods: ['GET', 'POST'],
      exposedHeaders: ['X-Emergency-Suggested', 'X-Reply-Preview'],
    })
  );

  app.use('/api', createCompanionRouter({ fetchImpl, genaiClientFactory }));

  // Top-level fallback error handler
  app.use((err, _req, res, _next) => {
    console.error('[server] Unhandled error:', err?.message || 'unknown');
    return res.status(500).json({ error: 'INTERNAL_ERROR' });
  });

  // Serve built frontend in production
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, '../dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}
