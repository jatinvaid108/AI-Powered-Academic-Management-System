const mockRequested = import.meta.env.VITE_ENABLE_MOCK_API === 'true';

export function createAppConfig({ isProduction, isDevelopment, mockRequested, apiBaseUrl }) {
  if (isProduction && mockRequested) {
    throw new Error('Mock API mode is not permitted in production.');
  }
  return Object.freeze({
    apiBaseUrl: apiBaseUrl || '/api',
    isMockMode: isDevelopment && mockRequested,
  });
}

export const appConfig = createAppConfig({
  isProduction: import.meta.env.PROD,
  isDevelopment: import.meta.env.DEV,
  mockRequested,
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL,
});
