import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Local staging (03:15:40-03:15:51Z): one signed-in teacher's portal sent
 * GET /api/v1/auth/roles about sixteen times in ten seconds, spending the
 * backend's per-user short-window throttle so the next grade-draft save was
 * answered 429. Every consumer now shares one session-scoped read: concurrent
 * mount-time readers share one request, the answer is cached for the session,
 * and a new principal or a sign-out reads again.
 */
const fx = vi.hoisted(() => ({
  principal: { userId: 'u1', assurance: 'aal2' } as { userId: string; assurance: string } | null,
  get: vi.fn(),
}));

vi.mock('@/lib/api/auth/web-session', () => ({
  currentWebSessionPrincipal: () => fx.principal,
}));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: fx.get, defaults: { baseURL: '/api/v1' } },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('react-router-dom', () => ({ useLocation: () => ({ pathname: '/admin/dashboard' }) }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import { useOnboardingStatus } from '@/hooks/useOnboardingStatus';
import { fetchRolesWithRetry } from '@/contexts/useProfileManager.roles';
import { fetchUserRoles, resetUserDataReads } from '@/lib/auth/user-data-reads';
import { invalidateSessionRoles, readSessionRoles } from '@/lib/auth/session-roles';

const PROFILE = { id: 'u1', tenant_id: 't1', school_id: 's1' };

function rolesResponse(roles: string[]) {
  return {
    ok: true,
    status: 200,
    headers: new Headers(),
    json: async () => ({ data: { roles, authorityVersion: `v1:${'a'.repeat(64)}` } }),
  } as Response;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('session roles: one shared read for the whole session', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetUserDataReads();
    fx.principal = { userId: 'u1', assurance: 'aal2' };
    fx.get.mockImplementation((url: string) =>
      url === '/users/me/profile'
        ? Promise.resolve({ data: PROFILE })
        : Promise.resolve({ data: null }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('many simultaneous consumers mounting share exactly one /auth/roles request', async () => {
    const pending = deferred<Response>();
    const fetchSpy = vi.fn().mockReturnValue(pending.promise);
    vi.stubGlobal('fetch', fetchSpy);

    const mounted = renderHook(() => ({
      first: useOnboardingStatus(),
      second: useOnboardingStatus(),
    }));
    // The profile reads and the two consumers are in flight together.
    await vi.waitFor(() => expect(fx.get).toHaveBeenCalledWith('/users/me/profile'));
    const authRead = fetchRolesWithRetry('u1');
    const analyticsRead = fetchUserRoles('u1');
    const storeRead = readSessionRoles();

    pending.resolve(rolesResponse(['teacher']));

    await act(async () => {
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(mounted.result.current.first.isLoading).toBe(false));
    await expect(authRead).resolves.toMatchObject({ data: [{ role: 'teacher' }], error: null });
    await expect(analyticsRead).resolves.toEqual(['teacher']);
    await expect(storeRead).resolves.toMatchObject({ roles: ['teacher'] });

    // One request, whatever the number of consumers or their transport.
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0][0])).toBe('/api/v1/auth/roles');
    // The canonical cookie read, never an Authorization header.
    expect(fetchSpy.mock.calls[0][1]).toMatchObject({ credentials: 'include' });
    expect(JSON.stringify(fetchSpy.mock.calls[0][1])).not.toContain('Authorization');
  });

  it('a later reader is served the session answer without another request', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(rolesResponse(['teacher']));
    vi.stubGlobal('fetch', fetchSpy);

    await expect(readSessionRoles()).resolves.toMatchObject({ roles: ['teacher'] });
    await expect(readSessionRoles()).resolves.toMatchObject({ roles: ['teacher'] });
    await expect(fetchUserRoles('u1')).resolves.toEqual(['teacher']);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('an explicit invalidation reads once more, not once per concurrent caller', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(rolesResponse(['teacher']));
    vi.stubGlobal('fetch', fetchSpy);

    await readSessionRoles();
    invalidateSessionRoles();
    const [a, b] = await Promise.all([readSessionRoles(), readSessionRoles()]);
    expect(a.roles).toEqual(['teacher']);
    expect(b.roles).toEqual(['teacher']);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('signing out and in as another principal reads again and never serves stale roles', async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(rolesResponse(['teacher']))
      .mockResolvedValueOnce(rolesResponse(['admin']));
    vi.stubGlobal('fetch', fetchSpy);

    await expect(readSessionRoles()).resolves.toMatchObject({ roles: ['teacher'] });

    // Sign-out clears the session read (useSessionManager calls this), then a
    // different principal is signed in.
    resetUserDataReads();
    fx.principal = { userId: 'u2', assurance: 'aal1' };

    await expect(readSessionRoles()).resolves.toMatchObject({ roles: ['admin'] });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('a principal change alone never serves the previous principal roles', async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(rolesResponse(['teacher']))
      .mockResolvedValueOnce(rolesResponse(['admin']));
    vi.stubGlobal('fetch', fetchSpy);

    await expect(readSessionRoles()).resolves.toMatchObject({ roles: ['teacher'] });
    fx.principal = { userId: 'u2', assurance: 'aal1' };
    await expect(readSessionRoles()).resolves.toMatchObject({ roles: ['admin'] });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('with no live principal nothing is requested and no roles are invented', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    fx.principal = null;

    await expect(readSessionRoles()).resolves.toEqual({ roles: [], authorityVersion: null, grantSchools: [] });
    await expect(readSessionRoles()).resolves.toEqual({ roles: [], authorityVersion: null, grantSchools: [] });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('one 429 is retried once after the stated short-tier wait', async () => {
    vi.useFakeTimers();
    const limited = {
      ok: false,
      status: 429,
      headers: new Headers({ 'Retry-After-short': '1' }),
      json: async () => ({}),
    } as Response;
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(limited)
      .mockResolvedValueOnce(rolesResponse(['teacher']));
    vi.stubGlobal('fetch', fetchSpy);

    const read = readSessionRoles();
    await vi.advanceTimersByTimeAsync(999);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(read).resolves.toMatchObject({ roles: ['teacher'] });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('a second 429 is surfaced and never cached', async () => {
    const limited = () =>
      ({
        ok: false,
        status: 429,
        headers: new Headers({ 'Retry-After-short': '0' }),
        json: async () => ({}),
      }) as Response;
    const fetchSpy = vi.fn().mockImplementation(() => Promise.resolve(limited()));
    vi.stubGlobal('fetch', fetchSpy);

    await expect(readSessionRoles()).rejects.toMatchObject({ status: 429 });
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    // The failure was not cached: the next reader asks the server again.
    await expect(readSessionRoles()).rejects.toMatchObject({ status: 429 });
    expect(fetchSpy).toHaveBeenCalledTimes(4);
  });
});
