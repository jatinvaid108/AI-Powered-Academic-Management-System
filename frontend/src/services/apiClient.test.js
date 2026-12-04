import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, ApiError } from './apiClient.js';

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('apiRequest', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('adds cookie credentials and normalizes API errors', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        jsonResponse(403, { error: { code: 'FORBIDDEN', message: 'Access denied.' } }),
      );
    vi.stubGlobal('fetch', fetch);
    await expect(apiRequest('/admin/overview')).rejects.toMatchObject({
      code: 'FORBIDDEN',
      status: 403,
      message: 'Access denied.',
    });
    expect(fetch.mock.calls[0][1].credentials).toBe('include');
  });

  it('refreshes once and retries a protected request after a 401', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(401, { error: { code: 'UNAUTHENTICATED', message: 'Sign in.' } }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { user: { id: '1' } }))
      .mockResolvedValueOnce(jsonResponse(200, { students: { total: 1 } }));
    vi.stubGlobal('fetch', fetch);
    await expect(apiRequest('/admin/overview')).resolves.toEqual({ students: { total: 1 } });
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      '/api/admin/overview',
      '/api/auth/refresh',
      '/api/admin/overview',
    ]);
  });

  it('does not refresh unauthenticated auth calls', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(401, {
          error: { code: 'INVALID_CREDENTIALS', message: 'Invalid credentials.' },
        }),
      ),
    );
    await expect(apiRequest('/auth/login', { method: 'POST', body: {} })).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
