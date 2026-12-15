import { env } from '../config/env.js';
import { dataRepository } from '../repositories/dataRepository.js';

function sanitizeUser(user) {
  if (!user) return null;
  const { mock_pin, ...safeUser } = user;
  return safeUser;
}

export const authService = {
  login({ role, phone, pin }) {
    if (!env.allowMockAuth) {
      const error = new Error(
        'Mock authentication is disabled in production mode. Connect Supabase Auth.'
      );
      error.statusCode = 403;
      throw error;
    }

    if (!phone || !pin) {
      const error = new Error('Phone number and PIN are required.');
      error.statusCode = 400;
      throw error;
    }

    const user = dataRepository.findUserByCredentials({
      role: role === 'pharmacist' ? 'pharmacist' : 'patient',
      phone: String(phone).trim(),
      pin: String(pin).trim(),
    });

    if (!user) {
      const error = new Error('Invalid mock credentials.');
      error.statusCode = 401;
      throw error;
    }

    const safeUser = sanitizeUser(user);
    return {
      auth_mode: 'mock',
      warning: 'Development-only mock authentication. Do not use in production.',
      token: `mock-token-${safeUser.role}-${safeUser.id}`,
      user: safeUser,
    };
  },

  registerPatient(payload) {
    if (!env.allowMockAuth) {
      const error = new Error(
        'Mock registration is disabled in production mode. Connect Supabase Auth.'
      );
      error.statusCode = 403;
      throw error;
    }

    const required = ['name', 'age', 'phone', 'preferred_language', 'caregiver_name', 'caregiver_phone'];
    for (const field of required) {
      if (!payload[field]) {
        const error = new Error(`Missing required field: ${field}`);
        error.statusCode = 400;
        throw error;
      }
    }

    const created = dataRepository.createPatient(payload);
    const safeUser = sanitizeUser(created);
    return {
      auth_mode: 'mock',
      warning: 'Development-only mock registration. Do not use in production.',
      token: `mock-token-patient-${safeUser.id}`,
      user: safeUser,
    };
  },
};
