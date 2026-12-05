const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

function template({ name, heading, intro, actionLabel, url, expiry, note }) {
  const safeName = escapeHtml(name || 'there');
  const safeUrl = escapeHtml(url);
  return {
    subject: heading,
    text: `Hello ${name || 'there'},\n\n${intro}\n\n${actionLabel}: ${url}\n\nThis link expires ${expiry} and can only be used once. ${note}\n\nIf you did not request this, you can ignore this email.\n\nClasswise`,
    html: `<!doctype html><html><body style="margin:0;background:#f7f5ef;color:#243042;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 12px"><tr><td align="center"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fff;border:1px solid #e7e4dc;border-radius:12px"><tr><td style="padding:28px 32px 12px"><div style="color:#315f8c;font-size:20px;font-weight:bold">Classwise</div><h1 style="font-size:22px;margin:24px 0 12px">${escapeHtml(heading)}</h1><p>Hello ${safeName},</p><p>${escapeHtml(intro)}</p><p style="margin:28px 0"><a href="${safeUrl}" style="background:#315f8c;color:#fff;text-decoration:none;padding:13px 20px;border-radius:7px;display:inline-block;font-weight:bold">${escapeHtml(actionLabel)}</a></p><p style="font-size:14px;color:#526071">This link expires ${escapeHtml(expiry)} and can only be used once. ${escapeHtml(note)}</p><p style="font-size:13px;color:#687386">If you did not request this, you can ignore this email.</p><hr style="border:0;border-top:1px solid #eee;margin:24px 0"><p style="font-size:12px;color:#687386">If the button does not work, copy this address into your browser:<br><a href="${safeUrl}" style="color:#315f8c;word-break:break-all">${safeUrl}</a></p></td></tr></table></td></tr></table></body></html>`,
  };
}

export function activationEmail({ user, url, expiresAt }) {
  const expiry = `on ${new Date(expiresAt).toUTCString()}`;
  const purpose = user.role === 'SCHOOL_ADMIN' ? 'your School Admin account' : 'your Teacher account';
  return template({ name: user.name, heading: 'Activate your Classwise account', intro: `You have been invited to activate ${purpose}. Set a password to finish setting up your account.`, actionLabel: 'Activate account', url, expiry, note: 'Choose a strong password you do not use elsewhere.' });
}

export function passwordResetEmail({ user, url, expiresAt }) {
  const expiry = `at ${new Date(expiresAt).toUTCString()}`;
  return template({ name: user.name, heading: 'Reset your Classwise password', intro: 'We received a request to reset the password for your account.', actionLabel: 'Reset password', url, expiry, note: 'If you did not request a reset, no action is needed.' });
}
