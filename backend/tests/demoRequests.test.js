import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { DemoRequest } from '../src/modules/demoRequests/demoRequest.model.js';
import { demoRequestRepository, DuplicateSubmissionError, PersistenceUnavailableError } from '../src/modules/demoRequests/demoRequest.repository.js';

const key = 'a12e4567-e89b-42d3-a456-426614174000';
const data = { fullName: ' Demo User ', workEmail: 'demo@example.invalid', institutionName: ' Demo School ', requesterRole: 'Principal' };
const logger = { info() {}, error() {} };
const appWith = (repository) => createApp({ origin: 'http://localhost:5173', logger, isDatabaseReady: () => true, demoRequestRepository: repository });
const post = (app) => request(app).post('/api/demo-requests').set('Idempotency-Key', key);
afterEach(() => vi.restoreAllMocks());

describe('demo requests', () => {
  it('persists validated, trimmed fields and returns no personal data', async () => {
    const create = vi.fn().mockResolvedValue(undefined);
    const response = await post(appWith({ create })).send({ ...data, priorities: '  ' });
    expect(response.status).toBe(201);
    expect(response.body).toEqual({ message: 'Request received' });
    expect(create).toHaveBeenCalledWith({ ...data, fullName: 'Demo User', institutionName: 'Demo School', priorities: undefined, submissionKey: key });
  });
  it('declares the collection, required fields and indexes without connecting to MongoDB', async () => {
    const doc = new DemoRequest({ ...data, submissionKey: key });
    await expect(doc.validate()).resolves.toBeUndefined();
    expect(doc.status).toBe('NEW');
    expect(DemoRequest.collection.collectionName).toBe('demoRequests');
    expect(DemoRequest.schema.indexes()).toEqual(expect.arrayContaining([
      expect.arrayContaining([{ submissionKey: 1 }, expect.objectContaining({ unique: true })]),
      expect.arrayContaining([{ status: 1, createdAt: -1 }]),
    ]));
    await expect(new DemoRequest({ submissionKey: key }).validate()).rejects.toThrow();
  });
  it('rejects missing fields, invalid email, excess fields, oversized values and invalid keys', async () => {
    const create = vi.fn();
    const app = appWith({ create });
    for (const payload of [{ ...data, fullName: ' ' }, { ...data, workEmail: 'bad' }, { ...data, status: 'CLOSED' }, { ...data, priorities: 'x'.repeat(1001) }]) {
      expect((await post(app).send(payload)).status).toBe(400);
    }
    expect((await request(app).post('/api/demo-requests').set('Idempotency-Key', 'invalid').send(data)).status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });
  it('reports duplicate and unavailable persistence without claiming success', async () => {
    const duplicate = await post(appWith({ create: vi.fn().mockRejectedValue(new DuplicateSubmissionError()) })).send(data);
    const failure = await post(appWith({ create: vi.fn().mockRejectedValue(new PersistenceUnavailableError()) })).send(data);
    expect(duplicate.status).toBe(409);
    expect(failure.status).toBe(503);
    expect(failure.body.error.code).toBe('SERVICE_UNAVAILABLE');
  });
  it('limits repeated public submissions and does not expose an inquiry list', async () => {
    const app = appWith({ create: vi.fn().mockResolvedValue(undefined) });
    for (let i = 0; i < 5; i++) expect((await post(app).send(data)).status).toBe(201);
    expect((await post(app).send(data)).status).toBe(429);
    expect((await request(app).get('/api/demo-requests')).status).toBe(404);
  });
  it('requires the unique index before persistence and translates duplicate database errors', async () => {
    const indexes = vi.spyOn(DemoRequest.collection, 'indexes').mockResolvedValue([]);
    const create = vi.spyOn(DemoRequest, 'create').mockResolvedValue({});
    await expect(demoRequestRepository.create({})).rejects.toBeInstanceOf(PersistenceUnavailableError);
    expect(create).not.toHaveBeenCalled();
    indexes.mockResolvedValue([{ key: { submissionKey: 1 }, unique: true, partialFilterExpression: { submissionKey: { $type: 'string' } } }]);
    await expect(demoRequestRepository.create(data)).resolves.toBeUndefined();
    expect(create).toHaveBeenCalledWith(data);
    create.mockRejectedValue({ code: 11000 });
    await expect(demoRequestRepository.create({})).rejects.toBeInstanceOf(DuplicateSubmissionError);
    create.mockRejectedValue(new Error('private database details'));
    await expect(demoRequestRepository.create({})).rejects.toBeInstanceOf(PersistenceUnavailableError);
  });
  it.todo('verifies real isolated MongoDB persistence, indexes, and concurrent duplicate submissions');
});
