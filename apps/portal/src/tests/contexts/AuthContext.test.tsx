/**
 * Tests for AuthContext — AuthProvider + useAuth hook
 *
 * Mocks Supabase client, backendApi, rate limiter, and security audit logger.
 * Uses renderHook with AuthProvider wrapper inside MemoryRouter.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, renderHook, act, fireEvent, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';

// ---------- mocks (must be before imports) ----------

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

const onAuthStateChangeCb = vi.hoisted(
  () => [] as Array<(event: string, session: unknown) => void>,
);
const mockRateLimiterReset = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('@/lib/auth/supabase-client', () => {
  return {
    supabase: {
      auth: {
        signUp: vi.fn(),
        signInWithPassword: vi.fn(),
        signOut: vi.fn().mockResolvedValue({}),
        getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
        getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
        refreshSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
        signInWithOAuth: vi.fn(),
        onAuthStateChange: vi.fn((_cb: (event: string, session: unknown) => void) => {
          onAuthStateChangeCb.push(_cb);
          return { data: { subscription: { unsubscribe: vi.fn() } } };
        }),
      },
    },
    __onAuthStateChangeCb: onAuthStateChangeCb,
  };
});

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    defaults: { baseURL: '/api/v1', timeout: 10_000 },
    get: vi.fn().mockResolvedValue({ data: null }),
    post: vi.fn().mockResolvedValue({ data: null }),
  },
}));

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: null }),
    post: vi.fn().mockResolvedValue({ data: null }),
  },
}));

vi.mock('@/lib/rate-limiter', () => {
  class MockRateLimiter {
    isAllowed = vi.fn().mockResolvedValue({ allowed: true });
    reset = mockRateLimiterReset;
  }
  return { RateLimiter: MockRateLimiter };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/lib/auth/securityAuditLogger', () => ({
  logLoginSuccess: vi.fn(),
  logLoginFailure: vi.fn(),
  logLogout: vi.fn(),
}));

vi.mock('@/lib/csrf', () => ({
  clearCSRFToken: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/posthog', () => ({
  trackEvent: vi.fn(),
}));

const mockPurgeLegacyOfflineQueueData = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('@/lib/offline/offline-purge', () => ({
  purgeLegacyOfflineQueueData: mockPurgeLegacyOfflineQueueData,
}));

// Import after mocks
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
} from '@tanstack/react-query';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { FINANCE_AUTHORITY_CHANGED_EVENT } from '@/lib/finance-authority-cache';
import { supabase } from '@/lib/auth/supabase-client';
import { backendApi } from '@/lib/api/backendApi';
import { trackEvent } from '@/lib/posthog';
import { logLoginFailure } from '@/lib/auth/securityAuditLogger';

// ---------- wrapper ----------

// AuthProvider calls useQueryClient() (logout cache flush), so it must be
// rendered inside a QueryClientProvider — same as the App.tsx tree.
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, gcTime: 0 } },
});

function wrapper({ children }: { children: React.ReactNode }) {
  return (
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>{children}</AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

const authorityProbeMounted = vi.fn();

function AuthoritySnapshotProbe() {
  const { getCurrentOrganizationId } = useAuth();
  React.useEffect(() => {
    authorityProbeMounted();
  }, []);
  const [draft, setDraft] = React.useState('');
  const query = useQuery({
    queryKey: ['authority-snapshot-probe'],
    queryFn: async () => ({ secret: 'fresh-query' }),
    enabled: false,
  });
  const mutation = useMutation({
    mutationFn: async () => ({ secret: 'old-mutation' }),
  });
  return (
    <>
      <span data-testid="authority-organization">
        {getCurrentOrganizationId() ?? 'organization-empty'}
      </span>
      <span data-testid="authority-query">{query.data?.secret ?? 'query-empty'}</span>
      <span data-testid="authority-mutation">
        {mutation.data?.secret ?? 'mutation-empty'}
      </span>
      <input
        aria-label="Authority draft"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
      <button type="button" onClick={() => mutation.mutate()}>
        Store mutation result
      </button>
    </>
  );
}

// ---------- tests ----------

describe('AuthContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRateLimiterReset.mockResolvedValue(undefined);
    queryClient.clear();
    vi.mocked(supabase.auth.signOut).mockResolvedValue({ error: null } as never);
    // Reset getSession to return no session (unauthenticated default)
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: null },
      error: null,
    } as never);
  });

  describe('useAuth outside provider', () => {
    it('should throw when used outside AuthProvider', () => {
      function UseAuthWithoutProvider() {
        useAuth();
        return null;
      }

      // Server rendering exercises the hook synchronously without creating a
      // client root that React can schedule again after this assertion ends.
      expect(() => renderToString(<UseAuthWithoutProvider />)).toThrow(
        'useAuth must be used within an AuthProvider',
      );
    });
  });

  describe('initial state', () => {
    it('should start with null user, null session, and isLoading true then resolve', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      // Eventually isLoading should become false
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.user).toBeNull();
      expect(result.current.session).toBeNull();
      expect(result.current.profile).toBeNull();
      expect(result.current.roles).toEqual([]);
    });
  });

  describe('authority transitions', () => {
    it('remounts mounted query and mutation observers without old-authority data', async () => {
      queryClient.setQueryData(['authority-snapshot-probe'], {
        secret: 'old-query',
      });
      render(
        <MemoryRouter>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <AuthoritySnapshotProbe />
            </AuthProvider>
          </QueryClientProvider>
        </MemoryRouter>,
      );

      expect(screen.getByTestId('authority-query')).toHaveTextContent('old-query');
      fireEvent.click(screen.getByRole('button', { name: 'Store mutation result' }));
      await waitFor(() =>
        expect(screen.getByTestId('authority-mutation')).toHaveTextContent(
          'old-mutation',
        ),
      );

      act(() => window.dispatchEvent(new Event(FINANCE_AUTHORITY_CHANGED_EVENT)));

      await waitFor(() => {
        expect(screen.getByTestId('authority-query')).toHaveTextContent('query-empty');
        expect(screen.getByTestId('authority-mutation')).toHaveTextContent(
          'mutation-empty',
        );
      });
      expect(queryClient.getQueryCache().getAll()).toHaveLength(1);
      expect(queryClient.getMutationCache().getAll()).toHaveLength(0);
    });

    it('preserves mounted observers and draft state on same-user TOKEN_REFRESHED', async () => {
      const unchangedAuthorityVersion = `v1:${'a'.repeat(64)}`;
      sessionStorage.removeItem('authContext_roles_u1');
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: {
          session: {
            user: { id: 'u1', email: 'person@example.test' },
            access_token: 'token-1',
          },
        },
        error: null,
      } as never);
      const fetchSpy = vi.spyOn(global, 'fetch').mockImplementation(async (input) => ({
        ok: true,
        json: async () =>
          String(input).endsWith('/users/me/profile')
            ? {
                data: {
                  id: 'u1',
                  status: 'active',
                  tenant_id: 'tenant-1',
                  organization_id: 'organization-1',
                },
              }
            : {
                data: {
                  roles: ['finance'],
                  authorityVersion: unchangedAuthorityVersion,
                },
              },
      } as Response));

      render(
        <MemoryRouter>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <AuthoritySnapshotProbe />
            </AuthProvider>
          </QueryClientProvider>
        </MemoryRouter>,
      );
      await waitFor(() =>
        expect(fetchSpy).toHaveBeenCalledWith(
          '/api/v1/auth/roles',
          expect.objectContaining({
            headers: { Authorization: 'Bearer token-1' },
          }),
        ),
      );

      act(() => {
        queryClient.setQueryData(['authority-snapshot-probe'], {
          secret: 'still-authorized-query',
        });
      });
      fireEvent.click(screen.getByRole('button', { name: 'Store mutation result' }));
      fireEvent.change(screen.getByRole('textbox', { name: 'Authority draft' }), {
        target: { value: 'unsaved fee correction' },
      });
      await waitFor(() =>
        expect(screen.getByTestId('authority-mutation')).toHaveTextContent(
          'old-mutation',
        ),
      );
      const mountsBeforeRefresh = authorityProbeMounted.mock.calls.length;

      act(() => {
        onAuthStateChangeCb[onAuthStateChangeCb.length - 1]?.('TOKEN_REFRESHED', {
          user: { id: 'u1', email: 'person@example.test' },
          access_token: 'token-2',
        });
      });
      await waitFor(() =>
        expect(fetchSpy).toHaveBeenCalledWith(
          '/api/v1/users/me/profile',
          expect.objectContaining({
            headers: { Authorization: 'Bearer token-2' },
          }),
        ),
      );

      expect(screen.getByTestId('authority-query')).toHaveTextContent(
        'still-authorized-query',
      );
      expect(screen.getByTestId('authority-mutation')).toHaveTextContent(
        'old-mutation',
      );
      expect(screen.getByRole('textbox', { name: 'Authority draft' })).toHaveValue(
        'unsaved fee correction',
      );
      expect(authorityProbeMounted).toHaveBeenCalledTimes(mountsBeforeRefresh);
      fetchSpy.mockRestore();
    });

    it('evicts old snapshots when the same role moves organizations remotely', async () => {
      const organizationAVersion = `v1:${'a'.repeat(64)}`;
      const organizationBVersion = `v1:${'b'.repeat(64)}`;
      let currentAuthorityVersion = organizationAVersion;
      sessionStorage.removeItem('authContext_roles_u1');
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: {
          session: {
            user: { id: 'u1', email: 'person@example.test' },
            access_token: 'token-1',
          },
        },
        error: null,
      } as never);
      const fetchSpy = vi.spyOn(global, 'fetch').mockImplementation(async (input) => ({
        ok: true,
        json: async () =>
          String(input).endsWith('/users/me/profile')
            ? {
                data: {
                  id: 'u1',
                  status: 'active',
                  tenant_id: 'tenant-1',
                  organization_id: 'unchanged-profile-organization',
                },
              }
            : {
                data: {
                  // The public role name is intentionally unchanged; only the
                  // opaque server version exposes ADMIN@A -> ADMIN@B.
                  roles: ['admin'],
                  authorityVersion: currentAuthorityVersion,
                },
              },
      } as Response));

      render(
        <MemoryRouter>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <AuthoritySnapshotProbe />
            </AuthProvider>
          </QueryClientProvider>
        </MemoryRouter>,
      );
      await waitFor(() =>
        expect(fetchSpy).toHaveBeenCalledWith(
          '/api/v1/auth/roles',
          expect.objectContaining({
            headers: { Authorization: 'Bearer token-1' },
          }),
        ),
      );

      act(() => {
        queryClient.setQueryData(['authority-snapshot-probe'], {
          secret: 'organization-a-query',
        });
      });
      fireEvent.click(screen.getByRole('button', { name: 'Store mutation result' }));
      fireEvent.change(screen.getByRole('textbox', { name: 'Authority draft' }), {
        target: { value: 'organization A draft' },
      });
      await waitFor(() =>
        expect(screen.getByTestId('authority-mutation')).toHaveTextContent(
          'old-mutation',
        ),
      );
      const mountsBeforeMove = authorityProbeMounted.mock.calls.length;

      currentAuthorityVersion = organizationBVersion;
      act(() => {
        onAuthStateChangeCb[onAuthStateChangeCb.length - 1]?.('TOKEN_REFRESHED', {
          user: { id: 'u1', email: 'person@example.test' },
          access_token: 'token-2',
        });
      });

      await waitFor(() => {
        expect(screen.getByTestId('authority-query')).toHaveTextContent('query-empty');
        expect(screen.getByTestId('authority-mutation')).toHaveTextContent(
          'mutation-empty',
        );
        expect(screen.getByRole('textbox', { name: 'Authority draft' })).toHaveValue('');
      });
      expect(authorityProbeMounted).toHaveBeenCalledTimes(mountsBeforeMove + 1);
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/v1/auth/roles',
        expect.objectContaining({
          headers: { Authorization: 'Bearer token-2' },
        }),
      );
      fetchSpy.mockRestore();
    });

    it('remounts when profile organization changes with identical role names', async () => {
      let profileOrganization = 'organization-a';
      let authorityVersion = `v1:${'a'.repeat(64)}`;
      sessionStorage.removeItem('authContext_roles_u1');
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: {
          session: {
            user: { id: 'u1', email: 'person@example.test' },
            access_token: 'token-1',
          },
        },
        error: null,
      } as never);
      const fetchSpy = vi.spyOn(global, 'fetch').mockImplementation(
        async (input) => ({
          ok: true,
          json: async () =>
            String(input).endsWith('/users/me/profile')
              ? {
                  data: {
                    id: 'u1',
                    status: 'active',
                    tenant_id: 'tenant-1',
                    organization_id: profileOrganization,
                    school_id: profileOrganization,
                  },
                }
              : {
                  data: {
                    roles: ['admin'],
                    authorityVersion,
                  },
                },
        } as Response),
      );

      render(
        <MemoryRouter>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <AuthoritySnapshotProbe />
            </AuthProvider>
          </QueryClientProvider>
        </MemoryRouter>,
      );
      await waitFor(() =>
        expect(fetchSpy).toHaveBeenCalledWith(
          '/api/v1/auth/roles',
          expect.objectContaining({
            headers: { Authorization: 'Bearer token-1' },
          }),
        ),
      );

      act(() => {
        queryClient.setQueryData(['authority-snapshot-probe'], {
          secret: 'organization-a-query',
        });
      });
      fireEvent.click(screen.getByRole('button', { name: 'Store mutation result' }));
      fireEvent.change(screen.getByRole('textbox', { name: 'Authority draft' }), {
        target: { value: 'organization A draft' },
      });
      await waitFor(() =>
        expect(screen.getByTestId('authority-mutation')).toHaveTextContent(
          'old-mutation',
        ),
      );
      const mountsBeforeMove = authorityProbeMounted.mock.calls.length;

      // The role name remains ADMIN. The backend version changes solely
      // because its atomic authority snapshot includes the moved profile row.
      profileOrganization = 'organization-b';
      authorityVersion = `v1:${'b'.repeat(64)}`;
      act(() => {
        onAuthStateChangeCb[onAuthStateChangeCb.length - 1]?.('TOKEN_REFRESHED', {
          user: { id: 'u1', email: 'person@example.test' },
          access_token: 'token-2',
        });
      });

      await waitFor(() => {
        expect(screen.getByTestId('authority-query')).toHaveTextContent('query-empty');
        expect(screen.getByTestId('authority-mutation')).toHaveTextContent(
          'mutation-empty',
        );
        expect(screen.getByRole('textbox', { name: 'Authority draft' })).toHaveValue('');
      });
      expect(authorityProbeMounted).toHaveBeenCalledTimes(mountsBeforeMove + 1);
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/v1/users/me/profile',
        expect.objectContaining({
          headers: { Authorization: 'Bearer token-2' },
        }),
      );
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/v1/auth/roles',
        expect.objectContaining({
          headers: { Authorization: 'Bearer token-2' },
        }),
      );
      fetchSpy.mockRestore();
    });

    it('does not publish a moved profile before old-scope caches are evicted', async () => {
      let profileOrganization = 'organization-a';
      let resolveRefreshRoles: ((response: Response) => void) | undefined;
      const refreshRoles = new Promise<Response>((resolve) => {
        resolveRefreshRoles = resolve;
      });
      sessionStorage.removeItem('authContext_roles_u1');
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: {
          session: {
            user: { id: 'u1', email: 'person@example.test' },
            access_token: 'token-1',
          },
        },
        error: null,
      } as never);
      const fetchSpy = vi.spyOn(global, 'fetch').mockImplementation(
        async (input, init) => {
          const authorization = (init?.headers as Record<string, string>)
            ?.Authorization;
          if (
            String(input).endsWith('/auth/roles') &&
            authorization === 'Bearer token-2'
          ) {
            return refreshRoles;
          }
          return {
            ok: true,
            json: async () =>
              String(input).endsWith('/users/me/profile')
                ? {
                    data: {
                      id: 'u1',
                      status: 'active',
                      tenant_id: 'tenant-1',
                      organization_id: profileOrganization,
                      school_id: profileOrganization,
                    },
                  }
                : {
                    data: {
                      roles: ['admin'],
                      authorityVersion: `v1:${'a'.repeat(64)}`,
                    },
                  },
          } as Response;
        },
      );

      render(
        <MemoryRouter>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <AuthoritySnapshotProbe />
            </AuthProvider>
          </QueryClientProvider>
        </MemoryRouter>,
      );
      await waitFor(() =>
        expect(screen.getByTestId('authority-organization')).toHaveTextContent(
          'organization-a',
        ),
      );
      act(() => {
        queryClient.setQueryData(['authority-snapshot-probe'], {
          secret: 'organization-a-query',
        });
      });
      const mountsBeforeMove = authorityProbeMounted.mock.calls.length;

      profileOrganization = 'organization-b';
      act(() => {
        onAuthStateChangeCb[onAuthStateChangeCb.length - 1]?.('TOKEN_REFRESHED', {
          user: { id: 'u1', email: 'person@example.test' },
          access_token: 'token-2',
        });
      });
      await waitFor(() =>
        expect(fetchSpy).toHaveBeenCalledWith(
          '/api/v1/auth/roles',
          expect.objectContaining({
            headers: { Authorization: 'Bearer token-2' },
          }),
        ),
      );

      // The fresh profile response has arrived, but the version comparison is
      // intentionally held open. Never combine its B scope with A snapshots.
      expect(screen.getByTestId('authority-organization')).toHaveTextContent(
        'organization-a',
      );
      expect(screen.getByTestId('authority-query')).toHaveTextContent(
        'organization-a-query',
      );
      expect(authorityProbeMounted).toHaveBeenCalledTimes(mountsBeforeMove);

      await act(async () => {
        resolveRefreshRoles?.({
          ok: true,
          json: async () => ({
            data: {
              roles: ['admin'],
              authorityVersion: `v1:${'b'.repeat(64)}`,
            },
          }),
        } as Response);
      });
      await waitFor(() => {
        expect(screen.getByTestId('authority-organization')).toHaveTextContent(
          'organization-b',
        );
        expect(screen.getByTestId('authority-query')).toHaveTextContent('query-empty');
      });
      expect(authorityProbeMounted).toHaveBeenCalledTimes(mountsBeforeMove + 1);
      fetchSpy.mockRestore();
    });
  });

  describe('signIn', () => {
    it('should sign in with email successfully', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: { id: 'u1', email: 'a@b.com' }, session: { access_token: 'tok' } },
        error: null,
      } as never);
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'u1' } },
        error: null,
      } as never);

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      let signInResult: { error: Error | null } | undefined;
      await act(async () => {
        signInResult = await result.current.signIn('a@b.com', 'Password1!');
      });

      expect(signInResult!.error).toBeNull();
      expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
        email: 'a@b.com',
        password: 'Password1!',
      });
      // R16-05 regression: the SG-8 user_login funnel event fires on a
      // successful sign-in (not as a dead, never-invoked helper).
      expect(trackEvent).toHaveBeenCalledWith('user_login', { method: 'password' });
    });

    it('keeps sign-in successful when the best-effort post-login user lookup resolves an error', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: { id: 'u1' }, session: { access_token: 'tok' } },
        error: null,
      } as never);
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: null },
        error: { message: 'user lookup unavailable' },
      } as never);
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      let signInResult: { error: Error | null } | undefined;
      await act(async () => {
        signInResult = await result.current.signIn('a@b.com', 'Password1!');
      });

      expect(signInResult?.error).toBeNull();
      expect(backendApi.post).toHaveBeenCalledWith('/auth/session/login');
      expect(trackEvent).toHaveBeenCalledWith('user_login', { method: 'password' });
    });

    it('does not report a credential failure after the provider established a session', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: { id: 'u1' }, session: { access_token: 'tok' } },
        error: null,
      } as never);
      mockRateLimiterReset.mockRejectedValueOnce(
        new Error('local limiter cleanup unavailable'),
      );
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      let signInResult: { error: Error | null } | undefined;
      await act(async () => {
        signInResult = await result.current.signIn('a@b.com', 'Password1!');
      });

      expect(signInResult?.error).toBeNull();
      expect(trackEvent).toHaveBeenCalledWith('user_login', { method: 'password' });
      expect(logLoginFailure).not.toHaveBeenCalled();
    });

    it('does NOT fire the user_login event on a failed sign-in', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'Invalid credentials' },
      } as never);

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.signIn('a@b.com', 'wrong');
      });

      expect(trackEvent).not.toHaveBeenCalledWith('user_login', expect.anything());
    });

    it('rejects a username without calling the public email resolver', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      let signInResult: { error: Error | null } | undefined;
      await act(async () => {
        signInResult = await result.current.signIn('myuser', 'Password1!');
      });

      expect(signInResult?.error?.message).toBe(
        'Please sign in with your email address',
      );
      expect(backendApi.get).not.toHaveBeenCalledWith(
        '/auth/resolve-username/myuser',
      );
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    });

    it('should return error on failed sign in', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'User not found', code: 'identity_missing' },
      } as never);

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      let signInResult: { error: Error | null } | undefined;
      await act(async () => {
        signInResult = await result.current.signIn('a@b.com', 'wrong');
      });

      expect(signInResult!.error).toBeInstanceOf(Error);
      expect(signInResult!.error!.message).toBe('Invalid email or password');
      expect(logLoginFailure).toHaveBeenCalledWith(
        'a@b.com',
        'Invalid email or password',
      );
      expect(logLoginFailure).not.toHaveBeenCalledWith(
        expect.anything(),
        expect.stringContaining('User not found'),
      );
    });

    it('maps a resolved provider outage to the same stable sign-in failure', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'Network failure' },
      } as never);

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      let signInResult: { error: Error | null } | undefined;
      await act(async () => {
        signInResult = await result.current.signIn('a@b.com', 'pass');
      });

      expect(signInResult!.error).toBeInstanceOf(Error);
      expect(signInResult!.error!.message).toBe('Invalid email or password');
    });

    it('maps a thrown provider diagnostic to the stable result without logging it', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockRejectedValue(
        new Error('account disabled for internal-user-419'),
      );

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      let signInResult: { error: Error | null } | undefined;
      await act(async () => {
        signInResult = await result.current.signIn('a@b.com', 'pass');
      });

      expect(signInResult?.error?.message).toBe('Invalid email or password');
      expect(logLoginFailure).toHaveBeenCalledWith(
        'a@b.com',
        'Invalid email or password',
      );
      expect(logLoginFailure).not.toHaveBeenCalledWith(
        expect.anything(),
        expect.stringContaining('internal-user-419'),
      );
    });

    it('keeps the stable sign-in result when the client audit transport fails', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'Email does not exist' },
      } as never);
      vi.mocked(logLoginFailure).mockRejectedValueOnce(
        new Error('audit endpoint exposed its diagnostic'),
      );

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      let signInResult: { error: Error | null } | undefined;
      await act(async () => {
        signInResult = await result.current.signIn('a@b.com', 'pass');
      });

      expect(signInResult?.error?.message).toBe('Invalid email or password');
    });
  });

  describe('signOut', () => {
    it('should clear state and navigate to /', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.signOut();
      });

      expect(supabase.auth.signOut).toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true });
    });

    it('falls back to local sign-out when global revocation returns an error', async () => {
      vi.mocked(supabase.auth.signOut)
        .mockResolvedValueOnce({ error: { message: 'global unavailable' } } as never)
        .mockResolvedValueOnce({ error: null } as never);
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.signOut();
      });

      expect(supabase.auth.signOut).toHaveBeenNthCalledWith(1);
      expect(supabase.auth.signOut).toHaveBeenNthCalledWith(2, { scope: 'local' });
      expect(mockPurgeLegacyOfflineQueueData).toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true });
    });

    it('does not flush or navigate when both global and local sign-out fail', async () => {
      vi.mocked(supabase.auth.signOut)
        .mockResolvedValueOnce({ error: { message: 'global unavailable' } } as never)
        .mockResolvedValueOnce({ error: { message: 'local unavailable' } } as never);
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await expect(
        act(async () => {
          await result.current.signOut();
        }),
      ).rejects.toThrow('local unavailable');

      expect(mockPurgeLegacyOfflineQueueData).not.toHaveBeenCalled();
      expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('should clear the React Query cache on logout (FE-2 regression)', async () => {
      const clearSpy = vi.spyOn(queryClient, 'clear');
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.signOut();
      });

      expect(clearSpy).toHaveBeenCalled();
      clearSpy.mockRestore();
    });

    it('should flush the offline queue on logout (FE-3 regression)', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.signOut();
      });

      expect(mockPurgeLegacyOfflineQueueData).toHaveBeenCalled();
    });

    it('should purge the offline read cache on logout (R45 — data-at-rest)', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.signOut();
      });

      expect(mockPurgeLegacyOfflineQueueData).toHaveBeenCalled();
    });

    it('should remove per-user sessionStorage caches on logout (FE-5/FE-6 regression)', async () => {
      sessionStorage.setItem('authContext_roles_u1', JSON.stringify({ roles: [{ role: 'admin' }], timestamp: Date.now() }));
      sessionStorage.setItem('authContext_roles_u2', JSON.stringify({ roles: [{ role: 'teacher' }], timestamp: Date.now() }));
      sessionStorage.setItem('analytics_session_id', 'session-abc');
      sessionStorage.setItem('unrelated_key', 'keep-me');

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.signOut();
      });

      expect(sessionStorage.getItem('authContext_roles_u1')).toBeNull();
      expect(sessionStorage.getItem('authContext_roles_u2')).toBeNull();
      expect(sessionStorage.getItem('analytics_session_id')).toBeNull();
      // Non-auth keys must survive logout untouched
      expect(sessionStorage.getItem('unrelated_key')).toBe('keep-me');
      sessionStorage.removeItem('unrelated_key');
    });
  });

  describe('refreshUserData', () => {
    it('bypasses the role cache and fetches current roles explicitly', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      sessionStorage.setItem(
        'authContext_roles_u1',
        JSON.stringify({ roles: [{ role: 'teacher' }], timestamp: Date.now() }),
      );
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: {
          session: {
            user: { id: 'u1', email: 'person@example.test' },
            access_token: 'fresh-token',
          },
        },
        error: null,
      } as never);
      vi.mocked(backendApi.get).mockResolvedValueOnce({
        data: { id: 'u1', status: 'active', tenant_id: 'tenant-1' },
      } as never);
      const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue({
        ok: true,
        json: async () => ({ data: { roles: ['admin'] } }),
      } as Response);

      await act(async () => {
        await result.current.refreshUserData();
      });

      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/v1/auth/roles',
        expect.objectContaining({
          headers: { Authorization: 'Bearer fresh-token' },
        }),
      );
      expect(result.current.roles).toEqual([{ role: 'admin' }]);
      fetchSpy.mockRestore();
    });

    it('evicts finance data when the same role may have moved server organization scope', async () => {
      const staleAuthority = {
        organizationId: 'unchanged-profile-org',
        roles: ['finance'],
        tenantId: 'tenant-1',
        userId: 'u1',
      };
      queryClient.setQueryData(
        ['refunds', { limit: 25 }, staleAuthority],
        [{ id: 'server-scope-org-a' }],
      );
      queryClient.setQueryData(['unrelated-preference'], { theme: 'dark' });
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: {
          session: {
            user: { id: 'u1', email: 'person@example.test' },
            access_token: 'fresh-token',
          },
        },
        error: null,
      } as never);
      vi.mocked(backendApi.get).mockResolvedValueOnce({
        data: {
          id: 'u1',
          status: 'active',
          tenant_id: 'tenant-1',
          organization_id: 'unchanged-profile-org',
        },
      } as never);
      const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue({
        ok: true,
        // The public role response intentionally has no organization ids: a
        // finance→finance move from org A to B is invisible to the key.
        json: async () => ({ data: { roles: ['finance'] } }),
      } as Response);
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.refreshUserData();
      });

      expect(queryClient.getQueriesData({ queryKey: ['refunds'] })).toEqual([]);
      expect(result.current.roles).toEqual([{ role: 'finance' }]);
      fetchSpy.mockRestore();
    });

    it('does not treat a resolved session lookup error as an absent user', async () => {
      const sessionError = new Error('auth storage unavailable');
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: null },
        error: sessionError,
      } as never);
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await expect(result.current.refreshUserData()).rejects.toBe(sessionError);
      expect(backendApi.get).not.toHaveBeenCalled();
    });
  });

  describe('signUp under the BFF session', () => {
    // BP-TENANT-PROVISION-001 / ADR-005: AuthContext.signUp delegates to signUpUser and must refuse with no provider call.
    beforeEach(() => { vi.stubEnv('VITE_BFF_WEB_SESSION', 'true'); });
    afterEach(() => { vi.unstubAllEnvs(); });
    it('refuses sign-up without calling supabase.auth.signUp, signInWithPassword or getSession', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      vi.mocked(supabase.auth.signUp).mockClear();
      vi.mocked(supabase.auth.signInWithPassword).mockClear();
      vi.mocked(supabase.auth.getSession).mockClear();

      let signUpResult: { error: Error | null } | undefined;
      await act(async () => {
        signUpResult = await result.current.signUp('a@b.com', 'Password1!', 'John Doe', {
          schoolName: 'Test School',
          countryCode: 'KE',
          currency: 'KES',
          schoolType: 'secondary',
        });
      });

      expect(signUpResult!.error?.message).toMatch(/created by the school's administrator or by BrightPath/);
      expect(supabase.auth.signUp).not.toHaveBeenCalled();
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
      expect(supabase.auth.getSession).not.toHaveBeenCalled();
    });
  });

  describe('signUp', () => {
    // BP-TENANT-PROVISION-001: the legacy provider sign-up is kept only when the BFF is disabled.
    beforeEach(() => { vi.stubEnv('VITE_BFF_WEB_SESSION', 'false'); });
    afterEach(() => { vi.unstubAllEnvs(); });
    it('should sign up and initialize org on success', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: { user: { id: 'u1' }, session: { access_token: 'tok' } },
        error: null,
      } as never);
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: { access_token: 'tok', user: { id: 'u1' } } },
        error: null,
      } as never);
      vi.mocked(backendApi.post).mockResolvedValue({ data: {} } as never);

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      let signUpResult: { error: Error | null } | undefined;
      await act(async () => {
        signUpResult = await result.current.signUp('a@b.com', 'Password1!', 'John Doe', {
          schoolName: 'Test School',
          countryCode: 'KE',
          currency: 'KES',
          schoolType: 'secondary',
        });
      });

      expect(signUpResult!.error).toBeNull();
      expect(supabase.auth.signUp).toHaveBeenCalled();
      expect(backendApi.post).toHaveBeenCalledWith('/organization/initialize', expect.objectContaining({
        schoolName: 'Test School',
      }));
      // R16-05 regression: the SG-8 user_signup funnel event fires on a
      // successful sign-up (not as a dead, never-invoked helper).
      expect(trackEvent).toHaveBeenCalledWith('user_signup', { method: 'password' });
    });

    it('does not initialize an organization when the session lookup resolves an error', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: { user: { id: 'u1' }, session: null },
        error: null,
      } as never);
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: null },
        error: { message: 'session lookup unavailable' },
      } as never);
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      let signUpResult: { error: Error | null } | undefined;
      await act(async () => {
        signUpResult = await result.current.signUp('a@b.com', 'Password1!', 'John Doe', {
          schoolName: 'Test School', countryCode: 'KE', currency: 'KES', schoolType: 'secondary',
        });
      });

      expect(signUpResult?.error?.message).toBe('session lookup unavailable');
      expect(backendApi.post).not.toHaveBeenCalledWith('/organization/initialize', expect.anything());
    });

    it('does not initialize when the post-login session retry resolves an error', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: { user: { id: 'u1' }, session: null }, error: null,
      } as never);
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: { id: 'u1' }, session: { access_token: 'tok' } }, error: null,
      } as never);
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      vi.mocked(supabase.auth.getSession)
        .mockResolvedValueOnce({ data: { session: null }, error: null } as never)
        .mockResolvedValueOnce({
          data: { session: null }, error: { message: 'retry lookup unavailable' },
        } as never);

      let signUpResult: { error: Error | null } | undefined;
      await act(async () => {
        signUpResult = await result.current.signUp('a@b.com', 'Password1!', 'John Doe', {
          schoolName: 'Test School', countryCode: 'KE', currency: 'KES', schoolType: 'secondary',
        });
      });

      expect(signUpResult?.error?.message).toBe('retry lookup unavailable');
      expect(backendApi.post).not.toHaveBeenCalledWith('/organization/initialize', expect.anything());
    });

    it('does NOT fire the user_signup event when signup fails', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'Signup failed' },
      } as never);

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.signUp('a@b.com', 'p', 'John', {
          schoolName: 'S', countryCode: 'KE', currency: 'KES', schoolType: 'secondary',
        });
      });

      expect(trackEvent).not.toHaveBeenCalledWith('user_signup', expect.anything());
    });

    it('should return error when signup fails', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'Signup failed' },
      } as never);

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      let signUpResult: { error: Error | null } | undefined;
      await act(async () => {
        signUpResult = await result.current.signUp('a@b.com', 'p', 'John', {
          schoolName: 'S', countryCode: 'KE', currency: 'KES', schoolType: 'secondary',
        });
      });

      expect(signUpResult!.error).toBeInstanceOf(Error);
      expect(signUpResult!.error!.message).toBe('Signup failed');
    });
  });

  describe('refreshToken', () => {
    it('should call supabase.auth.refreshSession', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.refreshToken();
      });

      expect(supabase.auth.refreshSession).toHaveBeenCalled();
    });

    it('signs out when Supabase resolves a refresh error', async () => {
      vi.mocked(supabase.auth.refreshSession).mockResolvedValueOnce({
        data: { user: null, session: null },
        error: { message: 'Refresh token revoked' },
      } as never);
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.refreshToken();
      });

      expect(supabase.auth.signOut).toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true });
    });
  });

  describe('role/permission helpers', () => {
    it('hasRole returns false when no roles', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.hasRole('admin')).toBe(false);
    });

    it('hasAnyRole returns false when no roles', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.hasAnyRole(['admin', 'owner'])).toBe(false);
    });

    it('getCurrentTenantId returns null when no profile', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.getCurrentTenantId()).toBeNull();
    });

    it('getCurrentSchoolId returns null when no profile', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.getCurrentSchoolId()).toBeNull();
    });

    it('getCurrentUserRoles returns empty array', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.getCurrentUserRoles()).toEqual([]);
    });

  });
});
