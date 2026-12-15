import { Router } from 'express';
import { reminderController } from '../controllers/reminderController.js';

const router = Router();

router.post('/:doseId/confirm', reminderController.confirmDose);

export default router;
