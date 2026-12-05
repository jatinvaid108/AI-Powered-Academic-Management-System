import { cookieNames, readCookies } from '../modules/auth/cookies.js';
import { AuthError } from '../modules/auth/authErrors.js';

export function requireSameOrigin(origin) {
  return (req, _res, next) => {
    if (req.get('origin') !== origin) return next(new AuthError('INVALID_ORIGIN', 403, 'Request origin is not allowed'));
    return next();
  };
}

export function requireAuthentication(authService) {
  return async (req, _res, next) => {
    try {
      const cookies = readCookies(req.get('cookie'));
      req.auth = await authService.authenticateAccess(cookies[cookieNames.accessCookie]);
      req.cookies = cookies;
      return next();
    } catch (error) { return next(error); }
  };
}

export function requireCsrf(authService) {
  return (req, _res, next) => {
    try { authService.validateCsrf(req.auth, req.cookies?.[cookieNames.csrfCookie], req.get('x-csrf-token')); return next(); } catch (error) { return next(error); }
  };
}

export function requireRoles(...roles) {
  return (req, _res, next) => roles.includes(req.auth?.user.role) ? next() : next(new AuthError('FORBIDDEN', 403, 'Access denied'));
}

export function requireTenantScope(getTargetSchoolId) {
  return (req, _res, next) => {
    const targetSchoolId = getTargetSchoolId(req);
    if (!req.auth?.user.schoolId || !targetSchoolId || String(req.auth.user.schoolId) !== String(targetSchoolId)) return next(new AuthError('FORBIDDEN', 403, 'Access denied'));
    return next();
  };
}

export function denyAcademicRecordAccess(req, _res, next) {
  return req.auth?.user.role === 'SUPER_ADMIN' ? next(new AuthError('FORBIDDEN', 403, 'Access denied')) : next();
}

export function tenantFilter(auth) {
  if (!auth?.user?.schoolId) throw new AuthError('FORBIDDEN', 403, 'Tenant scope is required');
  return { schoolId: auth.user.schoolId };
}
