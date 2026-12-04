import { Router } from 'express';
import { requireAuthentication, requireCsrf, requireRoles, requireSameOrigin } from '../../middleware/auth.js';
import { objectId } from '../admin/admin.validation.js';
import { AuthError } from '../auth/authErrors.js';
import { writeReportCardPdf } from './reportCardPdf.service.js';
import { classDraftRequest, parse, reportCardList, reportCardSupersede, reportDraftRequest } from './reportCard.validation.js';

const invalid = () => new AuthError('INVALID_REQUEST', 400, 'Invalid request');
const parseOrThrow = (schema, value) => { const output = parse(schema, value); if (!output) throw invalid(); return output; };
function outcome(value) {
  if (!value) throw new AuthError('NOT_FOUND', 404, 'Record not found');
  if (value.code === 'FORBIDDEN') throw new AuthError('FORBIDDEN', 403, 'Access denied');
  if (value.code === 'INELIGIBLE_STUDENT') throw new AuthError('INELIGIBLE_STUDENT', 409, 'Student is not eligible for this report');
  if (value.code === 'EXAMINATION_NOT_READY') throw new AuthError('EXAMINATION_NOT_READY', 409, 'The examination needs dated subject configurations');
  if (value.code === 'INCOMPLETE_RESULTS') throw new AuthError('INCOMPLETE_RESULTS', 409, 'The report has incomplete academic data');
  if (value.code === 'REPORT_CARD_ALREADY_ISSUED') throw new AuthError('REPORT_CARD_ALREADY_ISSUED', 409, 'An official report card is already current for this student and examination');
  if (value.code === 'REPORT_CARD_NOT_CURRENT' || value.code === 'REPORT_CARD_NOT_AMENDABLE') throw new AuthError(value.code, 409, 'This report card cannot be superseded with the current result');
  if (value.code === 'INVALID_ACADEMIC_CONTEXT') throw new AuthError('INVALID_ACADEMIC_CONTEXT', 409, 'The report academic context is invalid');
  return value;
}

export function createReportCardRouter({ authService, repository, origin, academicPolicy }) {
  const router = Router();
  router.use((_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
  router.use(requireAuthentication(authService), requireRoles('SCHOOL_ADMIN', 'TEACHER'));
  const scope = (req) => ({ schoolId: String(req.auth.user.schoolId), actorId: req.auth.user._id, auth: req.auth });
  const mutate = [requireSameOrigin(origin), requireCsrf(authService)];
  router.get('/', async (req, res, next) => { try { res.json(await repository.list({ ...scope(req), filters: parseOrThrow(reportCardList, req.query) })); } catch (error) { next(error); } });
  router.post('/drafts', ...mutate, async (req, res, next) => { try { res.status(200).json({ report: outcome(await repository.draft({ ...scope(req), ...parseOrThrow(reportDraftRequest, req.body), policy: academicPolicy })) }); } catch (error) { next(error); } });
  router.post('/drafts/class', ...mutate, async (req, res, next) => { try { res.json(outcome(await repository.classDrafts({ ...scope(req), ...parseOrThrow(classDraftRequest, req.body), policy: academicPolicy }))); } catch (error) { next(error); } });
  router.post('/drafts/pdf', ...mutate, async (req, res, next) => { try { const report = outcome(await repository.draft({ ...scope(req), ...parseOrThrow(reportDraftRequest, req.body), policy: academicPolicy })); return writeReportCardPdf(res, report); } catch (error) { return next(error); } });
  router.post('/drafts/issue', ...mutate, requireRoles('SCHOOL_ADMIN'), async (req, res, next) => { try { const draft = outcome(await repository.draft({ ...scope(req), ...parseOrThrow(reportDraftRequest, req.body), policy: academicPolicy })); return res.status(201).json({ reportCard: outcome(await repository.issue({ ...scope(req), draft, policy: academicPolicy })) }); } catch (error) { return next(error); } });
  router.post('/:id/supersede', ...mutate, requireRoles('SCHOOL_ADMIN'), async (req, res, next) => { try { const input = parseOrThrow(reportCardSupersede, req.body); const draft = outcome(await repository.draft({ ...scope(req), ...input, policy: academicPolicy })); return res.status(201).json({ reportCard: outcome(await repository.supersede({ ...scope(req), priorId: parseOrThrow(objectId, req.params.id), draft, policy: academicPolicy, reason: input.reason })) }); } catch (error) { return next(error); } });
  router.get('/:id', async (req, res, next) => { try { res.json({ reportCard: outcome(await repository.issued({ ...scope(req), id: parseOrThrow(objectId, req.params.id) })) }); } catch (error) { next(error); } });
  router.get('/:id/pdf', async (req, res, next) => { try { const report = outcome(await repository.issued({ ...scope(req), id: parseOrThrow(objectId, req.params.id) })); const snapshot = { ...report.snapshot, issuedAt: report.issuedAt, version: report.version }; await repository.recordExport?.({ schoolId: String(req.auth.user.schoolId), actorId: req.auth.user._id, reportCardId: report._id }); return writeReportCardPdf(res, snapshot, { official: true }); } catch (error) { return next(error); } });
  return router;
}
