import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createAuthService } from '../src/modules/auth/auth.service.js';
import { digestOpaqueToken, generateOpaqueToken } from '../src/modules/auth/tokens.js';
import { hashPassword } from '../src/modules/auth/password.js';
import { tenantFilter } from '../src/middleware/auth.js';

const origin = 'http://localhost:5173';
const config = { JWT_SECRET: 'test-only-secret-that-is-at-least-32-characters', JWT_ISSUER: 'test-api', JWT_AUDIENCE: 'test-web', ACCESS_TOKEN_TTL_SECONDS: 900, REFRESH_SESSION_TTL_DAYS: 7, BCRYPT_ROUNDS: 10 };
const logger = { info() {}, error() {} };

function createRepository() {
  const users = new Map();
  const schools = new Map([['school-a', { _id: 'school-a', status: 'ACTIVE' }], ['school-b', { _id: 'school-b', status: 'ACTIVE' }]]);
  const sessions = new Map();
  const tokens = new Map();
  let sequence = 0;
  const addUser = async ({ id = `user-${++sequence}`, schoolId = 'school-a', role = 'TEACHER', status = 'ACTIVE', email = `${id}@example.invalid`, password = 'secure test password' } = {}) => {
    users.set(id, { _id: id, schoolId: role === 'SUPER_ADMIN' ? null : schoolId, role, status, name: `User ${id}`, email, emailKey: email.toLowerCase(), passwordHash: status === 'ACTIVE' ? await hashPassword(password, 10) : undefined, authVersion: 0 });
    return users.get(id);
  };
  const repository = {
    users, schools, sessions, tokens,
    addUser,
    async findUserForLogin(email) { return [...users.values()].find((user) => user.emailKey === email.trim().toLowerCase()) ?? null; },
    async getPrincipal(userId) { const user = users.get(String(userId)); return user ? { user, school: user.schoolId ? schools.get(user.schoolId) ?? null : null } : null; },
    async getSession(id) { return sessions.get(String(id)) ?? null; },
    async getSessionByRefreshDigest(digest) { const token = [...tokens.values()].find((item) => item.digest === digest && item.purpose === 'REFRESH'); return token ? sessions.get(token.sessionId) ?? null : null; },
    async createSession({ user, expiresAt, csrfTokenDigest, refreshTokenDigest }) {
      const session = { _id: `session-${++sequence}`, userId: user._id, schoolId: user.schoolId, expiresAt, csrfTokenDigest, revokedAt: null };
      sessions.set(session._id, session);
      tokens.set(`token-${++sequence}`, { purpose: 'REFRESH', sessionId: session._id, userId: user._id, digest: refreshTokenDigest, expiresAt, consumedAt: null, revokedAt: null });
      return session;
    },
    async rotateRefresh({ refreshTokenDigest, nextRefreshTokenDigest, csrfTokenDigest, now }) {
      const token = [...tokens.values()].find((item) => item.digest === refreshTokenDigest && item.purpose === 'REFRESH');
      const session = token ? sessions.get(token.sessionId) : null;
      if (!token || !session || session.revokedAt || session.expiresAt <= now || token.revokedAt || token.expiresAt <= now) return { outcome: 'invalid' };
      if (token.consumedAt) { session.revokedAt = now; session.revokedReason = 'REFRESH_REUSE'; return { outcome: 'reused' }; }
      token.consumedAt = now;
      tokens.set(`token-${++sequence}`, { purpose: 'REFRESH', sessionId: session._id, userId: session.userId, digest: nextRefreshTokenDigest, expiresAt: session.expiresAt, consumedAt: null, revokedAt: null });
      session.csrfTokenDigest = csrfTokenDigest;
      return { outcome: 'rotated', session };
    },
    async revokeByRefreshDigest(digest, now, reason = 'LOGOUT') {
      const token = [...tokens.values()].find((item) => item.digest === digest && item.purpose === 'REFRESH');
      if (!token) return null;
      const session = sessions.get(token.sessionId);
      session.revokedAt ??= now;
      session.revokedReason = reason;
      return session;
    },
    async consumeOneTimeToken({ digest, purpose, passwordHash, now }) {
      const token = [...tokens.values()].find((item) => item.digest === digest && item.purpose === purpose && !item.consumedAt && !item.revokedAt && item.expiresAt > now);
      if (!token) return null;
      token.consumedAt = now;
      const user = users.get(token.userId);
      if (purpose === 'ACTIVATION' && user.status !== 'INVITED') return null;
      user.passwordHash = passwordHash;
      user.status = 'ACTIVE';
      user.authVersion += 1;
      for (const session of sessions.values()) if (session.userId === user._id && !session.revokedAt) session.revokedAt = now;
      return user;
    },
    async requestPasswordReset({ user, digest, expiresAt, now }) {
      for (const token of tokens.values()) if (token.userId === user._id && token.purpose === 'PASSWORD_RESET' && !token.consumedAt) token.revokedAt = now;
      tokens.set(`token-${++sequence}`, { purpose: 'PASSWORD_RESET', userId: user._id, digest, expiresAt, consumedAt: null, revokedAt: null });
    },
    async changePassword({ userId, passwordHash, now }) {
      const user = users.get(String(userId));
      if (!user || user.status !== 'ACTIVE') return null;
      user.passwordHash = passwordHash;
      user.authVersion += 1;
      for (const session of sessions.values()) if (session.userId === user._id && !session.revokedAt) session.revokedAt = now;
      return user;
    },
    createOneTime(user, purpose, raw = generateOpaqueToken(), expiresAt = new Date(Date.now() + 60_000)) { tokens.set(`token-${++sequence}`, { purpose, userId: user._id, digest: digestOpaqueToken(raw), expiresAt, consumedAt: null, revokedAt: null }); return raw; },
  };
  return repository;
}

function testApp(repository, delivery) {
  const service = createAuthService({ repository, config, emailDelivery: delivery });
  return createApp({ origin, logger, isDatabaseReady: () => true, authService: service });
}
function csrf(response) { return decodeURIComponent(response.headers['set-cookie'].find((cookie) => cookie.startsWith('cw_csrf=')).split(';')[0].split('=').slice(1).join('=')); }
function cookieHeader(response) { return response.headers['set-cookie'].map((cookie) => cookie.split(';')[0]).join('; '); }
async function signIn(app, email = 'teacher@example.invalid') {
  const response = await request.agent(app).post('/api/auth/login').set('Origin', origin).send({ email, password: 'secure test password' });
  return response;
}

describe('authentication APIs', () => {
  it('logs in an active staff account, sets HttpOnly cookies and exposes only safe identity', async () => {
    const repository = createRepository(); await repository.addUser({ id: 'teacher', email: 'teacher@example.invalid' });
    const response = await signIn(testApp(repository));
    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ id: 'teacher', role: 'TEACHER', schoolId: 'school-a' });
    expect(response.headers['set-cookie'].find((cookie) => cookie.startsWith('cw_access='))).toContain('HttpOnly');
    expect(response.headers['set-cookie'].find((cookie) => cookie.startsWith('cw_refresh='))).toContain('Path=/api/auth');
    expect(response.headers['set-cookie'].find((cookie) => cookie.startsWith('cw_csrf='))).not.toContain('HttpOnly');
    expect(response.headers['set-cookie'].find((cookie) => cookie.startsWith('cw_csrf='))).toContain('Path=/;');
  });
  it('uses identical failures for unknown, bad-password, disabled and suspended accounts', async () => {
    const repository = createRepository();
    await repository.addUser({ id: 'active', email: 'active@example.invalid' });
    await repository.addUser({ id: 'disabled', email: 'disabled@example.invalid', status: 'DISABLED' });
    await repository.addUser({ id: 'suspended', email: 'suspended@example.invalid', schoolId: 'school-b' }); repository.schools.get('school-b').status = 'SUSPENDED';
    const app = testApp(repository);
    for (const data of [{ email: 'missing@example.invalid', password: 'secure test password' }, { email: 'active@example.invalid', password: 'wrong password' }, { email: 'disabled@example.invalid', password: 'secure test password' }, { email: 'suspended@example.invalid', password: 'secure test password' }]) {
      const response = await request(app).post('/api/auth/login').set('Origin', origin).send(data);
      expect(response.status).toBe(401); expect(response.body).toEqual({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } });
    }
  });
  it('enforces origin and CSRF checks, then returns current verified identity', async () => {
    const repository = createRepository(); await repository.addUser({ id: 'teacher', email: 'teacher@example.invalid' });
    const app = testApp(repository); const agent = request.agent(app);
    const login = await agent.post('/api/auth/login').set('Origin', origin).send({ email: 'teacher@example.invalid', password: 'secure test password' });
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    expect((await agent.post('/api/auth/refresh').set('Origin', 'https://evil.invalid').set('x-csrf-token', csrf(login))).status).toBe(403);
    expect((await agent.post('/api/auth/refresh').set('Origin', origin).set('x-csrf-token', 'wrong')).status).toBe(403);
  });
  it('rejects missing or mismatched CSRF headers on authenticated writes', async () => {
    const repository = createRepository(); await repository.addUser({ id: 'teacher', email: 'teacher@example.invalid' });
    const app = testApp(repository); const agent = request.agent(app);
    const login = await agent.post('/api/auth/login').set('Origin', origin).send({ email: 'teacher@example.invalid', password: 'secure test password' });
    const missing = await agent.post('/api/auth/change-password').set('Origin', origin).send({});
    const invalid = await agent.post('/api/auth/change-password').set('Origin', origin).set('x-csrf-token', 'wrong').send({});
    expect(missing.status).toBe(403); expect(missing.body.error.code).toBe('CSRF_FAILED');
    expect(invalid.status).toBe(403); expect(invalid.body.error.code).toBe('CSRF_FAILED');
    const valid = await agent.post('/api/auth/change-password').set('Origin', origin).set('x-csrf-token', csrf(login)).send({ currentPassword: 'secure test password', newPassword: 'another secure password' });
    expect(valid.status).toBe(200);
  });
  it('rotates refresh tokens once and revokes the family when an old token is reused concurrently', async () => {
    const repository = createRepository(); await repository.addUser({ id: 'teacher', email: 'teacher@example.invalid' });
    const app = testApp(repository);
    const login = await request(app).post('/api/auth/login').set('Origin', origin).send({ email: 'teacher@example.invalid', password: 'secure test password' });
    const csrfToken = csrf(login);
    const cookies = cookieHeader(login);
    const first = request(app).post('/api/auth/refresh').set('Cookie', cookies).set('Origin', origin).set('x-csrf-token', csrfToken);
    const second = request(app).post('/api/auth/refresh').set('Cookie', cookies).set('Origin', origin).set('x-csrf-token', csrfToken);
    const [a, b] = await Promise.all([first, second]);
    expect([a.status, b.status].sort()).toEqual([200, 401]);
    expect(a.headers['set-cookie'].find((cookie) => cookie.startsWith('cw_csrf='))).toContain('Path=/;');
    expect([...repository.tokens.values()].some((token) => token.purpose === 'REFRESH' && token.consumedAt)).toBe(true);
    expect([...repository.sessions.values()].some((session) => session.revokedReason === 'REFRESH_REUSE')).toBe(true);
  });
  it('rejects a formerly valid session when the school is suspended and revokes logout sessions', async () => {
    const repository = createRepository(); await repository.addUser({ id: 'teacher', email: 'teacher@example.invalid' });
    const app = testApp(repository); const agent = request.agent(app);
    await agent.post('/api/auth/login').set('Origin', origin).send({ email: 'teacher@example.invalid', password: 'secure test password' });
    repository.schools.get('school-a').status = 'SUSPENDED';
    expect((await agent.get('/api/auth/me')).status).toBe(401);
    repository.schools.get('school-a').status = 'ACTIVE';
    const second = await agent.post('/api/auth/login').set('Origin', origin).send({ email: 'teacher@example.invalid', password: 'secure test password' });
    expect((await agent.post('/api/auth/logout').set('Origin', origin).set('x-csrf-token', 'wrong')).status).toBe(403);
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    const logout = await agent.post('/api/auth/logout').set('Origin', origin).set('x-csrf-token', csrf(second));
    expect(logout.status).toBe(204);
    expect(logout.headers['set-cookie'].find((cookie) => cookie.startsWith('cw_csrf='))).toContain('Path=/;');
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
  it('keeps reset enumeration-safe and consumes reset and activation tokens only once', async () => {
    const repository = createRepository(); const user = await repository.addUser({ id: 'teacher', email: 'teacher@example.invalid' }); const invited = await repository.addUser({ id: 'invite', email: 'invite@example.invalid', status: 'INVITED' });
    const deliveries = []; const app = testApp(repository, { async sendPasswordReset(message) { deliveries.push(message); return { delivered: false, mode: 'test' }; } });
    const known = await request(app).post('/api/auth/forgot-password').set('Origin', origin).send({ email: user.email });
    const unknown = await request(app).post('/api/auth/forgot-password').set('Origin', origin).send({ email: 'none@example.invalid' });
    expect(known.status).toBe(202); expect(unknown.status).toBe(202);
    expect(known.body).toEqual(unknown.body); expect(deliveries).toHaveLength(1);
    const reset = await request(app).post('/api/auth/reset-password').set('Origin', origin).send({ token: deliveries[0].token, password: 'replacement password' });
    expect(reset.status).toBe(200);
    expect((await request(app).post('/api/auth/reset-password').set('Origin', origin).send({ token: deliveries[0].token, password: 'replacement password' })).status).toBe(400);
    const activation = repository.createOneTime(invited, 'ACTIVATION');
    expect((await request(app).post('/api/auth/activate').set('Origin', origin).send({ token: activation, password: 'activation password' })).status).toBe(200);
    expect((await request(app).post('/api/auth/activate').set('Origin', origin).send({ token: activation, password: 'activation password' })).status).toBe(400);
  });
  it('denies cross-school filters and platform users from tenant-scoped operations', () => {
    expect(tenantFilter({ user: { schoolId: 'school-a' } })).toEqual({ schoolId: 'school-a' });
    expect(() => tenantFilter({ user: { role: 'SUPER_ADMIN', schoolId: null } })).toThrow('Tenant scope is required');
  });
});
