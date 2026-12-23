/**
 * Tests for useProfileManager hook
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const webSession = vi.hoisted(() => ({
  principal: {
    userId: 'user1',
    tenantId: 'tenant1',
    role: 'teacher',
    mustChangePassword: false,
    assurance: 'aal1' as const,
    mfaRequired: false,
  } as null | {
    userId: string;
    tenantId: string;
    role: string;
    mustChangePassword: boolean;
    assurance: 'aal1';
    mfaRequired: boolean;
  },
  logout: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/api/auth/web-session', () => ({
  currentWebSessionPrincipal: () => webSession.principal,
  webSessionLogout: (...args: unknown[]) => webSession.logout(...args),
}));

// Mock supabase — business auth must not call it.
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      signOut: vi.fn().mockResolvedValue({}),
      getSession: vi.fn(),
    },
  },
}));

// Mock backendApi
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    defaults: { baseURL: '/api/v1' },
    get: vi.fn().mockResolvedValue({ data: null }),
  },
}));

// Mock production logger
vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    log: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock auth-utils
vi.mock('@/contexts/auth-utils', () => ({
  normalizeRoles: vi.fn((roles: unknown[]) => roles),
}));

import { useProfileManager } from '@/contexts/useProfileManager';
import { backendApi } from '@/lib/api/backendApi';
import { resetSessionRoles } from '@/lib/auth/session-roles';
import { supabase } from '@/lib/auth/supabase-client';
import { prodConsole } from '@/lib/production-logger';

describe('useProfileManager', () => {
  const mockSetProfile = vi.fn();
  const mockSetRoles = vi.fn();
  const mockSetGrantSchools = vi.fn();
  const mockSetUser = vi.fn();
  const mockSetSession = vi.fn();
  const mockSetIsLoading = vi.fn();
  const mockNavigate = vi.fn();

  const defaultCallbacks = {
    user: { id: 'user1', user_metadata: { role: 'admin', full_name: 'Test User' }, email: 'test@test.com' } as any,
    setProfile: mockSetProfile,
    setRoles: mockSetRoles,
    setGrantSchools: mockSetGrantSchools,
    setUser: mockSetUser,
    setSession: mockSetSession,
    setIsLoading: mockSetIsLoading,
    navigate: mockNavigate,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    // Fully reset the backendApi.get mock between tests. Several tests queue
    // responses with mockResolvedValueOnce; because roles are now fetched via a
    // raw fetch() (not backendApi.get), a test's second queued "once" can go
    // unconsumed and LEAK into the next test, making it read the wrong profile.
    // mockReset drains the queue; we then restore the safe default.
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.get).mockResolvedValue({ data: null } as any);
    vi.mocked(supabase.auth.signOut).mockResolvedValue({ error: null } as any);
    webSession.principal = {
      userId: 'user1',
      tenantId: 'tenant1',
      role: 'teacher',
      mustChangePassword: false,
      assurance: 'aal1',
      mfaRequired: false,
    };
    webSession.logout.mockReset();
    webSession.logout.mockResolvedValue(undefined);
    sessionStorage.clear();
    // Roles live in one session-scoped shared read: each test starts a session.
    resetSessionRoles();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    sessionStorage.clear();
    // Tests that set a custom supabase.auth.getSession mock (R10-20 role
    // fallback tests) must not leak it into later tests, which assume no
    // resolvable session token. Reset to a no-session default.
    webSession.principal = {
      userId: 'user1',
      tenantId: 'tenant1',
      role: 'teacher',
      mustChangePassword: false,
      assurance: 'aal1',
      mfaRequired: false,
    };
  });

  it('should return fetchUserData function', () => {
    const { result } = renderHook(() => useProfileManager(defaultCallbacks));
    expect(result.current.fetchUserData).toBeDefined();
    expect(typeof result.current.fetchUserData).toBe('function');
  });

  describe('fetchUserData', () => {
    it('should handle invalid userId', async () => {
      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('', undefined);
      });

      expect(mockSetProfile).toHaveBeenCalledWith(null);
      expect(mockSetRoles).toHaveBeenCalledWith([]);
      expect(mockSetIsLoading).toHaveBeenCalledWith(false);
    });

    it('should handle empty string userId after trim', async () => {
      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('   ', undefined);
      });

      expect(mockSetProfile).toHaveBeenCalledWith(null);
      expect(mockSetRoles).toHaveBeenCalledWith([]);
    });

    it('should fetch profile and set it when successful', async () => {
      const mockProfile = {
        id: 'user1',
        tenant_id: 'tenant1',
        school_id: 'school1',
        full_name: 'Test User',
        email: 'test@test.com',
        status: 'active',
      };
      vi.mocked(backendApi.get)
        .mockResolvedValueOnce({ data: mockProfile } as any) // profile
        .mockResolvedValueOnce({ data: { roles: ['admin'] } } as any); // roles

      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('user1', 'test@test.com');
      });

      expect(mockSetProfile).toHaveBeenCalledWith(mockProfile);
      expect(mockSetIsLoading).toHaveBeenCalledWith(false);
    });

    it('BP-ACCOUNT-MULTITENANT-001 / ADR-006 publishes the grant schools of the same /auth/roles read', async () => {
      const grantSchool = '1a000000-0000-4000-8000-00000000001a';
      const grantOnlyProfile = { id: 'user1', tenant_id: 'tenant1', school_id: null, organization_id: null, status: 'active' };
      vi.mocked(backendApi.get).mockResolvedValueOnce({ data: grantOnlyProfile } as never);
      // The roles read is the cookie fetch of GET /auth/roles (session-roles.ts).
      const rolesFetch = vi.fn(async () =>
        new Response(JSON.stringify({ success: true, data: { roles: [], grant_schools: [grantSchool] } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
      vi.stubGlobal('fetch', rolesFetch);

      const { result } = renderHook(() => useProfileManager(defaultCallbacks));
      await act(async () => {
        await result.current.fetchUserData('user1', 'test@test.com');
      });

      expect(rolesFetch).toHaveBeenCalled();
      // Invited staff hold a grant, not a user_roles row: no role names, one school.
      expect(mockSetRoles).toHaveBeenLastCalledWith([]);
      expect(mockSetGrantSchools).toHaveBeenLastCalledWith([grantSchool]);
    });

    it('BP-ACCOUNT-MULTITENANT-001 / ADR-006 a failed /auth/roles read publishes no grant school', async () => {
      const grantOnlyProfile = { id: 'user1', tenant_id: 'tenant1', school_id: null, organization_id: null, status: 'active' };
      vi.mocked(backendApi.get).mockResolvedValueOnce({ data: grantOnlyProfile } as never);
      const rolesFetch = vi.fn(async () => new Response('{}', { status: 503 }));
      vi.stubGlobal('fetch', rolesFetch);

      const { result } = renderHook(() => useProfileManager(defaultCallbacks));
      await act(async () => {
        await result.current.fetchUserData('user1', 'test@test.com');
      });

      expect(rolesFetch).toHaveBeenCalled();
      expect(mockSetRoles).toHaveBeenLastCalledWith([]);
      expect(mockSetGrantSchools).toHaveBeenLastCalledWith([]);
    });

    it('should handle suspended user by signing out and redirecting', async () => {
      const suspendedProfile = {
        id: 'user1',
        status: 'suspended',
      };
      vi.mocked(backendApi.get).mockResolvedValueOnce({ data: suspendedProfile } as any);

      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('user1', 'test@test.com');
      });

      expect(webSession.logout).toHaveBeenCalled();
      expect(supabase.auth.signOut).not.toHaveBeenCalled();
      expect(mockSetUser).toHaveBeenCalledWith(null);
      expect(mockSetSession).toHaveBeenCalledWith(null);
      expect(mockSetProfile).toHaveBeenCalledWith(null);
      expect(mockSetRoles).toHaveBeenCalledWith([]);
      expect(mockNavigate).toHaveBeenCalledWith('/auth?error=suspended');
    });

    it('should handle archived user by signing out and redirecting', async () => {
      const archivedProfile = {
        id: 'user1',
        status: 'archived',
      };
      vi.mocked(backendApi.get).mockResolvedValueOnce({ data: archivedProfile } as any);

      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('user1', 'test@test.com');
      });

      expect(webSession.logout).toHaveBeenCalled();
      expect(supabase.auth.signOut).not.toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith('/auth?error=archived');
    });

    it.each(['suspended', 'archived'] as const)(
      'still evicts a %s user locally when remote sign-out resolves an error',
      async (status) => {
        vi.mocked(backendApi.get).mockResolvedValueOnce({ data: { id: 'user1', status } } as any);
        webSession.logout.mockRejectedValueOnce(new Error('revocation unavailable'));
        const { result } = renderHook(() => useProfileManager(defaultCallbacks));

        await act(async () => {
          await result.current.fetchUserData('user1', 'test@test.com');
        });

        expect(mockSetUser).toHaveBeenCalledWith(null);
        expect(mockSetSession).toHaveBeenCalledWith(null);
        expect(mockSetRoles).toHaveBeenCalledWith([]);
        expect(mockNavigate).toHaveBeenCalledWith(`/auth?error=${status}`);
        expect(webSession.logout).toHaveBeenCalledTimes(1);
        expect(supabase.auth.signOut).not.toHaveBeenCalled();
      },
    );

    // features/feature-21 OP-4: a failed read is unavailable, never "no
    // profile", and no profile is built from user metadata in its place.
    const refusal = (status: number, code: string) =>
      Object.assign(new Error(code), { response: { status, data: { error: { code } } } });

    it.each([
      ['a release refusal', refusal(404, 'RELEASE.OPERATION.DISABLED')],
      ['an unavailable release authority', refusal(503, 'RELEASE_AUTHORITY_UNAVAILABLE')],
      ['a lost connection', new Error('Network Error')],
      ['the named no-profile answer', refusal(404, 'NOT_FOUND')],
    ])('publishes no profile after %s', async (_name, failure) => {
      vi.mocked(backendApi.get).mockRejectedValueOnce(failure);

      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('user1', 'test@test.com');
      });

      expect(mockSetProfile.mock.calls).toEqual([[null]]);
    });

    it('reads roles from the live session read, never from a persisted entry', async () => {
      // An earlier build wrote roles to sessionStorage. Nothing may read that:
      // the session's roles are memory-only and server-read.
      sessionStorage.setItem(
        'authContext_roles_user1',
        JSON.stringify({ roles: [{ role: 'teacher' }], timestamp: Date.now() }),
      );
      const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ data: { roles: ['admin'] } }),
      } as Response);
      vi.mocked(backendApi.get)
        .mockResolvedValueOnce({ data: { id: 'user1', status: 'active' } } as any); // profile only

      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('user1', 'test@test.com');
      });

      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/v1/auth/roles',
        expect.objectContaining({ credentials: 'include' }),
      );
      expect(mockSetRoles).toHaveBeenCalledWith([{ role: 'admin' }]);
      expect(mockSetRoles).not.toHaveBeenCalledWith([{ role: 'teacher' }]);
      fetchSpy.mockRestore();
    });

    // R10-20: the portal must NOT trust client-writable user_metadata.role as a
    // role source. When the backend returns no roles (here: no matching session
    // token, so fetchRolesWithRetry returns []), the metadata role 'admin' must
    // be IGNORED and the client must fail closed to no roles. Otherwise a user
    // with no user_roles rows could self-set updateUser({ data:{ role:'admin' }})
    // and render the admin UI. The backend RolesGuard re-checks every request.
    it('must NOT fall back to user_metadata.role when backend returns no roles', async () => {
      // No session token resolvable -> fetchRolesWithRetry returns [] (no error).
      (supabase.auth as any).getSession = vi
        .fn()
        .mockResolvedValue({ data: { session: null } });
      vi.mocked(backendApi.get)
        .mockResolvedValueOnce({ data: { id: 'user1', status: 'active' } } as any); // profile

      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('user1', 'test@test.com');
      });

      // Fail closed: empty roles, never the self-writable metadata 'admin'.
      expect(mockSetRoles).toHaveBeenCalledWith([]);
      expect(mockSetRoles).not.toHaveBeenCalledWith([{ role: 'admin' }]);
    });

    it('must NOT fall back to user_metadata.role when the roles fetch errors', async () => {
      // Provide a matching session token so fetchRolesWithRetry reaches the
      // fetch() call, then make fetch reject — exercising the error path.
      const sess = {
        session: { user: { id: 'user1' }, access_token: 'tok' },
      };
      (supabase.auth as any).getSession = vi.fn().mockResolvedValue({ data: sess });
      const fetchSpy = vi
        .spyOn(global, 'fetch')
        .mockRejectedValue(new Error('network down'));
      vi.mocked(backendApi.get)
        .mockResolvedValueOnce({ data: { id: 'user1', status: 'active' } } as any); // profile

      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('user1', 'test@test.com');
      });

      expect(mockSetRoles).toHaveBeenCalledWith([]);
      expect(mockSetRoles).not.toHaveBeenCalledWith([{ role: 'admin' }]);
      fetchSpy.mockRestore();
    });

    it('distinguishes a missing web session from an authorized role fetch', async () => {
      webSession.principal = null;
      const fetchSpy = vi.spyOn(global, 'fetch');
      vi.mocked(backendApi.get).mockResolvedValueOnce({
        data: { id: 'user1', status: 'active' },
      } as any);
      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('user1', 'test@test.com');
      });

      expect(fetchSpy).not.toHaveBeenCalled();
      expect(supabase.auth.getSession).not.toHaveBeenCalled();
      expect(mockSetRoles).toHaveBeenCalledWith([]);
      expect(prodConsole.error).not.toHaveBeenCalledWith(
        'Failed to fetch user roles:',
        expect.anything(),
      );
      fetchSpy.mockRestore();
    });

    it('does not cache a transient roles failure as an authoritative empty set', async () => {
      sessionStorage.setItem(
        'authContext_roles_user1',
        JSON.stringify({ roles: [{ role: 'teacher' }], timestamp: 0 }),
      );
      const fetchSpy = vi
        .spyOn(global, 'fetch')
        .mockRejectedValue(new Error('roles unavailable'));
      vi.mocked(backendApi.get).mockResolvedValueOnce({
        data: { id: 'user1', status: 'active' },
      } as any);

      const { result } = renderHook(() => useProfileManager(defaultCallbacks));
      await act(async () => {
        await result.current.fetchUserData('user1', 'test@test.com');
      });

      expect(mockSetRoles).toHaveBeenCalledWith([]);
      expect(sessionStorage.getItem('authContext_roles_user1')).toBeNull();
      fetchSpy.mockRestore();
    });

    it('should set isLoading to false even on unexpected errors', async () => {
      vi.mocked(backendApi.get).mockRejectedValue(new Error('Unexpected'));

      const { result } = renderHook(() => useProfileManager(defaultCallbacks));

      await act(async () => {
        await result.current.fetchUserData('user1');
      });

      expect(mockSetIsLoading).toHaveBeenCalledWith(false);
    });

    it('should handle profile not found (null user) by setting profile to null', async () => {
      const noUserCallbacks = { ...defaultCallbacks, user: null };
      vi.mocked(backendApi.get).mockRejectedValueOnce(new Error('Not found'));

      const { result } = renderHook(() => useProfileManager(noUserCallbacks));

      await act(async () => {
        await result.current.fetchUserData('user1');
      });

      expect(mockSetProfile).toHaveBeenCalledWith(null);
    });

    it('does not let an older user request overwrite a newer identity', async () => {
      const profileA = { id: 'user1', tenant_id: 'tenant-a', status: 'suspended' };
      const profileB = { id: 'user2', tenant_id: 'tenant-b', status: 'active' };
      const responseFor = (data: unknown) => ({
        ok: true,
        status: 200,
        json: async () => ({ data }),
      } as Response);
      let resolveProfileA!: (value: { data: typeof profileA }) => void;
      const pendingProfileA = new Promise<{ data: typeof profileA }>((resolve) => {
        resolveProfileA = resolve;
      });
      vi.mocked(backendApi.get)
        .mockImplementationOnce(() => pendingProfileA)
        .mockResolvedValueOnce({ data: profileB });
      const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue(responseFor({ roles: [] }));

      const { result, rerender } = renderHook(
        ({ user }) => useProfileManager({ ...defaultCallbacks, user }),
        { initialProps: { user: defaultCallbacks.user } },
      );

      let firstRequest!: ReturnType<typeof result.current.fetchUserData>;
      act(() => {
        firstRequest = result.current.fetchUserData('user1', 'a@example.test', 'token-a');
      });

      rerender({ user: { ...defaultCallbacks.user, id: 'user2', email: 'b@example.test' } });
      webSession.principal = { ...webSession.principal!, userId: 'user2' };
      await act(async () => {
        await result.current.fetchUserData('user2', 'b@example.test', 'token-b');
      });

      await act(async () => {
        resolveProfileA({ data: profileA });
        await firstRequest;
      });

      expect(mockSetProfile).toHaveBeenCalledWith(profileB);
      expect(mockSetProfile).not.toHaveBeenCalledWith(profileA);
      expect(mockSetIsLoading).toHaveBeenCalledTimes(1);
      expect(supabase.auth.signOut).not.toHaveBeenCalled();
      expect(webSession.logout).not.toHaveBeenCalled();
      expect(backendApi.get).toHaveBeenNthCalledWith(1, '/users/me/profile');
      expect(backendApi.get).toHaveBeenNthCalledWith(2, '/users/me/profile');
      for (const [, init] of fetchSpy.mock.calls) {
        expect(new Headers(init?.headers).has('Authorization')).toBe(false);
        expect(init?.credentials).toBe('include');
      }
      fetchSpy.mockRestore();
    });

    it('rejects a profile response belonging to a different authenticated user', async () => {
      const profileA = { id: 'user1', tenant_id: 'tenant-a', status: 'active' };
      vi.mocked(backendApi.get).mockResolvedValueOnce({ data: profileA });
      webSession.principal = { ...webSession.principal!, userId: 'user2' };
      const fetchSpy = vi.spyOn(global, 'fetch').mockImplementation(async (input) => ({
        ok: true,
        status: 200,
        json: async () => String(input).endsWith('/users/me/profile')
          ? { data: profileA }
          : { data: { roles: [] } },
      } as Response));
      const userB = { ...defaultCallbacks.user, id: 'user2', email: 'b@example.test' };
      const { result } = renderHook(() =>
        useProfileManager({ ...defaultCallbacks, user: userB })
      );

      await act(async () => {
        await result.current.fetchUserData('user2', 'b@example.test', 'token-b');
      });

      expect(mockSetProfile).toHaveBeenCalledWith(null);
      expect(mockSetProfile).not.toHaveBeenCalledWith(profileA);
      expect(supabase.auth.signOut).not.toHaveBeenCalled();
      expect(backendApi.get).toHaveBeenCalledExactlyOnceWith('/users/me/profile');
      fetchSpy.mockRestore();
    });
  });
});
