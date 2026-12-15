import { prescriptionService } from '../services/prescriptionService.js';

export const prescriptionController = {
  extract(req, res, next) {
    try {
      const imageUrl = req.file
        ? `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`
        : req.body?.imageUrl;
      const result = prescriptionService.extractMockPrescription({
        imageUrl,
        patientId: req.body?.patient_id,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  approve(req, res, next) {
    try {
      const result = prescriptionService.approvePrescription({
        pharmacistId: req.authUser.id,
        payload: req.body || {},
      });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },

  listByPatient(req, res, next) {
    try {
      const prescriptions = prescriptionService.getPatientPrescriptions(req.params.id);
      res.json({ prescriptions });
    } catch (err) {
      next(err);
    }
  },
};
