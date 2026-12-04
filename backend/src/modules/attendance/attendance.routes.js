import { Router } from 'express';
import { requireAuthentication, requireCsrf, requireRoles, requireSameOrigin } from '../../middleware/auth.js';
import { AuthError } from '../auth/authErrors.js';
import { objectId, parse } from '../admin/admin.validation.js';
import { requireAttendanceAccess } from '../teacher/teacher.authorization.js';
import { correctionWrite, historyQuery, registerQuery, registerWrite } from './attendance.validation.js';

const invalid = () => new AuthError('INVALID_REQUEST', 400, 'Invalid request');
const missing = () => new AuthError('NOT_FOUND', 404, 'Record not found');
const forbidden = () => new AuthError('FORBIDDEN', 403, 'Access denied');
const conflict = (code = 'ATTENDANCE_CONFLICT', message = 'The attendance change is not allowed') => new AuthError(code, 409, message);
const parseOrThrow = (schema, value) => { const parsed = parse(schema, value); if (!parsed) throw invalid(); return parsed; };
function outcome(result) { if (!result) throw missing(); if (result.code === 'INELIGIBLE_STUDENT') throw conflict('INELIGIBLE_STUDENT', 'Student is not eligible for this register'); if (result.code === 'INCOMPLETE_REGISTER') throw conflict('INCOMPLETE_REGISTER', 'All eligible students must be marked before submission'); if (result.code === 'VERSION_CONFLICT') throw conflict('VERSION_CONFLICT', 'The register has changed or is no longer editable'); return result; }

export function createAttendanceRouter({ authService, repository, origin, attendanceAuthorizer = requireAttendanceAccess }) {
  const router = Router();
  router.use((_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
  router.use(requireAuthentication(authService), requireRoles('SCHOOL_ADMIN', 'TEACHER'));
  const scope = (req) => ({ schoolId: String(req.auth.user.schoolId), actorId: req.auth.user._id });
  const authorize = async (req, query) => attendanceAuthorizer({ auth: req.auth, sessionId: query.sessionId, classId: query.classId, dateKey: query.date, throughDate: query.throughDate });
  const mutate = [requireSameOrigin(origin), requireCsrf(authService)];
  router.get('/roster', async (req, res, next) => { try { const query = parseOrThrow(registerQuery, req.query); await authorize(req, query); const result = await repository.roster({ ...scope(req), sessionId: query.sessionId, classId: query.classId, dateKey: query.date }); if (!result) throw missing(); return res.json(result); } catch (error) { return next(error); } });
  router.post('/registers', ...mutate, async (req, res, next) => { try { const query = parseOrThrow(registerQuery, req.query); await authorize(req, query); const result = outcome(await repository.save({ ...scope(req), sessionId: query.sessionId, classId: query.classId, dateKey: query.date, data: parseOrThrow(registerWrite, req.body) })); return res.status(201).json(result); } catch (error) { return next(error?.code === 11000 ? conflict('DUPLICATE_ATTENDANCE', 'Attendance already exists for this student and date') : error); } });
  router.patch('/registers/:id', ...mutate, async (req, res, next) => { try { const query = parseOrThrow(registerQuery, req.query); await authorize(req, query); const result = outcome(await repository.save({ ...scope(req), registerId: parseOrThrow(objectId, req.params.id), sessionId: query.sessionId, classId: query.classId, dateKey: query.date, data: parseOrThrow(registerWrite, req.body) })); return res.json(result); } catch (error) { return next(error?.code === 11000 ? conflict('DUPLICATE_ATTENDANCE', 'Attendance already exists for this student and date') : error); } });
  router.post('/registers/:id/corrections', ...mutate, async (req, res, next) => { try { if (req.auth.user.role !== 'SCHOOL_ADMIN') throw forbidden(); const result = outcome(await repository.correct({ ...scope(req), registerId: parseOrThrow(objectId, req.params.id), data: parseOrThrow(correctionWrite, req.body) })); return res.json(result); } catch (error) { return next(error); } });
  router.get('/registers', async (req, res, next) => { try { const filters = parseOrThrow(historyQuery, req.query); if (req.auth.user.role === 'TEACHER') { if (!filters.sessionId || !filters.classId || !filters.fromDate) throw invalid(); await authorize(req, { sessionId: filters.sessionId, classId: filters.classId, date: filters.fromDate, throughDate: filters.toDate ?? filters.fromDate }); } return res.json(await repository.listRegisters({ schoolId: scope(req).schoolId, filters })); } catch (error) { return next(error); } });
  router.get('/summary', async (req, res, next) => { try { const filters = parseOrThrow(historyQuery, req.query); if (req.auth.user.role === 'TEACHER') { if (!filters.sessionId || !filters.classId || !filters.fromDate) throw invalid(); await authorize(req, { sessionId: filters.sessionId, classId: filters.classId, date: filters.fromDate, throughDate: filters.toDate ?? filters.fromDate }); } return res.json(await repository.summary({ schoolId: scope(req).schoolId, filters })); } catch (error) { return next(error); } });
  return router;
}
