import { env } from '../config/env.js';

export const healthController = {
  check(_req, res) {
    res.json({
      status: 'ok',
      service: 'medisense-ai-backend',
      environment: env.nodeEnv,
      data_mode: env.dataMode,
      allow_mock_auth: env.allowMockAuth,
      integrations: env.integrations,
      timestamp: new Date().toISOString(),
    });
  },
};
