import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const authState = vi.hoisted(() => ({
  callback: undefined as undefined | ((event: string, session: any) => void),
  getSession: vi.fn(),
  unsubscribe: vi.fn(),
}));

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      getSession: authState.getSession,
      onAuthStateChange: vi.fn((callback) => {
        authState.callback = callback;
        return { data: { subscription: { unsubscribe: authState.unsubscribe } } };
      }),
    },
  },
}));

const flushClientSessionData = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('@/contexts/auth-helpers', () => ({ flushClientSessionData }));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { useSessionManager } from '@/contexts/useSessionManager';
import { prodConsole } from '@/lib/production-logger';

const sessionFor = (id: string) => ({
  access_token: `token-${id}`,
  user: { id, email: `${id}@example.test` },
});

describe('useSessionManager identity transitions', () => {
  const setUser = vi.fn();
  const setSession = vi.fn();
  const setProfile = vi.fn();
  const setRoles = vi.fn();
  const setIsLoading = vi.fn();
  const invalidateUserData = vi.fn();
  const resetAuthorityVersion = vi.fn();
  const transitionAuthority = vi.fn();
  const fetchUserData = vi.fn().mockResolvedValue(undefined);

  const callbacks = {
    setUser,
    setSession,
    setProfile,
    setRoles,
    setIsLoading,
    invalidateUserData,
    resetAuthorityVersion,
    transitionAuthority,
    fetchUserData,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    authState.callback = undefined;
    authState.getSession.mockResolvedValue({ data: { session: sessionFor('user-a') }, error: null });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('clears the prior identity synchronously when another user signs in', async () => {
    renderHook(() => useSessionManager(callbacks));
    await waitFor(() => expect(setUser).toHaveBeenCalledWith(expect.objectContaining({ id: 'user-a' })));
    vi.clearAllMocks();

    act(() => {
      authState.callback?.('SIGNED_IN', sessionFor('user-b'));
    });

    expect(invalidateUserData).toHaveBeenCalledTimes(1);
    expect(setProfile).toHaveBeenCalledWith(null);
    expect(setRoles).toHaveBeenCalledWith([]);
    expect(setIsLoading).toHaveBeenCalledWith(true);
    expect(setUser).toHaveBeenCalledWith(expect.objectContaining({ id: 'user-b' }));
    await waitFor(() => expect(flushClientSessionData).toHaveBeenCalledTimes(1));
  });

  it('does not clear identity state for a same-user token refresh', async () => {
    renderHook(() => useSessionManager(callbacks));
    await waitFor(() => expect(setUser).toHaveBeenCalledWith(expect.objectContaining({ id: 'user-a' })));
    vi.clearAllMocks();

    act(() => {
      authState.callback?.('TOKEN_REFRESHED', sessionFor('user-a'));
    });

    expect(invalidateUserData).toHaveBeenCalledTimes(1);
    expect(setProfile).not.toHaveBeenCalled();
    expect(setRoles).not.toHaveBeenCalled();
    expect(setIsLoading).not.toHaveBeenCalledWith(true);
    expect(flushClientSessionData).not.toHaveBeenCalled();
    expect(transitionAuthority).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(fetchUserData).toHaveBeenCalledWith(
        'user-a',
        'user-a@example.test',
        'token-user-a',
        { bypassRolesCache: true, compareAuthority: true },
      ),
    );
  });

  it('treats same-user SIGNED_IN tab refocus as an authority probe', async () => {
    renderHook(() => useSessionManager(callbacks));
    await waitFor(() =>
      expect(setUser).toHaveBeenCalledWith(expect.objectContaining({ id: 'user-a' })),
    );
    vi.clearAllMocks();

    act(() => {
      authState.callback?.('SIGNED_IN', sessionFor('user-a'));
    });

    expect(transitionAuthority).not.toHaveBeenCalled();
    expect(resetAuthorityVersion).not.toHaveBeenCalled();
    expect(setProfile).not.toHaveBeenCalled();
    expect(setRoles).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(fetchUserData).toHaveBeenCalledWith(
        'user-a',
        'user-a@example.test',
        'token-user-a',
        { bypassRolesCache: true, compareAuthority: true },
      ),
    );
  });

  it('does not let a TOKEN_REFRESHED label suppress a cross-identity transition', async () => {
    renderHook(() => useSessionManager(callbacks));
    await waitFor(() =>
      expect(setUser).toHaveBeenCalledWith(expect.objectContaining({ id: 'user-a' })),
    );
    vi.clearAllMocks();

    act(() => {
      authState.callback?.('TOKEN_REFRESHED', sessionFor('user-b'));
    });

    expect(transitionAuthority).toHaveBeenCalledTimes(1);
    expect(setProfile).toHaveBeenCalledWith(null);
    expect(setRoles).toHaveBeenCalledWith([]);
    expect(setUser).toHaveBeenCalledWith(expect.objectContaining({ id: 'user-b' }));
    await waitFor(() => expect(flushClientSessionData).toHaveBeenCalledTimes(1));
  });

  it('invalidates authority for a same-user profile or role update event', async () => {
    renderHook(() => useSessionManager(callbacks));
    await waitFor(() =>
      expect(setUser).toHaveBeenCalledWith(expect.objectContaining({ id: 'user-a' })),
    );
    vi.clearAllMocks();

    act(() => {
      authState.callback?.('USER_UPDATED', sessionFor('user-a'));
    });

    expect(transitionAuthority).toHaveBeenCalledTimes(1);
    expect(invalidateUserData).toHaveBeenCalledTimes(1);
    expect(setProfile).not.toHaveBeenCalled();
    expect(setRoles).not.toHaveBeenCalled();
  });

  it('invalidates authority for genuine sign-in and sign-out transitions', async () => {
    authState.getSession.mockResolvedValue({ data: { session: null }, error: null });
    renderHook(() => useSessionManager(callbacks));
    await waitFor(() => expect(setIsLoading).toHaveBeenCalledWith(false));
    vi.clearAllMocks();

    act(() => {
      authState.callback?.('SIGNED_IN', sessionFor('user-b'));
    });
    expect(transitionAuthority).toHaveBeenCalledTimes(1);

    vi.clearAllMocks();
    act(() => {
      authState.callback?.('SIGNED_OUT', null);
    });
    expect(transitionAuthority).toHaveBeenCalledTimes(1);
  });

  it('clears identity state synchronously on a cross-tab sign-out', async () => {
    renderHook(() => useSessionManager(callbacks));
    await waitFor(() => expect(setUser).toHaveBeenCalledWith(expect.objectContaining({ id: 'user-a' })));
    vi.clearAllMocks();

    act(() => {
      authState.callback?.('SIGNED_OUT', null);
    });

    expect(invalidateUserData).toHaveBeenCalledTimes(1);
    expect(setProfile).toHaveBeenCalledWith(null);
    expect(setRoles).toHaveBeenCalledWith([]);
    expect(setUser).toHaveBeenCalledWith(null);
    await waitFor(() => expect(flushClientSessionData).toHaveBeenCalledTimes(1));
  });

  it('ignores a stale initial session snapshot after a newer auth event', async () => {
    let resolveInitial!: (value: { data: { session: ReturnType<typeof sessionFor> } }) => void;
    authState.getSession.mockReturnValue(new Promise((resolve) => {
      resolveInitial = resolve;
    }));
    renderHook(() => useSessionManager(callbacks));

    act(() => {
      authState.callback?.('SIGNED_IN', sessionFor('user-b'));
    });
    await act(async () => {
      resolveInitial({ data: { session: sessionFor('user-a') } });
      await Promise.resolve();
    });

    expect(setUser).toHaveBeenCalledWith(expect.objectContaining({ id: 'user-b' }));
    expect(setUser).not.toHaveBeenCalledWith(expect.objectContaining({ id: 'user-a' }));
  });

  it('stops loading without accepting a session when getSession resolves an error', async () => {
    const sessionError = new Error('session unavailable');
    authState.getSession.mockResolvedValue({ data: { session: null }, error: sessionError });

    renderHook(() => useSessionManager(callbacks));

    await waitFor(() => expect(setIsLoading).toHaveBeenCalledWith(false));
    expect(setUser).not.toHaveBeenCalled();
    expect(prodConsole.error).toHaveBeenCalledWith('Error getting session:', sessionError);
  });

  it('cancels a queued prior-user load when a newer identity arrives', async () => {
    vi.useFakeTimers();
    authState.getSession.mockReturnValue(new Promise(() => undefined));
    renderHook(() => useSessionManager(callbacks));

    act(() => {
      authState.callback?.('SIGNED_IN', sessionFor('user-a'));
      authState.callback?.('SIGNED_IN', sessionFor('user-b'));
    });
    await act(async () => {
      await vi.runAllTimersAsync();
    });

    expect(fetchUserData).toHaveBeenCalledTimes(1);
    expect(fetchUserData).toHaveBeenCalledWith(
      'user-b',
      'user-b@example.test',
      'token-user-b',
      { bypassRolesCache: true, compareAuthority: false },
    );
  });
});
