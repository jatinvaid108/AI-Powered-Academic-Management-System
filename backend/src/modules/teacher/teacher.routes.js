import { Router } from 'express';
import { requireAuthentication, requireRoles } from '../../middleware/auth.js';
import { AuthError } from '../auth/authErrors.js';
import { objectId, parse } from '../admin/admin.validation.js';
import { teacherClassQuery, teacherList } from './teacher.validation.js';
import { classAnalyticsQuery, parse as parseAnalytics } from '../analytics/analytics.validation.js';

const invalid = () => new AuthError('INVALID_REQUEST', 400, 'Invalid request');
const missing = () => new AuthError('NOT_FOUND', 404, 'Record not found');
const forbidden = () => new AuthError('FORBIDDEN', 403, 'Access denied');
const parseOrThrow = (schema, value) => { const parsed = parse(schema, value); if (!parsed) throw invalid(); return parsed; };

export function createTeacherRouter({ authService, repository, analyticsRepository }) {
  const router = Router();
  router.use((_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
  router.use(requireAuthentication(authService), requireRoles('TEACHER'));
  const scope = (req) => ({ schoolId: String(req.auth.user.schoolId), teacherId: req.auth.user._id });
  router.get('/overview', async (req, res, next) => { try { const overviewQuery = parseOrThrow(teacherList, req.query); const dashboard = await repository.dashboard({ ...scope(req), dateKey: overviewQuery.date }); if (!overviewQuery.sessionId && !overviewQuery.classId) return res.json(dashboard); if (!overviewQuery.sessionId || !overviewQuery.classId) throw invalid(); const filters = parseAnalytics(classAnalyticsQuery, { sessionId: overviewQuery.sessionId, classId: overviewQuery.classId }); if (!filters) throw invalid(); return res.json({ ...dashboard, academicAnalytics: await analyticsRepository?.classSummary?.({ schoolId: scope(req).schoolId, auth: req.auth, filters }) ?? null }); } catch (error) { return next(error); } });
  router.get('/classes', async (req, res, next) => { try { return res.json(await repository.classes({ ...scope(req), filters: parseOrThrow(teacherList, req.query) })); } catch (error) { return next(error); } });
  router.get('/classes/:classId/students', async (req, res, next) => { try { const result = await repository.roster({ ...scope(req), classId: parseOrThrow(objectId, req.params.classId), dateKey: parseOrThrow(teacherClassQuery, req.query).date }); if (!result) throw missing(); if (result.forbidden) throw forbidden(); return res.json(result); } catch (error) { return next(error); } });
  router.get('/students', async (req, res, next) => { try { return res.json(await repository.students({ ...scope(req), filters: parseOrThrow(teacherList, req.query) })); } catch (error) { return next(error); } });
  router.get('/students/:studentId', async (req, res, next) => { try { const query = parseOrThrow(teacherList.pick({ sessionId: true, classId: true, date: true }), req.query); if (!query.sessionId || !query.classId) throw invalid(); const result = await repository.studentDetail({ ...scope(req), studentId: parseOrThrow(objectId, req.params.studentId), sessionId: query.sessionId, classId: query.classId, dateKey: query.date }); if (!result) throw forbidden(); return res.json(result); } catch (error) { return next(error); } });
  return router;
}
