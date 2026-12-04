import { Router } from 'express';
import { requireAuthentication, requireRoles } from '../../middleware/auth.js';
import { requireSameOrigin, requireCsrf } from '../../middleware/auth.js';
import { z } from 'zod';
import { AuthError } from '../auth/authErrors.js';
import { digestOpaqueToken, generateOpaqueToken } from '../auth/tokens.js';

const idSchema = z.string().regex(/^[a-fA-F0-9]{24}$/);
const schoolFields = { name: z.string().trim().min(1).max(160), contactEmail: z.string().trim().email().max(254).optional(), contactName: z.string().trim().max(120).optional(), timezone: z.string().trim().max(100).optional() };
const createSchool = z.object({ schoolCode: z.string().trim().min(1).max(80), ...schoolFields }).strict();
const updateSchool = z.object(schoolFields).partial().strict().refine((value) => Object.keys(value).length > 0);
const listing = z.object({ page: z.coerce.number().int().min(1).max(10000).default(1), limit: z.coerce.number().int().min(1).max(100).default(20), search: z.string().trim().max(100).optional(), status: z.enum(['ACTIVE', 'SUSPENDED']).optional(), sort: z.enum(['name', 'recent']).default('recent') }).strict();
const accountListing = z.object({ page: z.coerce.number().int().min(1).max(10000).default(1), limit: z.coerce.number().int().min(1).max(100).default(20), search: z.string().trim().max(100).optional(), status: z.enum(['INVITED', 'ACTIVE', 'DISABLED']).optional() }).strict();
const createSchoolAdmin = z.object({ name: z.string().trim().min(1).max(120), email: z.string().trim().email().max(254) }).strict();
const accountStatus = z.object({ status: z.enum(['INVITED', 'ACTIVE', 'DISABLED']) }).strict();
const demoListing = z.object({ page: z.coerce.number().int().min(1).max(10000).default(1), limit: z.coerce.number().int().min(1).max(100).default(20), search: z.string().trim().max(100).optional(), status: z.enum(['NEW', 'CONTACTED', 'CLOSED']).optional() }).strict();
const demoStatus = z.object({ status: z.enum(['NEW', 'CONTACTED', 'CLOSED']) }).strict();
const invalid = () => new AuthError('INVALID_REQUEST', 400, 'Invalid request');
const missing = () => new AuthError('NOT_FOUND', 404, 'School not found');
function parse(schema, input) { const result = schema.safeParse(input); if (!result.success) throw invalid(); return result.data; }
function fail(error, next, duplicateCode = 'DUPLICATE_SCHOOL') {
  if (error?.code !== 11000) return next(error);
  const messages = { DUPLICATE_SCHOOL: 'School code already exists', DUPLICATE_ACCOUNT: 'An account with that email already exists' };
  return next(new AuthError(duplicateCode, 409, messages[duplicateCode]));
}

const activationLifetimeMs = 7 * 24 * 60 * 60 * 1000;

export function createPlatformRouter({ authService, repository, origin, activationDelivery = { async sendActivation() { return { delivered: false, mode: 'disabled' }; } } }) {
  const router = Router();
  router.use((_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
  router.use(requireAuthentication(authService), requireRoles('SUPER_ADMIN'));
  router.get('/overview', async (_req, res, next) => {
    try { return res.json(await repository.dashboard()); } catch (error) { return next(error); }
  });
  router.get('/schools', async (req, res, next) => {
    try { return res.json(await repository.listSchools(parse(listing, req.query))); } catch (error) { return fail(error, next); }
  });
  router.get('/schools/:id', async (req, res, next) => {
    try { const school = await repository.school(parse(idSchema, req.params.id)); if (!school) throw missing(); return res.json({ school }); } catch (error) { return fail(error, next); }
  });
  router.post('/schools', requireSameOrigin(origin), requireCsrf(authService), async (req, res, next) => {
    try { const school = await repository.createSchool(parse(createSchool, req.body), req.auth.user._id); return res.status(201).json({ school }); } catch (error) { return fail(error, next); }
  });
  router.patch('/schools/:id', requireSameOrigin(origin), requireCsrf(authService), async (req, res, next) => {
    try { const school = await repository.updateSchool(parse(idSchema, req.params.id), parse(updateSchool, req.body), req.auth.user._id); if (!school) throw missing(); return res.json({ school }); } catch (error) { return fail(error, next); }
  });
  router.patch('/schools/:id/status', requireSameOrigin(origin), requireCsrf(authService), async (req, res, next) => {
    try {
      const id = parse(idSchema, req.params.id);
      const { status } = parse(z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) }).strict(), req.body);
      const school = await repository.setSchoolStatus(id, status, req.auth.user._id);
      if (!school) throw new AuthError('INVALID_TRANSITION', 409, 'School does not exist or already has that status');
      return res.json({ school });
    } catch (error) { return fail(error, next); }
  });
  router.get('/schools/:id/admins', async (req, res, next) => {
    try { return res.json(await repository.listSchoolAdmins(parse(idSchema, req.params.id), parse(accountListing, req.query))); } catch (error) { return fail(error, next); }
  });
  router.post('/schools/:id/admins', requireSameOrigin(origin), requireCsrf(authService), async (req, res, next) => {
    try {
      const body = parse(createSchoolAdmin, req.body);
      const rawToken = generateOpaqueToken();
      const expiresAt = new Date(Date.now() + activationLifetimeMs);
      const admin = await repository.createSchoolAdmin({ schoolId: parse(idSchema, req.params.id), ...body, activationTokenDigest: digestOpaqueToken(rawToken), activationExpiresAt: expiresAt, actorId: req.auth.user._id });
      if (!admin) throw missing();
      const activation = await activationDelivery.sendActivation({ user: { id: String(admin._id), name: admin.name, email: admin.email, role: admin.role, schoolId: String(admin.schoolId) }, token: rawToken, expiresAt });
      return res.status(201).json({ admin, activation: { delivered: Boolean(activation?.delivered), mode: activation?.mode ?? 'disabled' } });
    } catch (error) { return fail(error, next, 'DUPLICATE_ACCOUNT'); }
  });
  router.post('/schools/:schoolId/admins/:adminId/reissue-activation', requireSameOrigin(origin), requireCsrf(authService), async (req, res, next) => {
    try {
      const schoolId = parse(idSchema, req.params.schoolId);
      const rawToken = generateOpaqueToken();
      const expiresAt = new Date(Date.now() + activationLifetimeMs);
      const admin = await repository.reissueActivation({ schoolId, adminId: parse(idSchema, req.params.adminId), activationTokenDigest: digestOpaqueToken(rawToken), activationExpiresAt: expiresAt, actorId: req.auth.user._id });
      if (!admin) throw new AuthError('INVALID_TRANSITION', 409, 'Activation can only be reissued to an invited School Admin');
      const activation = await activationDelivery.sendActivation({ user: { id: String(admin._id), name: admin.name, email: admin.email, role: admin.role, schoolId: String(admin.schoolId) }, token: rawToken, expiresAt });
      return res.json({ admin, activation: { delivered: Boolean(activation?.delivered), mode: activation?.mode ?? 'disabled' } });
    } catch (error) { return fail(error, next); }
  });
  router.patch('/schools/:schoolId/admins/:adminId/status', requireSameOrigin(origin), requireCsrf(authService), async (req, res, next) => {
    try {
      const admin = await repository.setSchoolAdminStatus({ schoolId: parse(idSchema, req.params.schoolId), adminId: parse(idSchema, req.params.adminId), status: parse(accountStatus, req.body).status, actorId: req.auth.user._id });
      if (!admin) throw new AuthError('INVALID_TRANSITION', 409, 'School Admin does not exist or cannot make that status transition');
      return res.json({ admin });
    } catch (error) { return fail(error, next); }
  });
  router.get('/demo-requests', async (req, res, next) => {
    try { return res.json(await repository.listDemoRequests(parse(demoListing, req.query))); } catch (error) { return fail(error, next); }
  });
  router.get('/demo-requests/:id', async (req, res, next) => {
    try { const demoRequest = await repository.demoRequest(parse(idSchema, req.params.id)); if (!demoRequest) throw new AuthError('NOT_FOUND', 404, 'Demo request not found'); return res.json({ demoRequest }); } catch (error) { return fail(error, next); }
  });
  router.patch('/demo-requests/:id/status', requireSameOrigin(origin), requireCsrf(authService), async (req, res, next) => {
    try {
      const demoRequest = await repository.setDemoRequestStatus({ id: parse(idSchema, req.params.id), status: parse(demoStatus, req.body).status, actorId: req.auth.user._id });
      if (!demoRequest) throw new AuthError('INVALID_TRANSITION', 409, 'Demo request does not exist or already has that status');
      return res.json({ demoRequest });
    } catch (error) { return fail(error, next); }
  });
  return router;
}
