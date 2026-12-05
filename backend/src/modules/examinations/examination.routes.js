import { Router } from 'express';
import { requireAuthentication, requireCsrf, requireRoles, requireSameOrigin } from '../../middleware/auth.js';
import { objectId } from '../admin/admin.validation.js';
import { AuthError } from '../auth/authErrors.js';
import { examinationCreate, examinationList, examinationReopen, examinationTransition, examinationUpdate, markCorrection, markRosterQuery, marksWrite, parse, resultQuery } from './examination.validation.js';

const invalid = () => new AuthError('INVALID_REQUEST', 400, 'Invalid request');
const missing = () => new AuthError('NOT_FOUND', 404, 'Record not found');
const forbidden = () => new AuthError('FORBIDDEN', 403, 'Access denied');
const conflict = (code, message = 'The examination change is not allowed') => new AuthError(code, 409, message);
const parseOrThrow = (schema, value) => { const parsed = parse(schema, value); if (!parsed) throw invalid(); return parsed; };
function outcome(result) {
  if (!result) throw missing();
  if (result.code === 'FORBIDDEN') throw forbidden();
  if (result.code === 'INVALID_ACADEMIC_CONTEXT') throw conflict('INVALID_ACADEMIC_CONTEXT', 'The examination references are not valid');
  if (result.code === 'DUPLICATE_EXAMINATION') throw conflict('DUPLICATE_EXAMINATION', 'An examination with this name already exists in the session');
  if (result.code === 'EXAMINATION_HAS_MARKS') throw conflict('EXAMINATION_HAS_MARKS', 'Examination settings cannot change after marks exist');
  if (result.code === 'EXAMINATION_NOT_READY') throw conflict('EXAMINATION_NOT_READY', 'An active session and dated subject configurations are required');
  if (result.code === 'INCOMPLETE_RESULTS') throw conflict('INCOMPLETE_RESULTS', 'All eligible students need submitted marks before finalization');
  if (result.code === 'INELIGIBLE_STUDENT') throw conflict('INELIGIBLE_STUDENT', 'A student is not eligible for this examination subject');
  if (result.code === 'INVALID_MARK') throw conflict('INVALID_MARK', 'Marks must not exceed the configured maximum');
  if (result.code === 'INVALID_TRANSITION') throw conflict('INVALID_TRANSITION', 'The examination status change is not allowed');
  if (result.code === 'VERSION_CONFLICT') throw conflict('VERSION_CONFLICT', 'The examination or mark has changed; reload and try again');
  return result;
}

export function createExaminationRouter({ authService, repository, origin }) {
  const router = Router();
  router.use((_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
  router.use(requireAuthentication(authService), requireRoles('SCHOOL_ADMIN', 'TEACHER'));
  const scope = (req) => ({ schoolId: String(req.auth.user.schoolId), actorId: req.auth.user._id, auth: req.auth });
  const mutate = [requireSameOrigin(origin), requireCsrf(authService)];
  router.get('/', async (req, res, next) => { try { return res.json(await repository.list({ ...scope(req), filters: parseOrThrow(examinationList, req.query) })); } catch (error) { return next(error); } });
  router.post('/', ...mutate, requireRoles('SCHOOL_ADMIN'), async (req, res, next) => { try { return res.status(201).json(outcome(await repository.create({ ...scope(req), data: parseOrThrow(examinationCreate, req.body) }))); } catch (error) { return next(error); } });
  router.get('/:examId', async (req, res, next) => { try {
    const access = parseOrThrow(markRosterQuery.partial().strict(), req.query);
    return res.json(outcome(await repository.view({ ...scope(req), examId: parseOrThrow(objectId, req.params.examId), classId: access.classId, subjectId: access.subjectId })));
  } catch (error) { return next(error); } });
  router.patch('/:examId', ...mutate, requireRoles('SCHOOL_ADMIN'), async (req, res, next) => { try { return res.json(outcome(await repository.update({ ...scope(req), examId: parseOrThrow(objectId, req.params.examId), data: parseOrThrow(examinationUpdate, req.body) }))); } catch (error) { return next(error); } });
  router.patch('/:examId/status', ...mutate, requireRoles('SCHOOL_ADMIN'), async (req, res, next) => { try { return res.json(outcome(await repository.transition({ ...scope(req), examId: parseOrThrow(objectId, req.params.examId), data: parseOrThrow(examinationTransition, req.body) }))); } catch (error) { return next(error); } });
  router.post('/:examId/reopen', ...mutate, requireRoles('SCHOOL_ADMIN'), async (req, res, next) => { try { return res.json(outcome(await repository.reopen({ ...scope(req), examId: parseOrThrow(objectId, req.params.examId), data: parseOrThrow(examinationReopen, req.body) }))); } catch (error) { return next(error); } });
  router.get('/:examId/roster', async (req, res, next) => { try { const query = parseOrThrow(markRosterQuery, req.query); return res.json(outcome(await repository.subjectRoster({ ...scope(req), examId: parseOrThrow(objectId, req.params.examId), ...query }))); } catch (error) { return next(error); } });
  router.put('/:examId/marks', ...mutate, async (req, res, next) => { try { return res.json(outcome(await repository.saveMarks({ ...scope(req), examId: parseOrThrow(objectId, req.params.examId), data: parseOrThrow(marksWrite, req.body) }))); } catch (error) { return next(error?.code === 11000 ? conflict('DUPLICATE_MARK', 'A mark already exists for this student and subject') : error); } });
  router.post('/:examId/marks/:markId/corrections', ...mutate, requireRoles('SCHOOL_ADMIN'), async (req, res, next) => { try { return res.json(outcome(await repository.correctMark({ ...scope(req), examId: parseOrThrow(objectId, req.params.examId), markId: parseOrThrow(objectId, req.params.markId), data: parseOrThrow(markCorrection, req.body) }))); } catch (error) { return next(error); } });
  router.get('/:examId/results', async (req, res, next) => { try { return res.json(outcome(await repository.results({ ...scope(req), examId: parseOrThrow(objectId, req.params.examId), filters: parseOrThrow(resultQuery, req.query) }))); } catch (error) { return next(error); } });
  return router;
}
