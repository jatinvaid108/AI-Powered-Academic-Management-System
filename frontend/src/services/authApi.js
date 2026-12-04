import { apiRequest } from './apiClient.js';

export const authApi = {
  currentUser: () => apiRequest('/auth/me', { skipRefresh: true }),
  login: (credentials, signal) =>
    apiRequest('/auth/login', { method: 'POST', body: credentials, signal, skipRefresh: true }),
  logout: () => apiRequest('/auth/logout', { method: 'POST', skipRefresh: true }),
};
