import { Router } from 'express';
import { patientController } from '../controllers/patientController.js';
import { prescriptionController } from '../controllers/prescriptionController.js';
import { reminderController } from '../controllers/reminderController.js';

const router = Router();

router.get('/:id', patientController.getProfile);
router.get('/:id/contacts', patientController.getContacts);
router.patch('/:id/preferences', patientController.updatePreferences);
router.get('/:id/prescriptions', prescriptionController.listByPatient);
router.get('/:id/reminders', reminderController.getReminders);
router.get('/:id/history', reminderController.getHistory);

export default router;
