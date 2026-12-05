import { describe, expect, it, vi } from 'vitest';
import { buildMimeMessage, createEmailDelivery } from '../src/modules/auth/emailDelivery.js';
import { activationEmail, passwordResetEmail } from '../src/modules/auth/emailTemplates.js';

const config = {
  EMAIL_PROVIDER: 'gmail', GMAIL_CLIENT_ID: 'client-id', GMAIL_CLIENT_SECRET: 'client-secret', GMAIL_REFRESH_TOKEN: 'refresh-token',
  EMAIL_TIMEOUT_MS: 10000, EMAIL_FROM_NAME: 'Classwise', EMAIL_FROM_ADDRESS: 'classwise@example.invalid', APP_ORIGIN: 'https://classwise.example',
};
const user = { name: '<Admin>', email: 'admin@example.invalid', role: 'SCHOOL_ADMIN' };
const response = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, async json() { return body; } });

describe('transactional email delivery', () => {
  it('keeps disabled and mock modes non-delivering', async () => {
    for (const mode of ['disabled', 'mock']) {
      const delivery = createEmailDelivery({ ...config, EMAIL_PROVIDER: mode });
      expect(await delivery.sendActivation({ user, token: 'secret-token', expiresAt: new Date() })).toEqual({ delivered: false, mode });
    }
  });

  it('builds UTF-8 multipart MIME and Gmail base64url payloads for activation and recovery', async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(response({ access_token: 'access-token', expires_in: 3600 }))
      .mockResolvedValueOnce(response({ id: 'gmail-message-id' }))
      .mockResolvedValueOnce(response({ id: 'gmail-message-id-2' }));
    const delivery = createEmailDelivery(config, { fetchImpl });
    const activation = await delivery.sendActivation({ user, token: 'activation-token', expiresAt: new Date('2026-12-12T00:00:00Z') });
    const reset = await delivery.sendPasswordReset({ user, token: 'reset-token', expiresAt: new Date('2026-12-05T01:00:00Z') });
    expect(activation).toEqual({ delivered: true, mode: 'gmail', deliveryStatus: 'accepted' });
    expect(reset).toEqual({ delivered: true, mode: 'gmail', deliveryStatus: 'accepted' });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    const tokenRequest = fetchImpl.mock.calls[0];
    expect(tokenRequest[0]).toBe('https://oauth2.googleapis.com/token');
    expect(String(tokenRequest[1].body)).toContain('scope=https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fgmail.send');
    const sendRequest = fetchImpl.mock.calls[1];
    expect(sendRequest[0]).toBe('https://gmail.googleapis.com/gmail/v1/users/me/messages/send');
    expect(sendRequest[1].headers.authorization).toBe('Bearer access-token');
    const raw = Buffer.from(JSON.parse(sendRequest[1].body).raw, 'base64url').toString('utf8');
    expect(raw).toContain('Content-Type: multipart/alternative');
    expect(raw).toContain('text/plain; charset=UTF-8');
    expect(raw).toContain('text/html; charset=UTF-8');
    const plainBody = raw.match(/Content-Transfer-Encoding: base64\r\n\r\n([\s\S]*?)\r\n--/)[1].replace(/\r\n/g, '');
    const decodedText = Buffer.from(plainBody, 'base64').toString('utf8');
    expect(decodedText).toContain('Activate account');
    expect(decodedText).toContain('/activate?token=activation-token');
    expect(raw).not.toContain('<Admin>');
    const resetRaw = Buffer.from(JSON.parse(fetchImpl.mock.calls[2][1].body).raw, 'base64url').toString('utf8');
    const resetPlain = resetRaw.match(/Content-Transfer-Encoding: base64\r\n\r\n([\s\S]*?)\r\n--/)[1].replace(/\r\n/g, '');
    expect(Buffer.from(resetPlain, 'base64').toString('utf8')).toContain('/reset-password?token=reset-token');
    expect(fetchImpl.mock.calls[1][1].signal).toBeDefined();
  });

  it('refreshes once for concurrent sends and reuses the cached access token', async () => {
    let resolveToken;
    const fetchImpl = vi.fn()
      .mockImplementationOnce(() => new Promise((resolve) => { resolveToken = resolve; }))
      .mockResolvedValueOnce(response({ id: 'one' }))
      .mockResolvedValueOnce(response({ id: 'two' }));
    const delivery = createEmailDelivery(config, { fetchImpl });
    const first = delivery.sendActivation({ user, token: 'one', expiresAt: new Date() });
    const second = delivery.sendPasswordReset({ user, token: 'two', expiresAt: new Date() });
    await vi.waitFor(() => expect(resolveToken).toBeDefined());
    resolveToken(response({ access_token: 'cached-token', expires_in: 3600 }));
    await Promise.all([first, second]);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(fetchImpl.mock.calls.slice(1).every((call) => call[1].headers.authorization === 'Bearer cached-token')).toBe(true);
  });

  it('refreshes an expired access token before the next send', async () => {
    let now = 0;
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(response({ access_token: 'first-token', expires_in: 3600 }))
      .mockResolvedValueOnce(response({ id: 'one' }))
      .mockResolvedValueOnce(response({ access_token: 'second-token', expires_in: 3600 }))
      .mockResolvedValueOnce(response({ id: 'two' }));
    const delivery = createEmailDelivery(config, { fetchImpl, now: () => now });
    await delivery.sendActivation({ user, token: 'one', expiresAt: new Date() });
    now = 3_600_000;
    await delivery.sendPasswordReset({ user, token: 'two', expiresAt: new Date() });
    expect(fetchImpl.mock.calls.filter(([url]) => url === 'https://oauth2.googleapis.com/token')).toHaveLength(2);
    expect(fetchImpl.mock.calls[3][1].headers.authorization).toBe('Bearer second-token');
  });

  it('does not retry ambiguous sends and safely handles OAuth, quota and provider failures', async () => {
    const timeout = createEmailDelivery(config, { fetchImpl: vi.fn().mockRejectedValue(new Error('secret token diagnostic')) });
    await expect(timeout.sendActivation({ user, token: 'secret-token', expiresAt: new Date() })).resolves.toMatchObject({ delivered: false, deliveryStatus: 'failed_or_unknown' });

    const revoked = createEmailDelivery(config, { fetchImpl: vi.fn().mockResolvedValue(response({ error: 'invalid_grant' }, 400)) });
    await expect(revoked.checkConnection()).rejects.toThrow('GMAIL_REFRESH_TOKEN_REVOKED');

    const quotaFetch = vi.fn().mockResolvedValueOnce(response({ access_token: 'x', expires_in: 3600 })).mockResolvedValueOnce(response({ error: { message: 'private diagnostics' } }, 429));
    const quota = createEmailDelivery(config, { fetchImpl: quotaFetch });
    await expect(quota.sendActivation({ user, token: 'secret-token', expiresAt: new Date() })).resolves.toMatchObject({ delivered: false });
    expect(quotaFetch).toHaveBeenCalledTimes(2);

    const sendTimeoutFetch = vi.fn().mockResolvedValueOnce(response({ access_token: 'x', expires_in: 3600 })).mockRejectedValueOnce(new Error('timeout after possible acceptance'));
    const sendTimeout = createEmailDelivery(config, { fetchImpl: sendTimeoutFetch });
    await expect(sendTimeout.sendActivation({ user, token: 'secret-token', expiresAt: new Date() })).resolves.toMatchObject({ delivered: false, deliveryStatus: 'failed_or_unknown' });
    expect(sendTimeoutFetch).toHaveBeenCalledTimes(2);

    const tokenRetryFetch = vi.fn()
      .mockResolvedValueOnce(response({}, 503))
      .mockResolvedValueOnce(response({ access_token: 'recovered-token', expires_in: 3600 }));
    const retryClient = createEmailDelivery(config, { fetchImpl: tokenRetryFetch });
    await expect(retryClient.checkConnection()).resolves.toBe(true);
    expect(tokenRetryFetch).toHaveBeenCalledTimes(2);

    const invalidCredentials = createEmailDelivery(config, { fetchImpl: vi.fn().mockResolvedValue(response({ error: 'invalid_client' }, 401)) });
    await expect(invalidCredentials.checkConnection()).rejects.toThrow('GMAIL_AUTH_FAILED');
  });

  it('renders escaped branded templates and MIME-encodes non-ASCII header values', () => {
    const message = activationEmail({ user, url: 'https://classwise.example/activate?token=a%26b', expiresAt: new Date('2026-12-12T00:00:00Z') });
    expect(message.subject).toMatch(/Classwise/);
    expect(message.text).toContain('Activate account');
    expect(message.html).toContain('Classwise');
    expect(message.html).toContain('a%26b');
    expect(passwordResetEmail({ user, url: 'https://classwise.example/reset-password?token=x', expiresAt: new Date() }).text).toContain('only be used once');
    expect(buildMimeMessage({ fromName: 'विद्यालय', fromAddress: 'a@example.invalid', to: 'b@example.invalid', subject: 'नमस्ते', text: 'नमस्ते', html: '<p>नमस्ते</p>' })).toContain('=?UTF-8?B?');
  });
});
