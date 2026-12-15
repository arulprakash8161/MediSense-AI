import { reminderService } from '../services/reminderService.js';

export const reminderController = {
  getReminders(req, res, next) {
    try {
      const reminders = reminderService.getPendingReminders(req.params.id);
      res.json({ reminders });
    } catch (err) {
      next(err);
    }
  },

  confirmDose(req, res, next) {
    try {
      const result = reminderService.confirmDose(req.params.doseId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  getHistory(req, res, next) {
    try {
      const history = reminderService.getHistory(req.params.id);
      res.json({ history });
    } catch (err) {
      next(err);
    }
  },
};
