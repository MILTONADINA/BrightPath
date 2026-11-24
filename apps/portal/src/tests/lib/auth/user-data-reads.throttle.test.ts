import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * List A run-5: one 429 from the backend short throttler on a profile/roles
 * read went straight to the error state. A single transient 429 on these
 * reads is retried once, after its Retry-After (or 1 s), before any error.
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

import { fetchRolesWithRetry } from '@/contexts/useProfileManager.roles';
import { useOnboardingStatus } from '@/hooks/useOnboardingStatus';
import { readUserData, resetUserDataReads } from '@/lib/auth/user-data-reads';

const PROFILE = { id: 'u1', tenant_id: 't1', school_id: 's1' };

function throttled(retryAfter?: string): Error {
  return Object.assign(new Error('Request failed with status code 429'), {
    response: { status: 429, headers: retryAfter ? { 'retry-after': retryAfter } : {}, data: null },
  });
}

describe('user-data reads: one transient 429 is retried once', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetUserDataReads();
    sessionStorage.clear();
    fx.principal = { userId: 'u1', assurance: 'aal2' };
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('retries a 429 without Retry-After after 1 s, not before', async () => {
    vi.useFakeTimers();
    const load = vi.fn().mockRejectedValueOnce(throttled()).mockResolvedValueOnce({ roles: ['admin'] });
    const read = readUserData('profile', load);

    await vi.advanceTimersByTimeAsync(999);
    expect(load).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(load).toHaveBeenCalledTimes(2);
    await expect(read).resolves.toEqual({ roles: ['admin'] });
  });

  it('a second 429 is not retried again: the error reaches the caller', async () => {
    vi.useFakeTimers();
    const load = vi.fn().mockRejectedValue(throttled('1'));
    const read = readUserData('profile', load);
    const outcome = expect(read).rejects.toMatchObject({ response: { status: 429 } });
    await vi.advanceTimersByTimeAsync(5000);
    await outcome;
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('AuthContext roles read: a 429 with Retry-After: 2 then 200 lands normally after 2 s', async () => {
    vi.useFakeTimers();
    const ok = { ok: true, status: 200, headers: new Headers(), json: async () => ({ data: { roles: ['admin'] } }) };
    const limited = { ok: false, status: 429, headers: new Headers({ 'Retry-After': '2' }), json: async () => ({}) };
    const fetchSpy = vi.spyOn(global, 'fetch')
      .mockResolvedValueOnce(limited as Response)
      .mockResolvedValueOnce(ok as Response);

    const result = fetchRolesWithRetry('u1');
    await vi.advanceTimersByTimeAsync(1999);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toMatchObject({ data: [{ role: 'admin' }], error: null });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    fetchSpy.mockRestore();
  });

  it('onboarding check: a single profile 429 followed by 200 lands with no error state', async () => {
    let profileReads = 0;
    fx.get.mockImplementation((url: string) => {
      if (url === '/users/me/profile') {
        profileReads += 1;
        return profileReads === 1 ? Promise.reject(throttled()) : Promise.resolve({ data: PROFILE });
      }
      return Promise.resolve({ data: null });
    });
    // Roles go through the session-scoped cookie read, not backendApi.
    const rolesFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: { roles: ['admin'] } }),
    });
    vi.stubGlobal('fetch', rolesFetch);

    const { result } = renderHook(() => useOnboardingStatus());
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 1100));
    });
    await vi.waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBeUndefined();
    expect(result.current.isComplete).toBe(true);
    expect(profileReads).toBe(2);
    expect(rolesFetch).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
