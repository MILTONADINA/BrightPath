import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const bff = vi.hoisted(() => ({
  listener: undefined as
    | undefined
    | ((event: string, principal: { userId: string } | null) => void),
  loadStatus: vi.fn(),
  unsubscribe: vi.fn(),
}));

vi.mock('@/lib/bff/bff-mode', () => ({ isBffWebSessionMode: () => true }));
vi.mock('@/lib/bff/bff-session-client', () => ({
  bffSession: {
    loadStatus: bff.loadStatus,
    subscribe: vi.fn((listener) => {
      bff.listener = listener;
      return bff.unsubscribe;
    }),
  },
}));

const supabaseAuth = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
}));
vi.mock('@/lib/auth/supabase-client', () => ({ supabase: { auth: supabaseAuth } }));
vi.mock('@/contexts/auth-helpers', () => ({
  flushClientSessionData: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { useSessionManager } from '@/contexts/useSessionManager';

const principal = (userId: string) => ({
  userId,
  tenantId: 't-1',
  role: 'teacher',
  mustChangePassword: false,
});

describe('FR-004 session manager in BFF mode', () => {
  const callbacks = {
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
    bff.listener = undefined;
    bff.loadStatus.mockResolvedValue({ principal: principal('user-a'), csrfToken: 'x'.repeat(43) });
  });

  it('FR-004 restores identity from the cookie session and never touches the Supabase session', async () => {
    renderHook(() => useSessionManager(callbacks));
    await waitFor(() =>
      expect(callbacks.setUser).toHaveBeenCalledWith(expect.objectContaining({ id: 'user-a' })),
    );
    expect(supabaseAuth.getSession).not.toHaveBeenCalled();
    expect(supabaseAuth.onAuthStateChange).not.toHaveBeenCalled();
    // The adapter session carries no credential, so the user-data load takes the cookie path.
    await waitFor(() => expect(callbacks.fetchUserData).toHaveBeenCalled());
    const [id, , token] = callbacks.fetchUserData.mock.calls[0];
    expect(id).toBe('user-a');
    expect(token).toBe('');
    const session = callbacks.setSession.mock.calls[0][0];
    expect(session.access_token).toBe('');
    expect(session.refresh_token).toBe('');
  });

  it('FR-004 a missing cookie session leaves the user signed out and stops loading', async () => {
    bff.loadStatus.mockRejectedValue(new Error('401'));
    renderHook(() => useSessionManager(callbacks));
    await waitFor(() => expect(callbacks.setIsLoading).toHaveBeenCalledWith(false));
    expect(callbacks.setUser).toHaveBeenCalledWith(null);
    expect(callbacks.fetchUserData).not.toHaveBeenCalled();
  });

  it('FR-004 a BFF sign-in event loads the new identity and a sign-out clears it', async () => {
    bff.loadStatus.mockRejectedValue(new Error('401'));
    renderHook(() => useSessionManager(callbacks));
    await waitFor(() => expect(bff.listener).toBeDefined());
    await waitFor(() => expect(callbacks.setUser).toHaveBeenCalledWith(null));
    vi.clearAllMocks();

    act(() => bff.listener?.('SIGNED_IN', principal('user-b')));
    expect(callbacks.setUser).toHaveBeenCalledWith(expect.objectContaining({ id: 'user-b' }));
    await waitFor(() => expect(callbacks.fetchUserData).toHaveBeenCalled());
    expect(callbacks.fetchUserData.mock.calls[0][3]).toMatchObject({ bypassRolesCache: true });

    vi.clearAllMocks();
    act(() => bff.listener?.('SIGNED_OUT', null));
    expect(callbacks.setUser).toHaveBeenCalledWith(null);
    expect(callbacks.setRoles).toHaveBeenCalledWith([]);
  });

  it('FR-004 unmounting unsubscribes from the BFF session', async () => {
    const { unmount } = renderHook(() => useSessionManager(callbacks));
    await waitFor(() => expect(bff.listener).toBeDefined());
    unmount();
    expect(bff.unsubscribe).toHaveBeenCalledTimes(1);
  });
});
