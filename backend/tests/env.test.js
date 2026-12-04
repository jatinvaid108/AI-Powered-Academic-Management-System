import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config/env.js';

const valid = { NODE_ENV: 'test', APP_ENV: 'test', APP_ORIGIN: 'http://localhost:5173', MONGODB_URI: 'mongodb://localhost/test', JWT_SECRET: 'x'.repeat(32) };
describe('configuration', () => {
  it('accepts valid configuration with AI disabled', () => expect(loadConfig(valid).AI_PROVIDER).toBe('disabled'));
  it('names invalid variables without exposing their values', () => {
    expect(() => loadConfig({ ...valid, MONGODB_URI: 'secret-invalid', JWT_SECRET: '' })).toThrow('MONGODB_URI, JWT_SECRET');
    try { loadConfig({ ...valid, MONGODB_URI: 'secret-invalid' }); } catch (error) { expect(error.message).not.toContain('secret-invalid'); }
  });
  it('requires provider configuration when external AI is enabled', () => expect(() => loadConfig({ ...valid, AI_PROVIDER: 'external' })).toThrow('AI_MODEL, AI_API_KEY'));
});
