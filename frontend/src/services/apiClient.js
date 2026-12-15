const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';
const DATA_MODE = import.meta.env.VITE_DATA_MODE || 'supabase';

function getStoredAuthHeaders() {
  try {
    const raw = localStorage.getItem('medisense_session');
    if (!raw) return {};
    const session = JSON.parse(raw);
    const token = session?.access_token || session?.token;
    const headers = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  } catch {
    return {};
  }
}

/**
 * Central API client.
 * Never silently falls back to mock data if a real backend request fails.
 */
export async function apiRequest(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(!isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...getStoredAuthHeaders(),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    if (typeof data === 'object' && data !== null) {
      if (typeof data.detail === 'string') {
        message = data.detail;
      } else if (data.detail && typeof data.detail === 'object') {
        message = data.detail.message || JSON.stringify(data.detail);
      } else if (data.error) {
        message = data.error;
      }
    }
    const err = new Error(message);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const apiConfig = {
  apiBaseUrl: API_BASE_URL,
  dataMode: DATA_MODE,
};
