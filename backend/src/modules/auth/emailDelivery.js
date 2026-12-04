import nodemailer from 'nodemailer';
import { activationEmail, passwordResetEmail } from './emailTemplates.js';

function smtpTransport(config) {
  return nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_SECURE,
    auth: { user: config.SMTP_USER, pass: config.SMTP_PASS },
    connectionTimeout: config.SMTP_TIMEOUT_MS,
    greetingTimeout: config.SMTP_TIMEOUT_MS,
    socketTimeout: config.SMTP_TIMEOUT_MS,
  });
}

export function createEmailDelivery(config, { transportFactory = smtpTransport } = {}) {
  const mode = typeof config === 'string' ? config : config.EMAIL_PROVIDER ?? config.EMAIL_DELIVERY_MODE ?? 'disabled';
  if (mode !== 'smtp') {
    return {
      async sendPasswordReset() { return { delivered: false, mode }; },
      async sendActivation() { return { delivered: false, mode }; },
    };
  }

  const transport = transportFactory(config);
  const from = `"${String(config.EMAIL_FROM_NAME).replace(/[\r\n"]/g, '')}" <${config.EMAIL_FROM_ADDRESS}>`;
  async function deliver({ recipient, message }) {
    try {
      await transport.sendMail({ from, to: recipient, subject: message.subject, text: message.text, html: message.html });
      return { delivered: true, mode: 'smtp' };
    } catch {
      // SMTP diagnostics can include server responses or addresses. Keep them out
      // of logs and API responses; callers can report that delivery failed.
      return { delivered: false, mode: 'smtp' };
    }
  }

  return {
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
