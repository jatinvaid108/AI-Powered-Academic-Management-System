import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { AuthError } from '../src/modules/auth/authErrors.js';

const origin = 'http://localhost:5173';
const id = '0123456789abcdef01234567';
function app(role = 'SUPER_ADMIN') {
  const repository = { dashboard: vi.fn().mockResolvedValue({ schools: { ACTIVE: 2, SUSPENDED: 1, total: 3 } }), listSchools: vi.fn().mockResolvedValue({ items: [], total: 0 }), school: vi.fn().mockResolvedValue({ _id: id, name: 'Demo' }), createSchool: vi.fn().mockResolvedValue({ _id: id, name: 'Demo', status: 'ACTIVE' }), updateSchool: vi.fn().mockResolvedValue({ _id: id, name: 'Updated' }), setSchoolStatus: vi.fn().mockResolvedValue({ _id: id, status: 'SUSPENDED' }) };
  const authService = { authenticateAccess: async () => { if (!role) throw new AuthError('INVALID_SESSION', 401, 'Authentication required'); return { user: { _id: id, role } }; }, validateCsrf: (_auth, _cookie, header) => { if (header !== 'test-csrf') throw new AuthError('CSRF_FAILED', 403, 'Request could not be verified'); } };
  return { instance: createApp({ origin, logger: { info() {}, error() {} }, isDatabaseReady: () => true, authService, platformRepo: repository }), repository };
}

describe('platform access and school management', () => {
  it('allows only authenticated Super Admin overview access', async () => {
    for (const [role, status] of [[null, 401], ['TEACHER', 403], ['SCHOOL_ADMIN', 403], ['SUPER_ADMIN', 200]]) {
      const { instance } = app(role);
      expect((await request(instance).get('/api/platform/overview')).status).toBe(status);
    }
  });
  it('validates and forwards bounded school listing options', async () => {
    const { instance, repository } = app();
    const response = await request(instance).get('/api/platform/schools?page=2&limit=5&search=Demo&status=ACTIVE&sort=name');
    expect(response.status).toBe(200);
    expect(repository.listSchools).toHaveBeenCalledWith({ page: 2, limit: 5, search: 'Demo', status: 'ACTIVE', sort: 'name' });
    expect((await request(instance).get('/api/platform/schools?limit=1000')).status).toBe(400);
  });
  it('enforces origin, CSRF, strict fields and allowed status for mutations', async () => {
    const { instance, repository } = app();
    const post = () => request(instance).post('/api/platform/schools');
    expect((await post().send({ name: 'Demo', schoolCode: 'A' })).status).toBe(403);
    expect((await post().set('Origin', origin).send({ name: 'Demo', schoolCode: 'A' })).status).toBe(403);
    expect((await post().set('Origin', origin).set('x-csrf-token', 'test-csrf').send({ name: 'Demo', schoolCode: 'A', status: 'ACTIVE' })).status).toBe(400);
    expect((await post().set('Origin', origin).set('x-csrf-token', 'test-csrf').send({ name: 'Demo', schoolCode: 'A' })).status).toBe(201);
    expect((await request(instance).patch(`/api/platform/schools/${id}/status`).set('Origin', origin).set('x-csrf-token', 'test-csrf').send({ status: 'SUSPENDED' })).status).toBe(200);
    expect(repository.setSchoolStatus).toHaveBeenCalledWith(id, 'SUSPENDED', id);
  });
});
