import { appConfig } from '../config/env.js';
import { mockRequest } from '../mocks/mockApi.js';

export class ApiError extends Error {
  constructor({
    code = 'REQUEST_FAILED',
    message = 'Something went wrong. Please try again.',
    status = 0,
    details,
  }) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

let refreshPromise = null;

function csrfToken() {
  if (typeof document === 'undefined') return null;
  return document.cookie
    .split('; ')
    .find((item) => item.startsWith('cw_csrf='))
    ?.split('=')
    .slice(1)
    .join('=');
}

function isMutation(method) {
  return !['GET', 'HEAD', 'OPTIONS'].includes(method);
}

async function readPayload(response) {
  if (response.status === 204) return null;
  const contentType = response.headers?.get?.('content-type') || '';
  if (contentType.includes('application/json')) return response.json();
  return response.text();
}

function asApiError(status, payload) {
  const error = payload?.error;
  return new ApiError({
    status,
    code: error?.code || 'REQUEST_FAILED',
    message: error?.message || 'The request could not be completed.',
    details: error?.details,
  });
}

async function rawRequest(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers || {});
  headers.set('Accept', 'application/json');
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');
  if (isMutation(method) && options.includeCsrf !== false) {
    const token = csrfToken();
    if (token) headers.set('X-CSRF-Token', token);
  }

  if (appConfig.isMockMode) {
    return mockRequest(path, { ...options, method, headers });
  }

  const response = await fetch(`${appConfig.apiBaseUrl}${path}`, {
    ...options,
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    credentials: 'include',
  });
  const payload = await readPayload(response);
  if (!response.ok) throw asApiError(response.status, payload);
  return payload;
}

async function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = rawRequest('/auth/refresh', { method: 'POST', includeCsrf: false }).finally(
      () => {
        refreshPromise = null;
      },
    );
  }
  return refreshPromise;
}

export async function apiRequest(path, options = {}) {
  try {
    return await rawRequest(path, options);
  } catch (error) {
    const canRefresh =
      error instanceof ApiError &&
      error.status === 401 &&
      !options.skipRefresh &&
      !path.startsWith('/auth/');
    if (!canRefresh) throw error;
    try {
      await refreshSession();
      return await rawRequest(path, { ...options, skipRefresh: true });
    } catch {
      throw new ApiError({
        status: 401,
        code: 'SESSION_EXPIRED',
        message: 'Your session has expired. Please sign in again.',
      });
    }
  }
}
