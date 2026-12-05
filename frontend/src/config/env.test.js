import { describe, expect, it } from 'vitest';
import { createAppConfig } from './env.js';

describe('application environment safeguards', () => {
  it('rejects mock API mode in production', () => {
    expect(() =>
      createAppConfig({
        isProduction: true,
        isDevelopment: false,
        mockRequested: true,
      }),
    ).toThrow('Mock API mode is not permitted in production.');
  });

  it('enables mock API mode only during development', () => {
    expect(
      createAppConfig({ isProduction: false, isDevelopment: true, mockRequested: true }),
    ).toMatchObject({ isMockMode: true, apiBaseUrl: '/api' });
    expect(
      createAppConfig({ isProduction: false, isDevelopment: false, mockRequested: true }),
    ).toMatchObject({ isMockMode: false, apiBaseUrl: '/api' });
  });
});
