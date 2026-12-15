import { Router } from 'express';
import multer from 'multer';
import { prescriptionController } from '../controllers/prescriptionController.js';
import { requireRole } from '../middleware/authMiddleware.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

// Only authenticated pharmacists may extract or approve prescriptions.
router.post(
  '/extract',
  requireRole('pharmacist'),
  upload.single('image'),
  prescriptionController.extract
);

router.post('/approve', requireRole('pharmacist'), prescriptionController.approve);

export default router;
