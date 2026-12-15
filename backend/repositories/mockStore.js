import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mockPatients } from '../mocks/patients.mock.js';
import { mockPharmacists } from '../mocks/pharmacists.mock.js';
import { mockEmergencyContacts } from '../mocks/contacts.mock.js';
import { mockExtractedPrescription } from '../mocks/extractedPrescriptions.mock.js';
import { mockVerifiedMedications } from '../mocks/verifiedMedications.mock.js';
import { mockScheduledDoses } from '../mocks/scheduledDoses.mock.js';
import { mockActiveReminders } from '../mocks/activeReminders.mock.js';
import { mockMedicationHistory } from '../mocks/medicationHistory.mock.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STATE_FILE = path.resolve(__dirname, '../mocks/.mock-state.json');

const clone = (value) => JSON.parse(JSON.stringify(value));

function loadInitialStore() {
  const defaults = {
    patients: clone(mockPatients),
    pharmacists: clone(mockPharmacists),
    contacts: clone(mockEmergencyContacts),
    extractedTemplates: [clone(mockExtractedPrescription)],
    prescriptions: clone(mockVerifiedMedications),
    scheduledDoses: clone(mockScheduledDoses),
    activeReminders: clone(mockActiveReminders),
    history: clone(mockMedicationHistory),
  };

  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      return {
        ...defaults,
        ...parsed,
        pharmacists: defaults.pharmacists,
        extractedTemplates: defaults.extractedTemplates,
      };
    }
  } catch (err) {
    console.warn('Could not read persisted mock state, using defaults:', err.message);
  }

  return defaults;
}

export const mockStore = loadInitialStore();

export function persistMockStore() {
  try {
    fs.writeFileSync(
      STATE_FILE,
      JSON.stringify(
        {
          patients: mockStore.patients,
          contacts: mockStore.contacts,
          prescriptions: mockStore.prescriptions,
          scheduledDoses: mockStore.scheduledDoses,
          activeReminders: mockStore.activeReminders,
          history: mockStore.history,
        },
        null,
        2
      ),
      'utf8'
    );
  } catch (err) {
    console.warn('Failed to persist mock state:', err.message);
  }
}
