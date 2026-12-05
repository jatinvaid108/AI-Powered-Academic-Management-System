import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { AuthError } from '../src/modules/auth/authErrors.js';
import { DemoRequest } from '../src/modules/demoRequests/demoRequest.model.js';
import { User } from '../src/modules/users/user.model.js';
import { AuthToken } from '../src/modules/auth/authToken.model.js';
import { AuthSession } from '../src/modules/auth/authSession.model.js';

const origin = 'http://localhost:5173';
const schoolId = '0123456789abcdef01234567';
const adminId = 'abcdef0123456789abcdef01';
const demoId = '1234567890abcdef12345678';

function createRepository() {
  return {
    dashboard: vi.fn().mockResolvedValue({}), listSchools: vi.fn().mockResolvedValue({ items: [], total: 0 }), school: vi.fn().mockResolvedValue({ _id: schoolId }),
    createSchool: vi.fn(), updateSchool: vi.fn(), setSchoolStatus: vi.fn(),
    listSchoolAdmins: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 }),
    createSchoolAdmin: vi.fn().mockResolvedValue({ _id: adminId, schoolId, name: 'Admin User', email: 'admin@example.invalid', role: 'SCHOOL_ADMIN', status: 'INVITED' }),
    reissueActivation: vi.fn().mockResolvedValue({ _id: adminId, schoolId, name: 'Admin User', email: 'admin@example.invalid', role: 'SCHOOL_ADMIN', status: 'INVITED' }),
    setSchoolAdminStatus: vi.fn().mockResolvedValue({ _id: adminId, schoolId, status: 'DISABLED' }),
    listDemoRequests: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 }),
    demoRequest: vi.fn().mockResolvedValue({ _id: demoId, status: 'NEW' }),
    setDemoRequestStatus: vi.fn().mockResolvedValue({ _id: demoId, status: 'CONTACTED' }),
  };
}

function app({ role = 'SUPER_ADMIN', repository = createRepository(), activationDelivery } = {}) {
  const authService = {
    authenticateAccess: async () => {
      if (!role) throw new AuthError('INVALID_SESSION', 401, 'Authentication required');
      return { user: { _id: schoolId, role }, session: { csrfTokenDigest: 'ignored' } };
    },
    validateCsrf: (_auth, _cookie, header) => {
      if (header !== 'test-csrf') throw new AuthError('CSRF_FAILED', 403, 'Request could not be verified');
    },
  };
  return { instance: createApp({ origin, logger: { info() {}, error() {} }, isDatabaseReady: () => true, authService, platformRepo: repository, activationDelivery }), repository };
}

const protectedMutation = (instance, path, method = 'patch') => request(instance)[method](path).set('Origin', origin).set('x-csrf-token', 'test-csrf');

describe('B4 School Admin provisioning and demo inbox', () => {
  it('authorizes Super Admin only for onboarding and demo endpoints', async () => {
    for (const [role, expected] of [[null, 401], ['TEACHER', 403], ['SCHOOL_ADMIN', 403], ['SUPER_ADMIN', 200]]) {
      const { instance } = app({ role });
      expect((await request(instance).get(`/api/platform/schools/${schoolId}/admins`)).status).toBe(expected);
      expect((await request(instance).get('/api/platform/demo-requests')).status).toBe(expected);
    }
  });

  it('provisions an invited School Admin with a hashed token delivered only to the adapter', async () => {
    const deliveries = [];
    const activationDelivery = { async sendActivation(message) { deliveries.push(message); return { delivered: false, mode: 'test' }; } };
    const { instance, repository } = app({ activationDelivery });
    const response = await protectedMutation(instance, `/api/platform/schools/${schoolId}/admins`, 'post').send({ name: ' Admin User ', email: 'ADMIN@example.invalid' });
    expect(response.status).toBe(201);
    expect(response.body).toEqual(expect.objectContaining({ admin: expect.objectContaining({ status: 'INVITED', email: 'admin@example.invalid' }), activation: { delivered: false, mode: 'test', acceptedByProvider: false, deliveryStatus: 'not_sent_or_unavailable' } }));
    expect(JSON.stringify(response.body)).not.toContain(deliveries[0].token);
    expect(deliveries[0].token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(repository.createSchoolAdmin).toHaveBeenCalledWith(expect.objectContaining({ schoolId, name: 'Admin User', email: 'ADMIN@example.invalid', actorId: schoolId, activationTokenDigest: expect.stringMatching(/^[a-f0-9]{64}$/), activationExpiresAt: expect.any(Date) }));
  });

  it('validates onboarding, enforces Origin/CSRF and translates duplicate identities safely', async () => {
    const { instance, repository } = app();
    expect((await request(instance).post(`/api/platform/schools/${schoolId}/admins`).send({ name: 'Admin', email: 'a@example.invalid' })).status).toBe(403);
    expect((await protectedMutation(instance, `/api/platform/schools/${schoolId}/admins`, 'post').send({ name: 'Admin', email: 'a@example.invalid', role: 'SUPER_ADMIN' })).status).toBe(400);
    repository.createSchoolAdmin.mockRejectedValueOnce({ code: 11000 });
    const duplicate = await protectedMutation(instance, `/api/platform/schools/${schoolId}/admins`, 'post').send({ name: 'Admin', email: 'a@example.invalid' });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('DUPLICATE_ACCOUNT');
  });

  it('lists School Admins, supports only valid account transitions, and reissues only pending invitations', async () => {
    const { instance, repository } = app();
    const list = await request(instance).get(`/api/platform/schools/${schoolId}/admins?page=2&limit=5&status=INVITED&search=Admin`);
    expect(list.status).toBe(200);
    expect(repository.listSchoolAdmins).toHaveBeenCalledWith(schoolId, { page: 2, limit: 5, status: 'INVITED', search: 'Admin' });
    const status = await protectedMutation(instance, `/api/platform/schools/${schoolId}/admins/${adminId}/status`).send({ status: 'DISABLED' });
    expect(status.status).toBe(200);
    expect(repository.setSchoolAdminStatus).toHaveBeenCalledWith({ schoolId, adminId, status: 'DISABLED', actorId: schoolId });
    const reissued = await protectedMutation(instance, `/api/platform/schools/${schoolId}/admins/${adminId}/reissue-activation`, 'post').send({});
    expect(reissued.status).toBe(200);
    expect(repository.reissueActivation).toHaveBeenCalledWith(expect.objectContaining({ schoolId, adminId, actorId: schoolId, activationTokenDigest: expect.stringMatching(/^[a-f0-9]{64}$/) }));
    expect(JSON.stringify(reissued.body)).not.toMatch(/[A-Za-z0-9_-]{43}/);
    repository.reissueActivation.mockResolvedValueOnce(null);
    expect((await protectedMutation(instance, `/api/platform/schools/${schoolId}/admins/${adminId}/reissue-activation`, 'post').send({})).status).toBe(409);
    expect((await protectedMutation(instance, `/api/platform/schools/${schoolId}/admins/${adminId}/status`).send({ status: 'UNKNOWN' })).status).toBe(400);
  });

  it('lists, reads and changes demo request statuses with filtering and mutation protections', async () => {
    const { instance, repository } = app();
    const list = await request(instance).get('/api/platform/demo-requests?page=3&limit=5&status=NEW&search=demo');
    expect(list.status).toBe(200);
    expect(repository.listDemoRequests).toHaveBeenCalledWith({ page: 3, limit: 5, status: 'NEW', search: 'demo' });
    expect((await request(instance).get(`/api/platform/demo-requests/${demoId}`)).status).toBe(200);
    expect((await request(instance).patch(`/api/platform/demo-requests/${demoId}/status`).send({ status: 'CONTACTED' })).status).toBe(403);
    const changed = await protectedMutation(instance, `/api/platform/demo-requests/${demoId}/status`).send({ status: 'CONTACTED' });
    expect(changed.status).toBe(200);
    expect(repository.setDemoRequestStatus).toHaveBeenCalledWith({ id: demoId, status: 'CONTACTED', actorId: schoolId });
    repository.setDemoRequestStatus.mockResolvedValueOnce(null);
    expect((await protectedMutation(instance, `/api/platform/demo-requests/${demoId}/status`).send({ status: 'CLOSED' })).status).toBe(409);
  });

  it('defines platform follow-up fields and accepted statuses on demo requests', async () => {
    const requestDoc = new DemoRequest({ fullName: 'Demo User', workEmail: 'demo@example.invalid', institutionName: 'Demo School', requesterRole: 'Principal', submissionKey: 'a12e4567-e89b-42d3-a456-426614174000' });
    await expect(requestDoc.validate()).resolves.toBeUndefined();
    expect(requestDoc.status).toBe('NEW');
    expect(requestDoc.handledBy).toBeNull();
    expect(requestDoc.handledAt).toBeNull();
    await expect(new DemoRequest({ ...requestDoc.toObject(), status: 'UNKNOWN' }).validate()).rejects.toThrow();
  });

  it('declares the unique account/token and revocable-session indexes required by provisioning', () => {
    expect(User.schema.indexes()).toEqual(expect.arrayContaining([expect.arrayContaining([{ emailKey: 1 }, expect.objectContaining({ unique: true })])]));
    expect(AuthToken.schema.indexes()).toEqual(expect.arrayContaining([expect.arrayContaining([{ tokenDigest: 1 }, expect.objectContaining({ unique: true })])]));
    expect(AuthSession.schema.indexes()).toEqual(expect.arrayContaining([expect.arrayContaining([{ userId: 1, revokedAt: 1, expiresAt: 1 }, expect.any(Object)] )]));
  });
});
