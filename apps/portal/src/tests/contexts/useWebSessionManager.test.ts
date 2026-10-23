/**
 * INV-SEC-028: identity in web-session mode comes from the web-session store,
 * and a principal change runs the same authority transition and client-data
 * flush as a provider identity change.
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const storeState = vi.hoisted(() => ({
  snapshot: { status: 'unknown', principal: null } as {
    status: string;
    principal: null | { userId: string; email: string | null; emailConfirmedAt: string | null };
  },
  listener: undefined as undefined | (() => void),
  bootstrap: vi.fn(),
  unsubscribe: vi.fn(),
}));

vi.mock('@/lib/auth/web-session/store', () => ({
  getWebSessionStore: () => ({
    snapshot: () => storeState.snapshot,
    subscribe: (listener: () => void) => {
      storeState.listener = listener;
      return storeState.unsubscribe;
    },
    bootstrap: storeState.bootstrap,
  }),
}));
const flushClientSessionData = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('@/contexts/auth-helpers', () => ({ flushClientSessionData }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { useWebSessionManager } from '@/contexts/useWebSessionManager';
import { prodConsole } from '@/lib/production-logger';

const principal = (id: string) => ({ userId: id, email: `${id}@example.test`, emailConfirmedAt: '2026-01-01' });

describe('useWebSessionManager', () => {
  const cb = {
    setUser: vi.fn(),
    setSession: vi.fn(),
    setProfile: vi.fn(),
    setRoles: vi.fn(),
    setIsLoading: vi.fn(),
    invalidateUserData: vi.fn(),
    resetAuthorityVersion: vi.fn(),
    transitionAuthority: vi.fn(),
    fetchUserData: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    storeState.snapshot = { status: 'signed-in', principal: principal('u1') };
    storeState.listener = undefined;
    storeState.bootstrap.mockResolvedValue(undefined);
    cb.fetchUserData.mockResolvedValue(undefined);
    flushClientSessionData.mockResolvedValue(undefined);
  });
  afterEach(() => vi.useRealTimers());

  it('loads the principal from the store, never a provider session', async () => {
    renderHook(() => useWebSessionManager(cb));
    await waitFor(() => expect(cb.fetchUserData).toHaveBeenCalledTimes(1));
    expect(cb.fetchUserData).toHaveBeenCalledWith('u1', 'u1@example.test', undefined, {
      bypassRolesCache: true,
    });
    expect(cb.setSession).toHaveBeenCalledWith(null);
    expect(cb.setUser).toHaveBeenCalledWith(expect.objectContaining({ id: 'u1', app_metadata: {} }));
    expect(flushClientSessionData).not.toHaveBeenCalled();
  });

  it('does nothing while the store status is unknown', async () => {
    storeState.snapshot = { status: 'unknown', principal: null };
    renderHook(() => useWebSessionManager(cb));
    await waitFor(() => expect(storeState.bootstrap).toHaveBeenCalled());
    expect(cb.transitionAuthority).not.toHaveBeenCalled();
    expect(cb.setUser).not.toHaveBeenCalled();
  });

  it('ignores a repeat notice for the same principal', async () => {
    renderHook(() => useWebSessionManager(cb));
    await waitFor(() => expect(cb.fetchUserData).toHaveBeenCalledTimes(1));
    act(() => storeState.listener?.());
    expect(cb.transitionAuthority).toHaveBeenCalledTimes(1);
    expect(cb.fetchUserData).toHaveBeenCalledTimes(1);
  });

  it('flushes client data and reloads when the principal changes', async () => {
    renderHook(() => useWebSessionManager(cb));
    await waitFor(() => expect(cb.fetchUserData).toHaveBeenCalledTimes(1));
    storeState.snapshot = { status: 'signed-in', principal: principal('u2') };
    act(() => storeState.listener?.());
    await waitFor(() => expect(cb.fetchUserData).toHaveBeenCalledTimes(2));
    expect(flushClientSessionData).toHaveBeenCalledTimes(1);
    expect(cb.transitionAuthority).toHaveBeenCalledTimes(2);
    expect(cb.fetchUserData).toHaveBeenLastCalledWith('u2', 'u2@example.test', undefined, {
      bypassRolesCache: true,
    });
  });

  it('clears identity and flushes on sign-out', async () => {
    renderHook(() => useWebSessionManager(cb));
    await waitFor(() => expect(cb.fetchUserData).toHaveBeenCalledTimes(1));
    storeState.snapshot = { status: 'signed-out', principal: null };
    act(() => storeState.listener?.());
    await waitFor(() => expect(flushClientSessionData).toHaveBeenCalledTimes(1));
    expect(cb.setUser).toHaveBeenLastCalledWith(null);
    expect(cb.setRoles).toHaveBeenLastCalledWith([]);
    expect(cb.setIsLoading).toHaveBeenLastCalledWith(false);
  });

  it('stops loading when bootstrap fails and unsubscribes on unmount', async () => {
    storeState.bootstrap.mockRejectedValue(new Error('offline'));
    const { unmount } = renderHook(() => useWebSessionManager(cb));
    await waitFor(() => expect(cb.setIsLoading).toHaveBeenCalledWith(false));
    expect(prodConsole.error).toHaveBeenCalled();
    unmount();
    expect(storeState.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('the safety timeout forces loading off after 8s and is cancellable', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useWebSessionManager(cb));
    expect(result.current.createSafetyTimeout(false)).toBeUndefined();
    const cancel = result.current.createSafetyTimeout(true);
    vi.advanceTimersByTime(8000);
    expect(cb.setIsLoading).toHaveBeenCalledWith(false);
    cb.setIsLoading.mockClear();
    result.current.createSafetyTimeout(true)?.();
    vi.advanceTimersByTime(8000);
    expect(cb.setIsLoading).not.toHaveBeenCalled();
    cancel?.();
  });
});
