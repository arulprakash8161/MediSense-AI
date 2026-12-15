import { Router } from 'express';
import { env } from '../config/env.js';

const router = Router();

router.get('/status', (_req, res) => {
  res.json({
    integrated: true,
    module: 'ai-voice-companion',
    geminiConfigured: env.integrations.geminiConfigured,
    elevenLabsConfigured: env.integrations.elevenLabsConfigured,
    endpoints: [
      '/api/transcribe',
      '/api/chat',
      '/api/speak',
      '/api/voice-turn',
      '/api/session/clear',
    ],
  });
});

export default router;
