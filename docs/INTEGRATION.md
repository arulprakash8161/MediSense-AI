# MediSense AI — Module Integration Guide

This guide explains how teammates integrate independently developed modules into the central MediSense AI application without duplicating routers, auth systems, or backend endpoints.

---

## 1. Importing the Existing Simulation Project

1. Inspect the teammate's `package.json` and install any missing dependencies in `frontend/package.json`.
2. Copy the simulation source folder into `frontend/src/modules/simulation/` (preserving all images and Tamil/English audio assets in `frontend/public/audio/` or `frontend/public/images/`).
3. Remove any duplicate `BrowserRouter`, `createRoot`, or conflicting global `index.css` resets from the imported module.
4. Update `frontend/src/adapters/SimulationAdapter.jsx`:
   - Replace `SimulationPlaceholder` with the imported root component.
   - Pass the required integration props:
     ```jsx
     <ImportedSimulation
       language={language}
       onBack={handleBack}
       onHome={handleHome}
       onComplete={handleComplete}
     />
     ```
   - Ensure the imported component skips its standalone language selector when `language` is supplied and invokes `onComplete()` after finishing lesson 8 so the user returns to `/home`.
5. Register any simulation audio playback with `audioManager.stopNonReminderAudio()` on navigation/reminder arrival.

---

## 2. Importing the Existing AI Voice Companion Project

1. Inspect the teammate's frontend & backend `package.json` and merge required dependencies.
2. **Backend:**
   - Do NOT spin up a second Express server.
   - Copy the companion's Gemini + ElevenLabs router into `backend/routes/` and mount it inside `backend/server.js` at `/api/companion` (replacing `companionMount.js`).
   - Place `GEMINI_API_KEY`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID_EN`, and `ELEVENLABS_VOICE_ID_TA` in `backend/.env` ONLY.
3. **Frontend:**
   - Copy the companion UI into `frontend/src/modules/companion/` without duplicate routers or auth wrappers.
   - Update `frontend/src/adapters/CompanionAdapter.jsx` to render the imported component with `{ language, onBack, onHome }`.
   - Hook microphone cleanup and audio pause into `audioManager.registerMicStopper(stopMicFn)` and `audioManager.registerCompanionInterrupter(pauseAudioFn)` so medication reminders interrupt the companion cleanly.
4. Test the full speech-to-text -> Gemini -> ElevenLabs pipeline after importing.

---

## 3. Connecting Prescription Extraction (Gemini)

- Endpoint: `POST /api/prescriptions/extract` (protected by `requireRole('pharmacist')`).
- Replace `prescriptionService.extractMockPrescription()` in `backend/services/prescriptionService.js` with the Gemini extraction service call.
- Ensure the response adheres strictly to the 17-field contract in `docs/API_CONTRACTS.md`, preserving `null` values, `unreadable_fields`, `missing_fields`, and `field_review_metadata` without guessing dosages or timings.

---

## 4. Connecting the Supabase Backend

1. Replace mock methods in `backend/repositories/dataRepository.js` with a Supabase adapter module when `DATA_MODE=supabase`.
2. Do not silently fall back to mock data if Supabase fails.
3. Replace mock authentication in `backend/services/authService.js` and `frontend/src/services/authService.js` with Supabase Auth JWT verification in `backend/middleware/authMiddleware.js`.
4. Set `ALLOW_MOCK_AUTH=false` and `NODE_ENV=production` in production environments.

---

## 5. Receiving Real Medication Reminder Events & Confirming Doses

- **Initial Fetch / Reconnect:** `AppContext.jsx` calls `GET /api/patients/:id/reminders` on login/mount.
- **Realtime Events:** Subscribe to Supabase Realtime `scheduled_doses` / due-dose events inside `AppContext.jsx` and push payloads matching the Reminder Integration Data Contract (`docs/API_CONTRACTS.md`) into `reminderQueue`.
- **Dose Confirmation:** `ReminderOverlay.jsx` calls `POST /api/reminders/:doseId/confirm`, waits for HTTP 200, stops reminder audio, clears that `dose_id` from `reminderQueue`, and records `confirmation_source: 'patient_reported'`.

---

## 6. Connecting the Twilio WhatsApp Notification Module

- The backend maintains `reminder_count` and `confirmation_status` (`pending` | `unconfirmed` | `confirmed`) as the single source of truth.
- The external Twilio service monitors doses where `reminder_count > 5` and `confirmation_status !== 'confirmed'`, and sends WhatsApp alerts to the patient's registered `caregiver_phone`.
- Never implement a duplicate reminder counter or Twilio trigger in the frontend.

---

## 7. Integration Checklist

- [ ] Simulation module imported into `src/modules/simulation/` and wired in `SimulationAdapter.jsx`
- [ ] Simulation language selector skipped; `onComplete` routes to `/home`
- [ ] AI Companion frontend wired in `CompanionAdapter.jsx` with `audioManager` mic/audio interrupt hooks
- [ ] AI Companion backend routes mounted on `/api/companion` with keys in `backend/.env` only
- [ ] Gemini prescription extraction connected at `POST /api/prescriptions/extract`
- [ ] Supabase repositories & Auth connected with `DATA_MODE=supabase` and `ALLOW_MOCK_AUTH=false`
- [ ] Supabase Realtime reminder events pushed into `AppContext` `reminderQueue`
- [ ] Twilio WhatsApp service connected to backend `reminder_count > 5` state
