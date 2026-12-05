import { describe, expect, it } from 'vitest';
import { appConfig } from '../config/env.js';

describe('mock API isolation', () => {
  it('is disabled unless a development environment explicitly enables it', () => {
    expect(appConfig.isMockMode).toBe(false);
  });
});
