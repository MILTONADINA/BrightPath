import { StrictMode, createElement, type ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fx = vi.hoisted(() => ({
  auth: { user: { id: 'u1' } as { id: string } | null },
  fetchUserProfile: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: fx.auth.user }) }));
vi.mock('react-router-dom', () => ({ useLocation: () => ({ pathname: '/dashboard' }) }));
vi.mock('@/lib/api/analytics', () => ({
  fetchUserRoles: vi.fn().mockResolvedValue(['teacher']),
  fetchIncompleteOnboardingState: vi.fn().mockResolvedValue(null),
  fetchCompletedOnboardingState: vi.fn().mockResolvedValue(true),
}));
vi.mock('@/lib/api/auth', () => ({ fetchUserProfile: fx.fetchUserProfile }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

import { useOnboardingStatus } from '@/hooks/useOnboardingStatus';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const PROFILE = { id: 'u1', tenant_id: 't1', school_id: 's1' };

describe('useOnboardingStatus race and timeout paths', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fx.auth.user = { id: 'u1' };
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('does not re-run the check when auth hands back a new user object with the same id', async () => {
    fx.fetchUserProfile.mockResolvedValue(PROFILE);
    const { result, rerender } = renderHook(() => useOnboardingStatus());
    await vi.waitFor(() => expect(result.current.isLoading).toBe(false));
    fx.auth.user = { id: 'u1' };
    rerender();
    fx.auth.user = { id: 'u1' };
    rerender();
    expect(fx.fetchUserProfile).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBeUndefined();
  });

  it('ignores a superseded run that fails after a newer run succeeded', async () => {
    const stale = deferred<typeof PROFILE>();
    fx.fetchUserProfile
      .mockImplementationOnce(() => stale.promise)
      .mockResolvedValueOnce({ ...PROFILE, id: 'u2' });
    const { result, rerender } = renderHook(() => useOnboardingStatus());

    fx.auth.user = { id: 'u2' };
    rerender();
    await vi.waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isComplete).toBe(true);

    await act(async () => {
      stale.reject(new Error('aborted during token refresh'));
      await Promise.resolve();
    });
    expect(result.current.error).toBeUndefined();
    expect(result.current.isComplete).toBe(true);
  });

  it('surfaces a retryable timeout after 10s and recovers on refetch', async () => {
    vi.useFakeTimers();
    fx.fetchUserProfile.mockImplementationOnce(() => new Promise(() => {}));
    const { result } = renderHook(() => useOnboardingStatus());
    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(9_999);
    });
    expect(result.current.isLoading).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeInstanceOf(Error);

    fx.fetchUserProfile.mockResolvedValueOnce(PROFILE);
    await act(async () => {
      result.current.refetch();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.error).toBeUndefined();
    expect(result.current.isComplete).toBe(true);
  });

  it('refetch with no signed-in user ends loading with an explicit error, not a 10s spinner', async () => {
    vi.useFakeTimers();
    fx.auth.user = null;
    const { result } = renderHook(() => useOnboardingStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    await act(async () => {
      result.current.refetch();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeInstanceOf(Error);
    expect(fx.fetchUserProfile).not.toHaveBeenCalled();
  });

  it('publishes the result after unmount and remount of the hook (fake timers)', async () => {
    vi.useFakeTimers();
    fx.fetchUserProfile.mockResolvedValue(PROFILE);
    const first = renderHook(() => useOnboardingStatus());
    first.unmount();
    const second = renderHook(() => useOnboardingStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(second.result.current.isLoading).toBe(false);
    expect(second.result.current.isComplete).toBe(true);
    expect(second.result.current.error).toBeUndefined();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(second.result.current.error).toBeUndefined();
  });

  it('publishes under StrictMode effect double-invocation without waiting for the 10s timeout', async () => {
    vi.useFakeTimers();
    fx.fetchUserProfile.mockResolvedValue(PROFILE);
    const wrapper = ({ children }: { children: ReactNode }) => createElement(StrictMode, null, children);
    const { result } = renderHook(() => useOnboardingStatus(), { wrapper });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.isComplete).toBe(true);
    expect(result.current.error).toBeUndefined();
  });

  it('reports loading again when the user id appears after mount, then publishes the result', async () => {
    vi.useFakeTimers();
    fx.auth.user = null;
    fx.fetchUserProfile.mockResolvedValue(PROFILE);
    const { result, rerender } = renderHook(() => useOnboardingStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.isLoading).toBe(false);

    const pending = deferred<typeof PROFILE>();
    fx.fetchUserProfile.mockImplementationOnce(() => pending.promise);
    fx.auth.user = { id: 'u1' };
    rerender();
    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      pending.resolve(PROFILE);
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.isComplete).toBe(true);
    expect(result.current.error).toBeUndefined();
  });
});
