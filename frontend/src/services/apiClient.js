const DEFAULT_API_BASE_URL = import.meta.env.PROD
  ? 'https://movie-tickets-1.onrender.com/api'
  : 'http://localhost:5000/api';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL;

export const TOKEN_STORAGE_KEY = 'stagepass_token';
export const USER_STORAGE_KEY = 'stagepass_user';

export class ApiClientError extends Error {
  constructor(message, status, errors = []) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.errors = errors;
  }
}

export async function apiRequest(path, options = {}) {
  const token = window.localStorage.getItem(TOKEN_STORAGE_KEY);
  const isFormData =
    typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = { ...(isFormData ? {} : { 'Content-Type': 'application/json' }), ...(options.headers || {}) };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const firstDetail = payload?.errors?.[0]?.message;
    const message =
      firstDetail && payload?.message === 'Validation failed'
        ? firstDetail
        : payload?.message || `Request failed (${response.status})`;
    throw new ApiClientError(message, response.status, payload?.errors || []);
  }

  return payload?.data ?? payload;
}
