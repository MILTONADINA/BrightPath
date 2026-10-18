import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  refreshSession: vi.fn(),
}));

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: { auth },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn() },
}));

import { replayRequest, type QueuedRequest } from '@/lib/offline/offline-replay';
import { prodConsole } from '@/lib/production-logger';

const request = (): QueuedRequest => ({
  id: 'queued-1',
  url: '/api/v1/sync/students',
  method: 'POST',
  headers: { Authorization: 'Bearer stale-token', 'Content-Type': 'application/json' },
  body: '{}',
  timestamp: 1,
  retryCount: 0,
});

describe('offline replay resolved auth failures', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', fetchMock);
    auth.getSession.mockResolvedValue({
      data: { session: { access_token: 'current-token' } }, error: null,
    });
    auth.refreshSession.mockResolvedValue({
      data: { session: null }, error: null,
    });
  });

  it('removes a captured stale token when getSession resolves an error', async () => {
    const sessionError = new Error('auth unavailable');
    auth.getSession.mockResolvedValueOnce({
      data: { session: null }, error: sessionError,
    });
    fetchMock.mockResolvedValueOnce({ ok: true, status: 200 });

    await expect(replayRequest(request())).resolves.toEqual({ kind: 'success' });

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][1].headers).toEqual({
      'Content-Type': 'application/json',
    });
    expect(auth.refreshSession).not.toHaveBeenCalled();
    expect(prodConsole.warn).toHaveBeenCalledWith(
      '[Offline Queue] Could not refresh auth for replay:',
      sessionError,
    );
  });

  it('removes a captured stale token when the no-session refresh resolves an error', async () => {
    auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    auth.refreshSession.mockResolvedValueOnce({
      data: { session: null }, error: new Error('refresh unavailable'),
    });
    fetchMock.mockResolvedValueOnce({ ok: true, status: 200 });

    await expect(replayRequest(request())).resolves.toEqual({ kind: 'success' });

    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it('keeps a 401 request pending when refreshSession resolves an error', async () => {
    const refreshError = new Error('refresh unavailable');
    auth.refreshSession.mockResolvedValueOnce({
      data: { session: null }, error: refreshError,
    });
    fetchMock.mockResolvedValueOnce({ ok: false, status: 401 });

    await expect(replayRequest(request())).resolves.toEqual({ kind: 'unauthorized' });

    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
