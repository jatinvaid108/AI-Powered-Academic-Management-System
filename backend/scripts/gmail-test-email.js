import { loadConfig } from '../src/config/env.js';
import { createGmailClient } from '../src/modules/auth/emailDelivery.js';

try {
  const config = loadConfig();
  const recipient = process.env.GMAIL_TEST_RECIPIENT;
  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) throw new Error('A valid GMAIL_TEST_RECIPIENT is required.');
  if (config.EMAIL_PROVIDER !== 'gmail') throw new Error('Set EMAIL_PROVIDER=gmail before sending a test message.');
  const result = await createGmailClient(config).send({
    to: recipient,
    subject: 'Classwise Gmail API test',
    text: 'This is a synthetic Gmail API connectivity test. No account link or student data is included.',
    html: '<p>This is a synthetic Gmail API connectivity test. No account link or student data is included.</p>',
  });
  if (!result.accepted) throw new Error('Gmail did not accept the test message.');
  console.log('Gmail accepted the synthetic test message for processing; inbox delivery is not confirmed.');
} catch {
  console.error('Gmail test message failed or has an unknown outcome. Check private configuration and Gmail Sent before retrying.');
  process.exitCode = 1;
}
