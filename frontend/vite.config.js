import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // AI Voice Companion endpoints -> Node.js Express server (port 5000)
      '/api/transcribe': { target: 'http://localhost:5000', changeOrigin: true },
      '/api/chat': { target: 'http://localhost:5000', changeOrigin: true },
      '/api/speak': { target: 'http://localhost:5000', changeOrigin: true },
      '/api/voice-turn': { target: 'http://localhost:5000', changeOrigin: true },
      '/api/session': { target: 'http://localhost:5000', changeOrigin: true },
      '/api/companion': { target: 'http://localhost:5000', changeOrigin: true },
      // Auth, Supabase patients, Gemini prescription extraction, scheduling, reminders -> FastAPI (port 8000)
      '/api': { target: 'http://localhost:8000', changeOrigin: true },
    },
  },
});
