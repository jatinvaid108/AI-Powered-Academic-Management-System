import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { connectDatabase, databaseReady, disconnectDatabase } from './config/database.js';
import { createLogger } from './config/logger.js';
import { createMongoAuthRepository } from './modules/auth/auth.repository.js';
import { createAuthService } from './modules/auth/auth.service.js';
import { createEmailDelivery } from './modules/auth/emailDelivery.js';

let config;
try {
  config = loadConfig();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
const logger = createLogger(config.LOG_LEVEL);

try {
  await connectDatabase(config.MONGODB_URI);
} catch {
  logger.fatal('Database connection failed');
  process.exit(1);
}

const emailDelivery = createEmailDelivery(config.EMAIL_DELIVERY_MODE);
const authService = createAuthService({ repository: createMongoAuthRepository(), config, emailDelivery });
const app = createApp({ origin: config.APP_ORIGIN, logger, isDatabaseReady: databaseReady, authService, secureCookies: config.NODE_ENV === 'production', activationDelivery: emailDelivery, academicPolicy: config.ACADEMIC_POLICY_JSON, insightPolicy: config.AI_INSIGHT_POLICY_JSON, aiConfig: { provider: config.AI_PROVIDER, model: config.AI_MODEL, apiKey: config.AI_API_KEY, timeoutMs: config.AI_TIMEOUT_MS, maxOutputChars: config.AI_MAX_OUTPUT_CHARS, maxOutputTokens: config.AI_MAX_OUTPUT_TOKENS, generationLimit: config.AI_GENERATION_LIMIT_PER_MINUTE } });
const server = app.listen(config.PORT, '0.0.0.0', () => logger.info('Server listening'));
server.on('error', () => { logger.fatal('Server failed'); process.exit(1); });

let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  const deadline = setTimeout(() => { logger.error('Shutdown timed out'); process.exit(1); }, 10_000);
  deadline.unref();
  try {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await disconnectDatabase();
    clearTimeout(deadline);
    logger.info('Server stopped');
    process.exitCode = 0;
  } catch {
    logger.error('Shutdown failed');
    process.exitCode = 1;
  }
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
