import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAuthentication, requireCsrf, requireRoles, requireSameOrigin } from '../../middleware/auth.js';
import { objectId } from '../admin/admin.validation.js';
import { AuthError } from '../auth/authErrors.js';
import { generateInsight, insightList, manualRemark, parse, reviewInsight } from './insights.validation.js';

const parsed = (schema, value) => { const output = parse(schema, value); if (!output) throw new AuthError('INVALID_REQUEST', 400, 'Invalid request'); return output; };
const outcome = (value) => { if (!value) throw new AuthError('NOT_FOUND', 404, 'Record not found'); if (value.code === 'FORBIDDEN') throw new AuthError('FORBIDDEN', 403, 'Access denied'); if (value.code === 'INSIGHT_POLICY_REQUIRED') throw new AuthError('INSIGHT_POLICY_REQUIRED', 409, 'Insight rules require approved configuration'); if (value.code === 'INSIGHT_NOT_REVIEWABLE') throw new AuthError('INSIGHT_NOT_REVIEWABLE', 409, 'This insight cannot be reviewed'); if (value.code === 'INSIGHT_REVIEW_TEXT_REQUIRED') throw new AuthError('INSIGHT_REVIEW_TEXT_REQUIRED', 400, 'Approved insights require reviewed text'); if (value.code === 'INSIGHT_STALE') throw new AuthError('INSIGHT_STALE', 409, 'The academic evidence changed before review'); return value; };
const providerError = (error) => { if (typeof error?.code === 'string' && error.code.startsWith('AI_')) return new AuthError(error.code, error.code === 'AI_INVALID_OUTPUT' ? 502 : 503, 'AI generation is currently unavailable'); return error; };
export function createInsightsRouter({ authService, repository, origin, generationLimit = 10 }) {
  const router = Router();
  router.use((_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
  router.use(requireAuthentication(authService), requireRoles('SCHOOL_ADMIN', 'TEACHER'));
  const scope = (req) => ({ schoolId: String(req.auth.user.schoolId), auth: req.auth, actorId: req.auth.user._id });
  const mutate = [requireSameOrigin(origin), requireCsrf(authService)];
  router.get('/', async (req, res, next) => { try { res.json(await repository.list({ ...scope(req), filters: parsed(insightList, req.query) })); } catch (error) { next(error); } });
  router.get('/:id', async (req, res, next) => { try { res.json({ insight: outcome(await repository.detail({ ...scope(req), id: parsed(objectId, req.params.id) })) }); } catch (error) { next(error); } });
  router.post('/generate', ...mutate, rateLimit({ windowMs: 60_000, limit: generationLimit, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: { code: 'RATE_LIMITED', message: 'Too many insight-generation requests' } } }), async (req, res, next) => { try { res.status(201).json(outcome(await repository.generate({ ...scope(req), filters: parsed(generateInsight, req.body) }))); } catch (error) { next(providerError(error)); } });
  router.post('/manual-remarks', ...mutate, async (req, res, next) => { try { const input = parsed(manualRemark, req.body); res.status(201).json({ insight: outcome(await repository.createManualRemark({ ...scope(req), filters: input, text: input.text })) }); } catch (error) { next(error); } });
  router.patch('/:id/review', ...mutate, async (req, res, next) => { try { res.json({ insight: outcome(await repository.review({ ...scope(req), id: parsed(objectId, req.params.id), ...parsed(reviewInsight, req.body) })) }); } catch (error) { next(error); } });
  return router;
}
