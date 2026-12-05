import { Router } from 'express';
import { requireAuthentication, requireRoles } from '../../middleware/auth.js';
import { AuthError } from '../auth/authErrors.js';
import { classAnalyticsQuery, parse, studentAnalyticsQuery } from './analytics.validation.js';
const parsed = (schema, value) => { const output = parse(schema, value); if (!output) throw new AuthError('INVALID_REQUEST', 400, 'Invalid request'); return output; };
const outcome = (value) => { if (!value) throw new AuthError('NOT_FOUND', 404, 'Record not found'); if (value.code === 'FORBIDDEN') throw new AuthError('FORBIDDEN', 403, 'Access denied'); return value; };
export function createAnalyticsRouter({ authService, repository }) {
  const router = Router(); router.use((_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); }); router.use(requireAuthentication(authService), requireRoles('SCHOOL_ADMIN', 'TEACHER'));
  const scope = (req) => ({ schoolId: String(req.auth.user.schoolId), auth: req.auth });
  router.get('/class', async (req, res, next) => { try { res.json(outcome(await repository.classSummary({ ...scope(req), filters: parsed(classAnalyticsQuery, req.query) }))); } catch (error) { next(error); } });
  router.get('/students/:studentId', async (req, res, next) => { try { res.json(outcome(await repository.student({ ...scope(req), filters: parsed(studentAnalyticsQuery, { ...req.query, studentId: req.params.studentId }) }))); } catch (error) { next(error); } });
  router.get('/dashboard', async (req, res, next) => { try { res.json(outcome(await repository.dashboard({ ...scope(req), filters: parsed(classAnalyticsQuery, req.query) }))); } catch (error) { next(error); } });
  return router;
}
