import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, ApiError, onSessionExpired } from './apiClient.js';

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

  it('coordinates concurrent refresh and sends CSRF on refresh and retried mutations', async () => {
    document.cookie = 'cw_csrf=synthetic-csrf; path=/';
    let releaseRefresh;
    const refresh = new Promise((resolve) => {
      releaseRefresh = resolve;
    });
    let requests = 0;
    const fetch = vi.fn((url) => {
      if (url.endsWith('/auth/refresh')) return refresh;
      requests += 1;
      return Promise.resolve(
        requests <= 2
          ? jsonResponse(401, { error: { code: 'INVALID_SESSION' } })
          : jsonResponse(200, { saved: true }),
      );
    });
    vi.stubGlobal('fetch', fetch);
    const first = apiRequest('/platform/schools/1', {
      method: 'PATCH',
      body: { name: 'Synthetic' },
    });
    const second = apiRequest('/platform/overview');
    await vi.waitFor(() =>
      expect(fetch.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1),
    );
    releaseRefresh(jsonResponse(200, { user: { id: 'synthetic' } }));
    await Promise.all([first, second]);
    for (const [, options] of fetch.mock.calls.filter(
      ([, options]) => options.method === 'POST' || options.method === 'PATCH',
    )) {
      expect(options.headers.get('X-CSRF-Token')).toBe('synthetic-csrf');
    }
    document.cookie = 'cw_csrf=; path=/; max-age=0';
  });

  it('restores /auth/me via refresh and emits expiry only for invalid sessions', async () => {
    const expired = vi.fn();
    const unsubscribe = onSessionExpired(expired);
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(jsonResponse(401, {}))
        .mockResolvedValueOnce(jsonResponse(401, {})),
    );
    await expect(apiRequest('/auth/me')).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
    expect(expired).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('keeps a server failure after successful refresh and does not retry wrong passwords', async () => {
    const expired = vi.fn();
    const unsubscribe = onSessionExpired(expired);
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(401, {}))
      .mockResolvedValueOnce(jsonResponse(200, {}))
      .mockResolvedValueOnce(
        jsonResponse(503, {
          error: { code: 'SERVICE_UNAVAILABLE', message: 'Service unavailable' },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(401, {
          error: { code: 'INVALID_CREDENTIALS', message: 'Invalid current password' },
        }),
      );
    vi.stubGlobal('fetch', fetch);
    await expect(apiRequest('/platform/overview')).rejects.toMatchObject({
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
    });
    await expect(
      apiRequest('/auth/change-password', { method: 'POST', body: {} }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(expired).not.toHaveBeenCalled();
    unsubscribe();
  });
});
