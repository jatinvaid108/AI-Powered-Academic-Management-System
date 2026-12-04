import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { User } from '../src/modules/users/user.model.js';
import { AuthToken } from '../src/modules/auth/authToken.model.js';
import { School } from '../src/modules/schools/school.model.js';
import { AuditEvent } from '../src/modules/audit/auditEvent.model.js';
import { validatePassword, hashPassword, verifyPassword } from '../src/modules/auth/password.js';
import { generateOpaqueToken, digestOpaqueToken, tokenUsable, signAccessToken, verifyAccessToken } from '../src/modules/auth/tokens.js';
import { indexPlan } from '../src/config/indexPlan.js';

const secret = 'test-only-secret-that-is-at-least-32-characters';
const options = { secret, issuer: 'test-issuer', audience: 'test-audience', sessionId: 'session-id', nowSeconds: 1000 };
const schoolId = new mongoose.Types.ObjectId();
const base = { name: 'Demo Teacher', email: ' Demo@Example.invalid ', role: 'TEACHER', schoolId, status: 'INVITED' };

describe('authentication foundation', () => {
  it('normalizes identity and validates roles and membership', async () => {
    const user = new User(base);
    await user.validate();
    expect(user.emailKey).toBe('demo@example.invalid');
    await expect(new User({ ...base, role: 'STUDENT' }).validate()).rejects.toThrow();
    await expect(new User({ ...base, schoolId: null }).validate()).rejects.toThrow();
    await expect(new User({ ...base, role: 'SUPER_ADMIN' }).validate()).rejects.toThrow();
    await expect(new User({ ...base, status: 'ACTIVE' }).validate()).rejects.toThrow();
    await expect(new User({ ...base, role: 'SUPER_ADMIN', schoolId: null }).validate()).resolves.toBeUndefined();
    await expect(new School({ schoolCode: 'SYNTHETIC', name: 'Demo School', status: 'UNKNOWN' }).validate()).rejects.toThrow();
  });
  it('hashes and verifies without bcrypt truncation', async () => {
    const hash = await hashPassword('example password for tests', 10);
    expect(await verifyPassword('example password for tests', hash)).toBe(true);
    expect(await verifyPassword('wrong password', hash)).toBe(false);
    expect(await verifyPassword('x'.repeat(73), hash)).toBe(false);
    expect(() => validatePassword('short')).toThrow();
    expect(() => validatePassword('é'.repeat(40))).toThrow();
    expect(() => validatePassword('a'.repeat(65))).toThrow();
    expect(() => validatePassword('a'.repeat(64))).not.toThrow();
    const user = new User({ ...base, passwordHash: hash, status: 'ACTIVE' });
    await user.validate();
    expect(user.toJSON()).not.toHaveProperty('passwordHash');
    expect(User.schema.path('passwordHash').options.select).toBe(false);
  });
  it('signs short-lived tokens and rejects expired or forged tokens', () => {
    const token = signAccessToken('user-id', { ...options, expiresInSeconds: 60 });
    expect(verifyAccessToken(token, { ...options, nowSeconds: 1059 }).sub).toBe('user-id');
    expect(() => verifyAccessToken(token, { ...options, nowSeconds: 1060 })).toThrow();
    expect(() => verifyAccessToken(token, { ...options, secret: 'different-test-secret-that-is-32-characters' })).toThrow();
    const missingExpiration = jwt.sign({ sub: 'user-id', iat: 1000 }, secret, { issuer: options.issuer, audience: options.audience });
    expect(() => verifyAccessToken(missingExpiration, options)).toThrow();
    const otherAlgorithm = jwt.sign({ sub: 'user-id', iat: 1000, exp: 1060 }, secret, { algorithm: 'HS384', issuer: options.issuer, audience: options.audience });
    expect(() => verifyAccessToken(otherAlgorithm, options)).toThrow();
    expect(() => signAccessToken('user-id', { ...options, expiresInSeconds: 901 })).toThrow();
  });
  it('generates unpredictable opaque tokens and checks expiry and revocation', async () => {
    const value = generateOpaqueToken();
    expect(generateOpaqueToken()).not.toBe(value);
    const digest = digestOpaqueToken(value);
    expect(digest).toHaveLength(64);
    expect(digest).not.toContain(value);
    expect(() => digestOpaqueToken('bad')).toThrow();
    const expiresAt = new Date('2030-01-01T00:00:00Z');
    expect(tokenUsable({ expiresAt }, new Date('2029-01-01T00:00:00Z'))).toBe(true);
    expect(tokenUsable({ expiresAt }, expiresAt)).toBe(false);
    expect(tokenUsable({ expiresAt, revokedAt: new Date() }, new Date('2029-01-01T00:00:00Z'))).toBe(false);
    expect(tokenUsable({ expiresAt, consumedAt: new Date() }, new Date('2029-01-01T00:00:00Z'))).toBe(false);
    const doc = new AuthToken({ userId: schoolId, purpose: 'ACTIVATION', tokenDigest: digest, expiresAt });
    await doc.validate();
    expect(doc.toObject()).not.toHaveProperty('tokenDigest');
  });
  it('rejects audit updates through ordinary model queries', async () => {
    await expect(AuditEvent.updateOne({ _id: schoolId }, { $set: { reason: 'change' } })).rejects.toThrow('append-only');
  });
  it('includes the intended unique and TTL indexes in its offline plan', () => {
    const plan = indexPlan();
    expect(plan).toEqual(expect.arrayContaining([
      expect.objectContaining({ collection: 'users', key: { emailKey: 1 }, options: expect.objectContaining({ unique: true }) }),
      expect.objectContaining({ collection: 'authTokens', key: { expiresAt: 1 }, options: expect.objectContaining({ expireAfterSeconds: 0 }) }),
      expect.objectContaining({ collection: 'demoRequests', key: { submissionKey: 1 }, options: expect.objectContaining({ unique: true }) }),
    ]));
  });
});
