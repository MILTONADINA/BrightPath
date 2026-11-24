import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * List A run-5: a GET /auth/roles issued while the session was still aal1
 * resolved 403 AFTER the sign-in challenge succeeded and was treated as
 * current, so the remounted guard showed "Unable to verify account setup".
 * A response requested under a superseded authority epoch must be discarded:
 * never applied, never turned into an error state.
 */
const fx = vi.hoisted(() => ({
  principal: { userId: 'u1', assurance: 'aal1' } as { userId: string; assurance: string } | null,
  get: vi.fn(),
}));

vi.mock('@/lib/api/auth/web-session', () => ({
  currentWebSessionPrincipal: () => fx.principal,
}));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: fx.get } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('react-router-dom', () => ({ useLocation: () => ({ pathname: '/admin/dashboard' }) }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import { useOnboardingStatus } from '@/hooks/useOnboardingStatus';
import { readUserData, resetUserDataReads } from '@/lib/auth/user-data-reads';

const PROFILE = { id: 'u1', tenant_id: 't1', school_id: 's1' };

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function forbidden(): Error {
  return Object.assign(new Error('Request failed with status code 403'), {
    response: { status: 403, headers: {}, data: { error: { code: 'MFA_REQUIRED' } } },
  });
}

describe('user-data reads: superseded authority epoch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetUserDataReads();
    fx.principal = { userId: 'u1', assurance: 'aal1' };
  });

  it('discards an aal1 403 that lands after elevation and answers from the aal2 read', async () => {
    const aal1 = deferred<unknown>();
    const load = vi.fn()
      .mockReturnValueOnce(aal1.promise)
      .mockResolvedValueOnce({ roles: ['admin'] });
    const pending = readUserData('profile', load);

    fx.principal = { userId: 'u1', assurance: 'aal2' };
    aal1.reject(forbidden());

    await expect(pending).resolves.toEqual({ roles: ['admin'] });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('a stale-epoch 403 does not produce the onboarding error state', async () => {
    const aal1Profile = deferred<unknown>();
    fx.get.mockImplementation((url: string) => {
      if (url === '/users/me/profile') {
        return fx.principal?.assurance === 'aal1'
          ? aal1Profile.promise
          : Promise.resolve({ data: PROFILE });
      }
      return Promise.resolve({ data: null });
    });
    // The roles half of the check is the session-scoped cookie read.
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: { roles: ['admin'] } }),
    }));

    const { result } = renderHook(() => useOnboardingStatus());
    expect(result.current.isLoading).toBe(true);

    // The challenge succeeds while the aal1 read is still in flight; the
    // server then answers that old request 403.
    fx.principal = { userId: 'u1', assurance: 'aal2' };
    await act(async () => {
      aal1Profile.reject(forbidden());
      await Promise.resolve();
    });

    await vi.waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBeUndefined();
    expect(result.current.isComplete).toBe(true);
    const profileReads = fx.get.mock.calls.filter(([url]) => url === '/users/me/profile');
    expect(profileReads).toHaveLength(2);
  });
});
