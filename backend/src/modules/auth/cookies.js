const accessCookie = 'cw_access';
const refreshCookie = 'cw_refresh';
const csrfCookie = 'cw_csrf';

export function readCookies(header = '') {
  return Object.fromEntries(header.split(';').map((part) => part.trim().split(/=(.*)/s)).filter(([key, value]) => key && value !== undefined).map(([key, value]) => [key, decodeURIComponent(value)]));
}

function serialize(name, value, { httpOnly = false, secure = false, maxAge = 0, path = '/api', sameSite = 'Strict' } = {}) {
  return [`${name}=${encodeURIComponent(value)}`, `Path=${path}`, 'SameSite=' + sameSite, httpOnly ? 'HttpOnly' : '', secure ? 'Secure' : '', maxAge ? `Max-Age=${Math.floor(maxAge)}` : 'Max-Age=0'].filter(Boolean).join('; ');
}

export function setSessionCookies(res, { accessToken, refreshToken, csrfToken, secure }) {
  res.append('Set-Cookie', serialize(accessCookie, accessToken, { httpOnly: true, secure, maxAge: 900, path: '/api' }));
  res.append('Set-Cookie', serialize(refreshCookie, refreshToken, { httpOnly: true, secure, maxAge: 7 * 24 * 60 * 60, path: '/api/auth' }));
  // The browser UI is served from `/` and must read this intentionally
  // non-HttpOnly double-submit token to populate X-CSRF-Token. An `/api` path
  // keeps it out of document.cookie on frontend routes, causing every API
  // mutation and refresh from the UI to arrive without the matching header.
  res.append('Set-Cookie', serialize(csrfCookie, csrfToken, { secure, maxAge: 7 * 24 * 60 * 60, path: '/' }));
}

export function clearSessionCookies(res, { secure }) {
  res.append('Set-Cookie', serialize(accessCookie, '', { httpOnly: true, secure, path: '/api' }));
  res.append('Set-Cookie', serialize(refreshCookie, '', { httpOnly: true, secure, path: '/api/auth' }));
  res.append('Set-Cookie', serialize(csrfCookie, '', { secure, path: '/' }));
}

export const cookieNames = { accessCookie, refreshCookie, csrfCookie };
