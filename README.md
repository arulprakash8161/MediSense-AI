# MediSense AI

A voice-first, zero-text healthcare accessibility application built for elderly and low-literacy patients, featuring modular integration adapters for independent hackathon teams.

## 1. Project Overview

MediSense AI provides four primary patient features from a neon-emerald zero-text home screen:
1. **Prescription Camera & Pharmacist Verification** (`/prescription` / `/pharmacist/verify`)
2. **Medication Learning Simulation** (`/simulation`)
3. **AI Voice Companion** (`/companion`)
4. **Emergency Calling** (`/emergency`)

Plus global **Automatic Medication Reminders**, **Zero-Text Medication History** (`/history`), **Profile** (`/profile`), and **Settings** (`/settings`).

## 2. Installation Instructions

Requires Node.js (v20+ recommended) and npm.

```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

## 3. Startup Commands

### Backend (Express API on `http://localhost:5000`)
```bash
cd backend
npm run dev
```

### Frontend (Vite + React on `http://localhost:5173`)
```bash
cd frontend
npm run dev
```

## 4. Environment Variables

Copy `.env.example` into `backend/.env` and `frontend/.env` as needed. Never commit `.env` files or expose backend keys (`GEMINI_API_KEY`, `ELEVENLABS_API_KEY`, `TWILIO_*`, `SUPABASE_SERVICE_ROLE_KEY`) to the frontend.

Key flags:
- `DATA_MODE=mock` (or `supabase` once connected)
- `VITE_DATA_MODE=mock`
- `ALLOW_MOCK_AUTH=true` (automatically disabled when `NODE_ENV=production`)
- `VITE_API_BASE_URL=http://localhost:5000/api`

## 5. Development Mock Test Accounts

| Role | Name | Phone | PIN | Language |
| --- | --- | --- | --- | --- |
| Patient | Meenakshi Sundaram | `+919840100001` | `1234` | Tamil (`ta`) |
| Patient | Ramanathan Iyer | `+919840200001` | `1234` | English (`en`) |
| Pharmacist | Dr. Priya Nair | `+919840300001` | `9999` | English (`en`) |

> **Warning:** Mock authentication is restricted to development mode (`NODE_ENV !== 'production'`). Replace with Supabase Authentication before production deployment.

## 6. Mock Data Configuration

Mock datasets live in `backend/mocks/` separated by entity:
- `patients.mock.js`
- `pharmacists.mock.js`
- `contacts.mock.js`
- `extractedPrescriptions.mock.js`
- `verifiedMedications.mock.js`
- `scheduledDoses.mock.js`
- `activeReminders.mock.js`
- `medicationHistory.mock.js`

`backend/repositories/dataRepository.js` checks `DATA_MODE`. If `DATA_MODE` is not `mock`, it refuses to silently fall back to mock data.

## 7. Current Implementation Status

- **Functional Now (Mock-Backed):**
  - Mock login, caregiver-assisted registration, Tamil/English language selection & persistence
  - Zero-text Home screen matching reference layout (2x2 glowing cards, emerald waves, heart logo, 3-icon bottom nav)
  - Emergency Calling module (`tel:` native dialer links, zero-text pictograms, voice guidance)
  - Automatic Medication Reminder Overlay (tablet, tonic, unsupported-route handling, multi-dose queue, retry handling)
  - Zero-text Medication History, Profile, and Settings (plus caregiver-assisted modal)
  - Pharmacist Prescription Verification Dashboard (null-preserving 17-field contract, unreadable/missing highlights, packaging photo registration)
  - Shared `audioManager` preventing overlapping speech between reminders, UI, Simulation, and Companion
- **Integration Placeholders (Waiting for External Modules):**
  - **Simulation Module:** `frontend/src/modules/simulation/SimulationPlaceholder.jsx` via `SimulationAdapter.jsx`
  - **AI Voice Companion:** `frontend/src/modules/companion/CompanionPlaceholder.jsx` via `CompanionAdapter.jsx` and `backend/routes/companionMount.js`
  - **Gemini Prescription Extraction:** Mocked at `POST /api/prescriptions/extract`
  - **Supabase Database & Scheduler:** Mocked via `dataRepository.js`
  - **Twilio WhatsApp Notifications:** Backend maintains authoritative `reminder_count` and `confirmation_status` for the external notification service (`reminder_count > 5`).
