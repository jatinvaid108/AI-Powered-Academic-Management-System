import { randomUUID } from 'node:crypto';
import { activationEmail, passwordResetEmail } from './emailTemplates.js';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.send';

function encodeHeader(value) {
  const clean = String(value).replace(/[\r\n]/g, ' ').trim();
  return /^[\x20-\x7e]*$/.test(clean) ? clean : `=?UTF-8?B?${Buffer.from(clean, 'utf8').toString('base64')}?=`;
}

function wrapBase64(value) {
  return Buffer.from(value, 'utf8').toString('base64').match(/.{1,76}/g)?.join('\r\n') ?? '';
}

export function buildMimeMessage({ fromName, fromAddress, to, subject, text, html }) {
  if (![fromAddress, to].every((address) => typeof address === 'string' && !/[\r\n<>]/.test(address) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address))) {
    throw new Error('GMAIL_INVALID_EMAIL_ADDRESS');
  }
  const boundary = `classwise_${randomUUID().replaceAll('-', '')}`;
  const headers = [
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${randomUUID()}@${fromAddress.slice(fromAddress.lastIndexOf('@') + 1)}>`,
    `From: ${encodeHeader(fromName)} <${fromAddress}>`,
    `To: ${to}`,
    `Subject: ${encodeHeader(subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];
  const body = [
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64(text),
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64(html),
    `--${boundary}--`,
    '',
  ].join('\r\n');
  return `${headers.join('\r\n')}\r\n\r\n${body}`;
}

function encodeBase64Url(value) {
  return Buffer.from(value, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function errorPayload(body) {
  if (!body || typeof body !== 'object') return {};
  return body.error && typeof body.error === 'object' ? body.error : body;
}

export function createGmailClient(config, { fetchImpl = fetch, now = Date.now, timeoutMs = config.EMAIL_TIMEOUT_MS ?? 10000 } = {}) {
  let accessToken;
  let tokenExpiresAt = 0;
  let refreshPromise;

  async function requestToken() {
    const body = new URLSearchParams({
      client_id: config.GMAIL_CLIENT_ID,
      client_secret: config.GMAIL_CLIENT_SECRET,
      refresh_token: config.GMAIL_REFRESH_TOKEN,
      grant_type: 'refresh_token',
      scope: GMAIL_SCOPE,
    });
    for (let attempt = 0; attempt < 2; attempt += 1) {
      let response;
      try {
        response = await fetchImpl(TOKEN_URL, {
          method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body, signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        throw new Error('GMAIL_AUTH_FAILED');
      }
      let payload = {};
      try { payload = await response.json(); } catch { /* handled as a safe provider failure */ }
      if (response.ok && typeof payload.access_token === 'string' && Number.isFinite(payload.expires_in)) {
        accessToken = payload.access_token;
        tokenExpiresAt = now() + Math.max(0, payload.expires_in * 1000);
        return accessToken;
      }
      const err = errorPayload(payload);
      if (attempt === 0 && (response.status === 429 || response.status >= 500)) continue;
      throw new Error(err.error === 'invalid_grant' ? 'GMAIL_REFRESH_TOKEN_REVOKED' : 'GMAIL_AUTH_FAILED');
    }
    throw new Error('GMAIL_AUTH_FAILED');
  }

  async function getAccessToken() {
    if (accessToken && tokenExpiresAt - now() > 60_000) return accessToken;
    if (!refreshPromise) refreshPromise = requestToken().finally(() => { refreshPromise = undefined; });
    return refreshPromise;
  }

  return {
    async send({ to, subject, text, html }) {
      const token = await getAccessToken();
      const raw = encodeBase64Url(buildMimeMessage({
        fromName: config.EMAIL_FROM_NAME, fromAddress: config.EMAIL_FROM_ADDRESS, to, subject, text, html,
      }));
      // Never retry this request: a transport timeout can occur after Gmail accepted it.
      let response;
      try {
        response = await fetchImpl(SEND_URL, {
          method: 'POST',
          headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
          body: JSON.stringify({ raw }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        throw new Error('GMAIL_SEND_AMBIGUOUS');
      }
      if (response.ok) {
        let result = {};
        try { result = await response.json(); } catch { /* Gmail accepted despite an unreadable response body. */ }
        return { accepted: true, messageId: typeof result.id === 'string' ? result.id : undefined };
      }
      throw new Error(response.status === 429 ? 'GMAIL_QUOTA_OR_RATE_LIMIT' : `GMAIL_PROVIDER_ERROR_${response.status}`);
    },
    async checkConnection() {
      await getAccessToken();
      return true;
    },
  };
}

export function createEmailDelivery(config, { fetchImpl = fetch, now = Date.now } = {}) {
  const mode = typeof config === 'string' ? config : config.EMAIL_PROVIDER ?? 'disabled';
  if (mode !== 'gmail') {
    return {
      async sendPasswordReset() { return { delivered: false, mode }; },
      async sendActivation() { return { delivered: false, mode }; },
    };
  }

  const gmail = createGmailClient(config, { fetchImpl, now });
  async function deliver({ recipient, message }) {
    try {
      await gmail.send({ to: recipient, ...message });
      // Gmail accepted the message for processing; this does not confirm inbox delivery.
      return { delivered: true, mode: 'gmail', deliveryStatus: 'accepted' };
    } catch {
      return { delivered: false, mode: 'gmail', deliveryStatus: 'failed_or_unknown' };
    }
  }

  return {
    checkConnection: () => gmail.checkConnection(),
    async sendActivation({ user, token, expiresAt }) {
      const url = new URL('/activate', config.APP_ORIGIN);
      url.searchParams.set('token', token);
      return deliver({ recipient: user.email, message: activationEmail({ user, url: url.toString(), expiresAt }) });
    },
    async sendPasswordReset({ user, token, expiresAt }) {
      const url = new URL('/reset-password', config.APP_ORIGIN);
      url.searchParams.set('token', token);
      return deliver({ recipient: user.email, message: passwordResetEmail({ user, url: url.toString(), expiresAt }) });
    },
  };
}

export function summarizeActivationDelivery(result) {
  const deliveryStatus = result?.deliveryStatus ?? (result?.delivered ? 'accepted' : 'not_sent_or_unavailable');
  return {
    delivered: Boolean(result?.delivered),
    mode: result?.mode ?? 'disabled',
    acceptedByProvider: deliveryStatus === 'accepted',
    deliveryStatus,
  };
}
