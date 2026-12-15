import { patientService } from '../services/patientService.js';

export const patientController = {
  getProfile(req, res, next) {
    try {
      const patient = patientService.getPatientById(req.params.id);
      res.json({ patient });
    } catch (err) {
      next(err);
    }
  },

  getContacts(req, res, next) {
    try {
      const contacts = patientService.getContacts(req.params.id);
      res.json({ contacts });
    } catch (err) {
      next(err);
    }
  },

  updatePreferences(req, res, next) {
    try {
      const patient = patientService.updatePreferences(req.params.id, req.body || {});
      res.json({ patient });
    } catch (err) {
      next(err);
    }
  },
};
