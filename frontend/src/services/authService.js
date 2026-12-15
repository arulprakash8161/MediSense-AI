import { apiConfig, apiRequest } from './apiClient.js';

const ALLOW_MOCK_AUTH =
  apiConfig.dataMode === 'mock' &&
  import.meta.env.MODE !== 'production' &&
  (import.meta.env.VITE_ALLOW_MOCK_AUTH ?? 'false') === 'true';

/**
 * Authentication Service connected to real Supabase Auth via FastAPI /api/auth/*.
 */
export const authService = {
  isMockAuthAllowed() {
    return ALLOW_MOCK_AUTH;
  },

  async login({ role = 'patient', phone_number, identifier, email, password }) {
    return apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        role,
        phone_number,
        identifier,
        email,
        password,
      }),
    });
  },

  async registerPatient(payload) {
    return apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async authorizePharmacist(verificationCode = null) {
    return apiRequest('/auth/pharmacist-authorize', {
      method: 'POST',
      body: JSON.stringify(
        verificationCode ? { verification_code: verificationCode } : {}
      ),
    });
  },

  async getMe() {
    return apiRequest('/auth/me');
  },
};
