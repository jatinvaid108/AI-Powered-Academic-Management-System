import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

const logger = { info() {}, error() {} };
const app = (ready) => createApp({ origin: 'http://localhost:5173', logger, isDatabaseReady: () => ready });

describe('API foundation', () => {
  it('reports readiness without sensitive details', async () => {
    const response = await request(app(true)).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ready' });
    expect(response.headers['cache-control']).toBe('no-store');
  });
  it('reports database unavailability', async () => {
    const response = await request(app(false)).get('/api/health');
    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: 'unavailable' });
  });
  it('returns a safe API 404', async () => {
    const response = await request(app(true)).get('/api/missing');
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
  it('rejects malformed and oversized JSON', async () => {
    const malformed = await request(app(true)).post('/api/missing').set('Content-Type', 'application/json').send('{');
    const oversized = await request(app(true)).post('/api/missing').send({ data: 'x'.repeat(17000) });
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('INVALID_JSON');
    expect(oversized.status).toBe(413);
    expect(oversized.body.error.code).toBe('BODY_TOO_LARGE');
  });
  it('hides unexpected internal error details', async () => {
    const failing = createApp({ origin: 'http://localhost:5173', logger, isDatabaseReady: () => { throw new Error('sensitive internal detail'); } });
    const response = await request(failing).get('/api/health');
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
  });
  it('rejects unsupported request encodings safely', async () => {
    const response = await request(app(true)).post('/api/missing').set('Content-Type', 'application/json').set('Content-Encoding', 'unsupported').send('{}');
    expect(response.status).toBe(415);
    expect(response.body.error.code).toBe('UNSUPPORTED_ENCODING');
  });
  it('does not log raw paths or query values', async () => {
    const spy = vi.fn();
    const instance = createApp({ origin: 'http://localhost:5173', logger: { info: spy, error() {} }, isDatabaseReady: () => true });
    await request(instance).get('/api/private-example?token=private-example');
    expect(spy).toHaveBeenCalled();
    expect(JSON.stringify(spy.mock.calls)).not.toContain('private-example');
  });
  it('delegates errors when response headers were already sent', () => {
    const next = vi.fn();
    const error = new Error('stream interrupted');
    errorHandler(logger)(error, {}, { headersSent: true }, next);
    expect(next).toHaveBeenCalledWith(error);
  });
});
