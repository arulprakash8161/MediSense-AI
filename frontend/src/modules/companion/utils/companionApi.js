/**
 * Frontend API client for the MediSense AI Companion backend.
 * Never exposes API keys or logs patient conversation content.
 */

export class CompanionApiError extends Error {
  constructor(code, status = 0) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

function isNetworkFailure(err) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  return err instanceof TypeError;
}

function getFilenameForBlob(blob) {
  const mime = (blob?.type || '').toLowerCase();
  if (mime.includes('mp4') || mime.includes('m4a')) return 'recording.mp4';
  if (mime.includes('ogg')) return 'recording.ogg';
  if (mime.includes('wav')) return 'recording.wav';
  if (mime.includes('mpeg') || mime.includes('mp3')) return 'recording.mp3';
  return 'recording.webm';
}

export async function transcribeAudio({ audioBlob, language, apiBaseUrl = '', signal }) {
  try {
    const formData = new FormData();
    formData.append('audio', audioBlob, getFilenameForBlob(audioBlob));
    formData.append('language', language);

    const res = await fetch(`${apiBaseUrl}/api/transcribe`, {
      method: 'POST',
      body: formData,
      signal,
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new CompanionApiError(payload.error || 'TRANSCRIPTION_FAILED', res.status);
    }

    const data = await res.json();
    return data.text;
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    if (err instanceof CompanionApiError) throw err;
    if (isNetworkFailure(err)) throw new CompanionApiError('OFFLINE', 0);
    throw new CompanionApiError('TRANSCRIPTION_FAILED', 0);
  }
}

export async function sendChatTurn({
  sessionId,
  message,
  language,
  context,
  apiBaseUrl = '',
  signal,
}) {
  try {
    const body = { sessionId, message, language };
    if (context && typeof context === 'object') {
      body.context = context;
    }

    const res = await fetch(`${apiBaseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new CompanionApiError(payload.error || 'CHAT_FAILED', res.status);
    }

    const data = await res.json();
    return {
      reply: data.reply,
      emergencySuggested: Boolean(data.emergencySuggested),
    };
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    if (err instanceof CompanionApiError) throw err;
    if (isNetworkFailure(err)) throw new CompanionApiError('OFFLINE', 0);
    throw new CompanionApiError('CHAT_FAILED', 0);
  }
}

export async function sendChatMessage(options) {
  const { reply } = await sendChatTurn(options);
  return reply;
}

export async function synthesizeSpeech({ text, language, apiBaseUrl = '', signal }) {
  try {
    const res = await fetch(`${apiBaseUrl}/api/speak`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language }),
      signal,
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new CompanionApiError(payload.error || 'SPEECH_FAILED', res.status);
    }

    return await res.blob();
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    if (err instanceof CompanionApiError) throw err;
    if (isNetworkFailure(err)) throw new CompanionApiError('OFFLINE', 0);
    throw new CompanionApiError('SPEECH_FAILED', 0);
  }
}

export async function sendVoiceTurn({
  audioBlob,
  sessionId,
  language,
  context,
  apiBaseUrl = '',
  signal,
}) {
  try {
    const formData = new FormData();
    formData.append('audio', audioBlob, getFilenameForBlob(audioBlob));
    formData.append('sessionId', sessionId);
    formData.append('language', language);
    if (context && typeof context === 'object') {
      formData.append('context', JSON.stringify(context));
    }

    const res = await fetch(`${apiBaseUrl}/api/voice-turn`, {
      method: 'POST',
      body: formData,
      signal,
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new CompanionApiError(payload.error || 'CHAT_FAILED', res.status);
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('application/json')) {
      const data = await res.json();
      return {
        audioBlob: null,
        replyText: data.reply || '',
        emergencySuggested: Boolean(data.emergencySuggested),
        ttsFallback: Boolean(data.ttsFallback),
      };
    }

    const emergencySuggested = res.headers.get('x-emergency-suggested') === 'true';
    const rawPreview = res.headers.get('x-reply-preview') || '';
    let replyText = '';
    if (rawPreview) {
      try {
        replyText = decodeURIComponent(rawPreview);
      } catch {
        replyText = rawPreview;
      }
    }

    return {
      audioBlob: await res.blob(),
      replyText,
      emergencySuggested,
      ttsFallback: false,
    };
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    if (err instanceof CompanionApiError) throw err;
    if (isNetworkFailure(err)) throw new CompanionApiError('OFFLINE', 0);
    throw new CompanionApiError('CHAT_FAILED', 0);
  }
}

export function clearSession({ sessionId, apiBaseUrl = '' }) {
  fetch(`${apiBaseUrl}/api/session/clear`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId }),
    keepalive: true,
  }).catch(() => {});
}
