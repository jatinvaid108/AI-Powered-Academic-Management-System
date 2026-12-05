import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { AuthError } from './authErrors.js';
import { changePasswordSchema, forgotPasswordSchema, loginSchema, parseBody, tokenPasswordSchema } from './auth.validation.js';
import { clearSessionCookies, cookieNames, readCookies, setSessionCookies } from './cookies.js';
import { requireAuthentication, requireCsrf, requireSameOrigin } from '../../middleware/auth.js';

function invalidRequest(next) { return next(new AuthError('INVALID_REQUEST', 400, 'Invalid request')); }
function authRateLimit(limit) {
  return rateLimit({ windowMs: 15 * 60_000, limit, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: { code: 'RATE_LIMITED', message: 'Too many requests' } } });
}

export function createAuthRouter({ authService, origin, secureCookies }) {
  const router = Router();
  const sameOrigin = requireSameOrigin(origin);
  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  router.post('/login', authRateLimit(5), sameOrigin, async (req, res, next) => {
    const body = parseBody(loginSchema, req.body);
    if (!body) return invalidRequest(next);
    try {
      const result = await authService.login(body);
      setSessionCookies(res, { ...result, secure: secureCookies });
      res.set('Cache-Control', 'private, no-store');
      return res.status(200).json({ user: result.user });
    } catch (error) { return next(error); }
  });
  router.post('/refresh', authRateLimit(20), sameOrigin, async (req, res, next) => {
    const cookies = readCookies(req.get('cookie'));
    try {
      const result = await authService.refresh(cookies[cookieNames.refreshCookie], cookies[cookieNames.csrfCookie], req.get('x-csrf-token'));
      setSessionCookies(res, { ...result, secure: secureCookies });
      res.set('Cache-Control', 'private, no-store');
      return res.status(200).json({ user: result.user });
    } catch (error) { clearSessionCookies(res, { secure: secureCookies }); return next(error); }
  });
  router.post('/logout', sameOrigin, async (req, res, next) => {
    const cookies = readCookies(req.get('cookie'));
    try {
      await authService.logout(cookies[cookieNames.refreshCookie], cookies[cookieNames.csrfCookie], req.get('x-csrf-token'));
      clearSessionCookies(res, { secure: secureCookies });
      return res.status(204).end();
    } catch (error) {
      if (error?.code !== 'CSRF_FAILED') clearSessionCookies(res, { secure: secureCookies });
      return next(error);
    }
  });
  router.get('/me', requireAuthentication(authService), (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    return res.json({ user: req.auth.user.role ? { id: String(req.auth.user._id), name: req.auth.user.name, email: req.auth.user.email, role: req.auth.user.role, schoolId: req.auth.user.schoolId ? String(req.auth.user.schoolId) : null } : null });
  });
  router.get('/csrf', sameOrigin, requireAuthentication(authService), (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    return res.json({ csrfToken: req.cookies[cookieNames.csrfCookie] });
  });
  router.post('/activate', authRateLimit(5), sameOrigin, async (req, res, next) => {
    const body = parseBody(tokenPasswordSchema, req.body);
    if (!body) return invalidRequest(next);
    try { return res.status(200).json({ user: await authService.activateOrReset({ ...body, purpose: 'ACTIVATION' }) }); } catch (error) { return next(error); }
  });
  router.post('/forgot-password', authRateLimit(3), sameOrigin, async (req, res, next) => {
    const body = parseBody(forgotPasswordSchema, req.body);
    if (!body) return invalidRequest(next);
    try { await authService.forgotPassword(body.email); return res.status(202).json({ message: 'If eligible, recovery instructions will be sent by the configured channel' }); } catch (error) { return next(error); }
  });
  router.post('/reset-password', authRateLimit(5), sameOrigin, async (req, res, next) => {
    const body = parseBody(tokenPasswordSchema, req.body);
    if (!body) return invalidRequest(next);
    try { return res.status(200).json({ user: await authService.activateOrReset({ ...body, purpose: 'PASSWORD_RESET' }) }); } catch (error) { return next(error); }
  });
  router.post('/change-password', sameOrigin, requireAuthentication(authService), requireCsrf(authService), async (req, res, next) => {
    const body = parseBody(changePasswordSchema, req.body);
    if (!body) return invalidRequest(next);
    try {
      const user = await authService.changePassword({ auth: req.auth, ...body });
      clearSessionCookies(res, { secure: secureCookies });
      return res.status(200).json({ user });
    } catch (error) { return next(error); }
  });
  return router;
}
