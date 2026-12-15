import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { attachAuthContext } from './middleware/authMiddleware.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import patientRoutes from './routes/patientRoutes.js';
import prescriptionRoutes from './routes/prescriptionRoutes.js';
import reminderRoutes from './routes/reminderRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import companionMount from './routes/companionMount.js';
import { createCompanionRouter } from './companion/app.js';

const app = express();

app.use(
  cors({
    origin: env.corsOrigin,
    credentials: true,
    exposedHeaders: ['X-Emergency-Suggested', 'X-Reply-Preview'],
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(attachAuthContext);

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/prescriptions', prescriptionRoutes);
app.use('/api/reminders', reminderRoutes);

// Mount integrated AI Voice Companion API routes (/api/transcribe, /api/chat, /api/speak, /api/voice-turn, /api/session/clear)
app.use('/api/companion', companionMount);
app.use('/api', createCompanionRouter());

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(env.port, () => {
  console.log(
    `MediSense AI backend running on http://localhost:${env.port} (DATA_MODE=${env.dataMode}, ALLOW_MOCK_AUTH=${env.allowMockAuth})`
  );
});
