import { apiRequest } from './apiClient.js';

export async function registerUser(credentials) {
  return apiRequest('/auth/register', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
}

export async function loginUser(credentials) {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
}

export async function fetchCurrentUser() {
  const data = await apiRequest('/auth/me');
  return data.user;
}
