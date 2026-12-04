import { timingSafeEqual } from 'node:crypto';
import { hashPassword, verifyPassword } from './password.js';
import { digestOpaqueToken, generateOpaqueToken, signAccessToken, verifyAccessToken } from './tokens.js';
import { AuthError, invalidCredentials, invalidSession } from './authErrors.js';

function same(value, expected) {
  if (typeof value !== 'string' || typeof expected !== 'string' || value.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(value), Buffer.from(expected));
}

export function publicUser(user) {
  return { id: String(user._id), name: user.name, email: user.email, role: user.role, schoolId: user.schoolId ? String(user.schoolId) : null };
}

export function createAuthService({ repository, config, now = () => new Date(), emailDelivery = { async sendPasswordReset() { return { delivered: false, mode: 'disabled' }; } } }) {
  const accessOptions = { secret: config.JWT_SECRET, issuer: config.JWT_ISSUER, audience: config.JWT_AUDIENCE, expiresInSeconds: config.ACCESS_TOKEN_TTL_SECONDS };
  const activePrincipal = async (userId) => {
    const principal = await repository.getPrincipal(userId);
    if (!principal || principal.user.status !== 'ACTIVE') throw invalidSession();
    if (principal.user.role !== 'SUPER_ADMIN' && (!principal.school || principal.school.status !== 'ACTIVE')) throw invalidSession();
    return principal;
  };
  const issue = async (user) => {
    const time = now();
    const refreshToken = generateOpaqueToken();
    const csrfToken = generateOpaqueToken();
    const expiresAt = new Date(time.getTime() + config.REFRESH_SESSION_TTL_DAYS * 86_400_000);
    const session = await repository.createSession({ user, expiresAt, refreshTokenDigest: digestOpaqueToken(refreshToken), csrfTokenDigest: digestOpaqueToken(csrfToken) });
    const accessToken = signAccessToken(String(user._id), { ...accessOptions, authVersion: user.authVersion, sessionId: String(session._id) });
    return { accessToken, refreshToken, csrfToken, user: publicUser(user) };
  };
  const authenticateAccess = async (accessToken) => {
    let claims;
    try { claims = verifyAccessToken(accessToken, accessOptions); } catch { throw invalidSession(); }
    const [principal, session] = await Promise.all([activePrincipal(claims.sub), repository.getSession(claims.sid)]);
    if (!session || String(session.userId) !== claims.sub || session.revokedAt || session.expiresAt <= now() || principal.user.authVersion !== claims.av) throw invalidSession();
    return { ...principal, session, claims };
  };
  const validateCsrf = (auth, csrfToken, csrfHeader) => {
    if (!same(csrfToken, csrfHeader)) throw new AuthError('CSRF_FAILED', 403, 'Request could not be verified');
    let digest;
    try { digest = digestOpaqueToken(csrfToken); } catch { throw new AuthError('CSRF_FAILED', 403, 'Request could not be verified'); }
    if (!same(digest, auth.session.csrfTokenDigest)) throw new AuthError('CSRF_FAILED', 403, 'Request could not be verified');
  };
  return {
    async login({ email, password }) {
      const user = await repository.findUserForLogin(email);
      if (!user || user.status !== 'ACTIVE' || !(await verifyPassword(password, user.passwordHash))) throw invalidCredentials();
      if (user.role !== 'SUPER_ADMIN') {
        try {
          const principal = await activePrincipal(String(user._id));
          if (!principal.school) throw invalidCredentials();
        } catch { throw invalidCredentials(); }
      }
      return issue(user);
    },
    authenticateAccess,
    validateCsrf,
    async refresh(refreshToken, csrfToken, csrfHeader) {
      let digest;
      try { digest = digestOpaqueToken(refreshToken); } catch { throw invalidSession(); }
      const existingSession = await repository.getSessionByRefreshDigest(digest);
      if (!existingSession || existingSession.revokedAt || existingSession.expiresAt <= now()) throw invalidSession();
      validateCsrf({ session: existingSession }, csrfToken, csrfHeader);
      const nextRefreshToken = generateOpaqueToken();
      const result = await repository.rotateRefresh({ refreshTokenDigest: digest, nextRefreshTokenDigest: digestOpaqueToken(nextRefreshToken), csrfTokenDigest: existingSession.csrfTokenDigest, now: now() });
      if (result.outcome !== 'rotated') throw invalidSession();
      const principal = await activePrincipal(String(result.session.userId));
      const user = principal.user;
      const accessToken = signAccessToken(String(user._id), { ...accessOptions, authVersion: user.authVersion, sessionId: String(result.session._id) });
      return { accessToken, refreshToken: nextRefreshToken, csrfToken, user: publicUser(user) };
    },
    async logout(refreshToken, csrfToken, csrfHeader) {
      let digest;
      try { digest = digestOpaqueToken(refreshToken); } catch { return null; }
      const session = await repository.getSessionByRefreshDigest(digest);
      if (!session) return null;
      validateCsrf({ session }, csrfToken, csrfHeader);
      return repository.revokeByRefreshDigest(digest, now());
    },
    async activateOrReset({ purpose, token, password }) {
      const passwordHash = await hashPassword(password, config.BCRYPT_ROUNDS);
      let user;
      try { user = await repository.consumeOneTimeToken({ digest: digestOpaqueToken(token), purpose, passwordHash, now: now() }); } catch (error) { if (error instanceof AuthError) throw error; throw error; }
      if (!user) throw new AuthError('INVALID_OR_EXPIRED_TOKEN', 400, 'Invalid or expired link');
      return publicUser(user);
    },
    async forgotPassword(email) {
      const user = await repository.findUserForLogin(email);
      if (!user || user.status !== 'ACTIVE') return { delivered: false };
      if (user.role !== 'SUPER_ADMIN') {
        try { await activePrincipal(String(user._id)); } catch { return { delivered: false }; }
      }
      const rawToken = generateOpaqueToken();
      const expiresAt = new Date(now().getTime() + 60 * 60 * 1000);
      await repository.requestPasswordReset({ user, digest: digestOpaqueToken(rawToken), expiresAt, now: now() });
      return emailDelivery.sendPasswordReset({ user: publicUser(user), token: rawToken, expiresAt });
    },
    async changePassword({ auth, currentPassword, newPassword }) {
      const loginUser = await repository.findUserForLogin(auth.user.email);
      if (!loginUser || !(await verifyPassword(currentPassword, loginUser.passwordHash))) throw new AuthError('INVALID_CREDENTIALS', 401, 'Invalid current password');
      const updated = await repository.changePassword({ userId: auth.user._id, passwordHash: await hashPassword(newPassword, config.BCRYPT_ROUNDS), now: now() });
      if (!updated) throw invalidSession();
      return publicUser(updated);
    },
    // Future account/school/assignment management services must call this in
    // their state transaction when a change invalidates an existing session.
    async invalidateUserSessions(userId, reason = 'PERMISSION_CHANGED') {
      if (!['ACCOUNT_DISABLED', 'SCHOOL_SUSPENDED', 'PERMISSION_CHANGED'].includes(reason)) throw new Error('Invalid session revocation reason');
      return repository.revokeUserSessions({ userId, reason, now: now() });
    },
  };
}
