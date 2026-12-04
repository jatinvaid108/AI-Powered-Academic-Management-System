import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';

export function generateOpaqueToken() { return randomBytes(32).toString('base64url'); }
export function digestOpaqueToken(token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error('Invalid opaque token');
  return createHash('sha256').update(token).digest('hex');
}
export function tokenUsable(token, now = new Date()) { return Boolean(token && !token.consumedAt && !token.revokedAt && token.expiresAt instanceof Date && token.expiresAt > now); }
export function signAccessToken(subject, { secret, issuer, audience, expiresInSeconds, authVersion = 0, sessionId, nowSeconds = Math.floor(Date.now() / 1000) }) {
  if (typeof subject !== 'string' || !subject || typeof secret !== 'string' || secret.length < 32 || !issuer || !audience || !Number.isInteger(expiresInSeconds) || expiresInSeconds < 1 || expiresInSeconds > 900) throw new Error('Invalid token configuration');
  if (!Number.isInteger(authVersion) || authVersion < 0 || typeof sessionId !== 'string' || !sessionId) throw new Error('Invalid token claims');
  return jwt.sign({ sub: subject, av: authVersion, sid: sessionId, iat: nowSeconds }, secret, { algorithm: 'HS256', issuer, audience, expiresIn: expiresInSeconds });
}
export function verifyAccessToken(token, { secret, issuer, audience, nowSeconds = Math.floor(Date.now() / 1000) }) {
  if (typeof secret !== 'string' || secret.length < 32 || !issuer || !audience) throw new Error('Invalid token configuration');
  const payload = jwt.verify(token, secret, { algorithms: ['HS256'], issuer, audience, clockTimestamp: nowSeconds });
  if (typeof payload !== 'object' || typeof payload.sub !== 'string' || !payload.sub || !Number.isInteger(payload.av) || payload.av < 0 || typeof payload.sid !== 'string' || !payload.sid || !Number.isInteger(payload.exp) || !Number.isInteger(payload.iat) || payload.exp <= payload.iat || payload.exp - payload.iat > 900 || payload.iat > nowSeconds) throw new Error('Invalid token claims');
  return payload;
}
