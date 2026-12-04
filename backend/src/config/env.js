import { z } from 'zod';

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
  EMAIL_DELIVERY_MODE: z.enum(['disabled', 'mock']).default('disabled'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  AI_PROVIDER: z.string().default('disabled'),
  AI_MODEL: z.string().optional(),
  AI_API_KEY: z.string().optional(),
}).superRefine((value, context) => {
  if (!['disabled', 'mock'].includes(value.AI_PROVIDER)) {
    for (const field of ['AI_MODEL', 'AI_API_KEY']) {
      if (!value[field]) context.addIssue({ code: 'custom', path: [field], message: 'Required when AI is enabled' });
    }
  }
});

export function loadConfig(env = process.env) {
  const result = schema.safeParse(env);
  if (!result.success) {
    const fields = [...new Set(result.error.issues.map((issue) => issue.path[0]))].join(', ');
    throw new Error(`Invalid or missing configuration: ${fields}`);
  }
  return result.data;
}
