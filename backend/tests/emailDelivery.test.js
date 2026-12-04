import { describe, expect, it, vi } from 'vitest';
import { createEmailDelivery } from '../src/modules/auth/emailDelivery.js';
import { activationEmail, passwordResetEmail } from '../src/modules/auth/emailTemplates.js';

const config = {
  EMAIL_PROVIDER: 'smtp', SMTP_HOST: 'smtp.gmail.com', SMTP_PORT: 465, SMTP_SECURE: true,
  SMTP_USER: 'smtp-user', SMTP_PASS: 'smtp-pass', SMTP_TIMEOUT_MS: 10000,
  EMAIL_FROM_NAME: 'Classwise', EMAIL_FROM_ADDRESS: 'classwise@example.invalid', APP_ORIGIN: 'https://classwise.example',
};
const user = { name: '<Admin>', email: 'admin@example.invalid', role: 'SCHOOL_ADMIN' };

describe('transactional email delivery', () => {
  it('keeps disabled and mock modes non-delivering', async () => {
    for (const mode of ['disabled', 'mock']) {
      const delivery = createEmailDelivery({ ...config, EMAIL_PROVIDER: mode }, { transportFactory: () => { throw new Error('must not create SMTP transport'); } });
      expect(await delivery.sendActivation({ user, token: 'secret-token', expiresAt: new Date() })).toEqual({ delivered: false, mode });
    }
  });

  it('sends activation and recovery links through the provider interface', async () => {
    const sendMail = vi.fn().mockResolvedValue({ messageId: 'smtp-id' });
    const transportFactory = vi.fn(() => ({ sendMail }));
    const delivery = createEmailDelivery(config, { transportFactory });
    expect(transportFactory).toHaveBeenCalledWith(config);
    expect(await delivery.sendActivation({ user, token: 'activation-token', expiresAt: new Date('2026-12-12T00:00:00Z') })).toEqual({ delivered: true, mode: 'smtp' });
    expect(await delivery.sendPasswordReset({ user, token: 'reset-token', expiresAt: new Date('2026-12-05T01:00:00Z') })).toEqual({ delivered: true, mode: 'smtp' });
    const [activation, recovery] = sendMail.mock.calls.map(([message]) => message);
    expect(activation.to).toBe(user.email);
    expect(activation.from).toContain('Classwise');
    expect(new URL(activation.text.match(/https:\/\/\S+/)[0]).pathname).toBe('/activate');
    expect(activation.text).toContain('activation-token');
    expect(recovery.text).toContain('/reset-password?token=reset-token');
    expect(activation.html).toContain('&lt;Admin&gt;');
    expect(activation).toHaveProperty('text');
    expect(activation).toHaveProperty('html');
    expect(sendMail.mock.calls[0][0].html).not.toContain('<Admin>');
  });

  it('converts SMTP errors and timeouts into a safe unsuccessful result', async () => {
    const delivery = createEmailDelivery(config, { transportFactory: () => ({ sendMail: vi.fn().mockRejectedValue(new Error('secret-token smtp diagnostic')) }) });
    await expect(delivery.sendActivation({ user, token: 'secret-token', expiresAt: new Date() })).resolves.toEqual({ delivered: false, mode: 'smtp' });
  });

  it('renders escaped, branded plain text and HTML templates', () => {
    const message = activationEmail({ user, url: 'https://classwise.example/activate?token=a%26b', expiresAt: new Date('2026-12-12T00:00:00Z') });
    expect(message.subject).toMatch(/Classwise/);
    expect(message.text).toContain('Activate account');
    expect(message.html).toContain('Classwise');
    expect(message.html).toContain('a%26b');
    expect(passwordResetEmail({ user, url: 'https://classwise.example/reset-password?token=x', expiresAt: new Date() }).text).toContain('only be used once');
  });
});
