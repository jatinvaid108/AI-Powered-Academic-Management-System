import { apiRequest } from './apiClient.js';

export const authApi = {
  currentUser: () => apiRequest('/auth/me'),
  activate: (body) => apiRequest('/auth/activate', { method: 'POST', body, skipRefresh: true }),
  forgotPassword: (body) =>
    apiRequest('/auth/forgot-password', { method: 'POST', body, skipRefresh: true }),
  resetPassword: (body) =>
    apiRequest('/auth/reset-password', { method: 'POST', body, skipRefresh: true }),
  changePassword: (body) => apiRequest('/auth/change-password', { method: 'POST', body }),
  login: (credentials, signal) =>
    apiRequest('/auth/login', { method: 'POST', body: credentials, signal, skipRefresh: true }),
  logout: () => apiRequest('/auth/logout', { method: 'POST', skipRefresh: true }),
};
