import { authService } from '../services/authService.js';

export const authController = {
  login(req, res, next) {
    try {
      const result = authService.login(req.body || {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  register(req, res, next) {
    try {
      const result = authService.registerPatient(req.body || {});
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },
};
