import { loadConfig } from '../src/config/env.js';
import { createEmailDelivery } from '../src/modules/auth/emailDelivery.js';

try {
  const config = loadConfig();
  if (config.EMAIL_PROVIDER !== 'gmail') throw new Error('Set EMAIL_PROVIDER=gmail before running this check.');
  await createEmailDelivery(config).checkConnection();
  console.log('Gmail OAuth connectivity verified. No email was sent.');
} catch {
  console.error('Gmail connectivity check failed. Check private backend configuration and OAuth consent settings.');
  process.exitCode = 1;
}
