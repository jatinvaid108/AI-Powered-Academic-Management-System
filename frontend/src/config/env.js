const mockRequested = import.meta.env.VITE_ENABLE_MOCK_API === 'true';

if (import.meta.env.PROD && mockRequested) {
  throw new Error('Mock API mode is not permitted in production.');
}

export const appConfig = Object.freeze({
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || '/api',
  isMockMode: import.meta.env.DEV && mockRequested,
});
