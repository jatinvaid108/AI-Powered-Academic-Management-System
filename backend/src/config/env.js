import { z } from 'zod';
import { loadInsightPolicy } from '../modules/insights/insightPolicy.js';
import { loadAcademicPolicy } from '../modules/academic/academicPolicy.js';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  APP_ENV: z.enum(['development', 'test', 'demo']),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  APP_ORIGIN: z.string().refine((value) => {
    try {
      const url = new URL(value);
      return ['http:', 'https:'].includes(url.protocol) && url.origin === value;
    } catch { return false; }
  }),
  MONGODB_URI: z.string().min(1).regex(/^mongodb(?:\+srv)?:\/\//),
  JWT_SECRET: z.string().min(32),
  JWT_ISSUER: z.string().min(1).max(120).default('classwise-api'),
  JWT_AUDIENCE: z.string().min(1).max(120).default('classwise-web'),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().refine((value) => value === 900, 'Must be 900 seconds').default(900),
  REFRESH_SESSION_TTL_DAYS: z.coerce.number().int().refine((value) => value === 7, 'Must be 7 days').default(7),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  EMAIL_PROVIDER: z.enum(['disabled', 'mock', 'smtp']).optional(),
  EMAIL_DELIVERY_MODE: z.enum(['disabled', 'mock']).optional(),
  SMTP_HOST: z.string().min(1).max(255).optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  SMTP_SECURE: z.enum(['true', 'false']).optional().transform((value) => value === 'true'),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASS: z.string().min(1).optional(),
  SMTP_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(10000),
  EMAIL_FROM_NAME: z.string().min(1).max(100).optional(),
  EMAIL_FROM_ADDRESS: z.string().email().optional(),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  ACADEMIC_POLICY_JSON: z.string().max(4000).optional().transform((value, context) => {
    try { return loadAcademicPolicy(value); } catch (error) { context.addIssue({ code: 'custom', message: error.message }); return z.NEVER; }
  }),
  AI_PROVIDER: z.enum(['disabled', 'mock', 'gemini']).default('disabled'),
  AI_MODEL: z.string().regex(/^[a-z0-9.-]+$/).max(120).optional(),
  AI_API_KEY: z.string().optional(),
  AI_TIMEOUT_MS: z.coerce.number().int().min(250).max(10_000).default(2500),
  AI_MAX_OUTPUT_CHARS: z.coerce.number().int().min(80).max(1000).default(500),
  AI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(32).max(512).default(160),
  AI_GENERATION_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).max(60).default(10),
  AI_INSIGHT_POLICY_JSON: z.string().max(2000).optional().transform((value, context) => {
    try { return loadInsightPolicy(value); } catch (error) { context.addIssue({ code: 'custom', message: error.message }); return z.NEVER; }
  }),
}).superRefine((value, context) => {
  const provider = value.EMAIL_PROVIDER ?? value.EMAIL_DELIVERY_MODE ?? 'disabled';
  if (value.EMAIL_PROVIDER && value.EMAIL_DELIVERY_MODE && value.EMAIL_PROVIDER !== value.EMAIL_DELIVERY_MODE && value.EMAIL_DELIVERY_MODE !== 'disabled') {
    context.addIssue({ code: 'custom', path: ['EMAIL_DELIVERY_MODE'], message: 'Conflicts with EMAIL_PROVIDER' });
  }
  if (provider === 'smtp') {
    for (const field of ['SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASS', 'EMAIL_FROM_NAME', 'EMAIL_FROM_ADDRESS']) {
      if (value[field] === undefined || value[field] === '') context.addIssue({ code: 'custom', path: [field], message: 'Required when SMTP email is enabled' });
    }
  }
  if (value.AI_PROVIDER === 'mock' && value.AI_API_KEY) context.addIssue({ code: 'custom', path: ['AI_API_KEY'], message: 'Mock mode does not use an API key' });
  if (value.AI_PROVIDER === 'gemini') {
    if (!value.AI_API_KEY) context.addIssue({ code: 'custom', path: ['AI_API_KEY'], message: 'Gemini requires an API key' });
    if (!value.AI_MODEL) context.addIssue({ code: 'custom', path: ['AI_MODEL'], message: 'Gemini requires a model' });
  }
});

export function loadConfig(env = process.env) {
  const result = schema.safeParse(env);
  if (!result.success) {
    const fields = [...new Set(result.error.issues.map((issue) => issue.path[0]))].join(', ');
    throw new Error(`Invalid or missing configuration: ${fields}`);
  }
  const config = result.data;
  config.EMAIL_PROVIDER = config.EMAIL_PROVIDER ?? config.EMAIL_DELIVERY_MODE ?? 'disabled';
  return config;
}
