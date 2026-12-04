import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config/env.js';

const valid = { NODE_ENV: 'test', APP_ENV: 'test', APP_ORIGIN: 'http://localhost:5173', MONGODB_URI: 'mongodb://localhost/test', JWT_SECRET: 'x'.repeat(32) };
describe('configuration', () => {
  it('accepts valid configuration with AI disabled', () => expect(loadConfig(valid).AI_PROVIDER).toBe('disabled'));
  it('names invalid variables without exposing their values', () => {
    expect(() => loadConfig({ ...valid, MONGODB_URI: 'secret-invalid', JWT_SECRET: '' })).toThrow('MONGODB_URI, JWT_SECRET');
    try { loadConfig({ ...valid, MONGODB_URI: 'secret-invalid' }); } catch (error) { expect(error.message).not.toContain('secret-invalid'); }
  });
  it('rejects unapproved external providers and API keys in mock mode', () => {
    expect(() => loadConfig({ ...valid, AI_PROVIDER: 'external' })).toThrow('AI_PROVIDER');
    expect(() => loadConfig({ ...valid, AI_PROVIDER: 'mock', AI_API_KEY: 'not-used' })).toThrow('AI_API_KEY');
  });
  it('accepts only an explicit validated insight policy', () => {
    expect(loadConfig({ ...valid, AI_INSIGHT_POLICY_JSON: '{"version":"synthetic-v1","rules":{"attendanceRateBelow":75,"minimumMarkedDays":10}}' }).AI_INSIGHT_POLICY_JSON).toMatchObject({ version: 'synthetic-v1' });
    expect(() => loadConfig({ ...valid, AI_INSIGHT_POLICY_JSON: '{"rules":{}}' })).toThrow('AI_INSIGHT_POLICY_JSON');
  });
  it('requires complete SMTP settings only when SMTP delivery is selected', () => {
    expect(loadConfig({ ...valid, EMAIL_PROVIDER: 'disabled' }).EMAIL_PROVIDER).toBe('disabled');
    expect(loadConfig({ ...valid, EMAIL_PROVIDER: 'mock' }).EMAIL_PROVIDER).toBe('mock');
    expect(() => loadConfig({ ...valid, EMAIL_PROVIDER: 'smtp' })).toThrow('SMTP_HOST');
    const smtp = loadConfig({ ...valid, EMAIL_PROVIDER: 'smtp', SMTP_HOST: 'smtp.gmail.com', SMTP_PORT: '465', SMTP_SECURE: 'true', SMTP_USER: 'private@example.com', SMTP_PASS: 'private', EMAIL_FROM_NAME: 'Classwise', EMAIL_FROM_ADDRESS: 'private@example.com' });
    expect(smtp).toMatchObject({ EMAIL_PROVIDER: 'smtp', SMTP_PORT: 465, SMTP_SECURE: true });
    try { loadConfig({ ...valid, EMAIL_PROVIDER: 'smtp', SMTP_HOST: 'smtp.gmail.com', SMTP_PORT: '465', SMTP_SECURE: 'true', SMTP_USER: '', SMTP_PASS: '', EMAIL_FROM_NAME: 'Classwise', EMAIL_FROM_ADDRESS: 'bad' }); } catch (error) { expect(error.message).not.toContain('private'); }
  });
});
