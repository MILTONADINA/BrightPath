import { authorityProbeMounted,AuthoritySnapshotProbe,mockRateLimiterReset,queryClient,webSession,wrapper } from './AuthContext.fixtures';
import { AuthProvider,useAuth } from '@/contexts/AuthContext';
import { backendApi } from '@/lib/api/backendApi';
import { logLoginFailure } from '@/lib/auth/securityAuditLogger';
import { supabase } from '@/lib/auth/supabase-client';
import { trackEvent } from '@/lib/posthog';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import {
QueryClientProvider
} from '@tanstack/react-query';
import { act,fireEvent,render,renderHook,screen,waitFor } from '@testing-library/react';
import { beforeEach,describe,expect,it,vi } from 'vitest';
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
    webSession.listeners = [];
    webSession.principal = null;
    webSession.status.mockReset();
    webSession.status.mockResolvedValue(null);
    webSession.login.mockReset();
    webSession.login.mockRejectedValue(new Error('denied'));
    webSession.logout.mockReset();
    webSession.logout.mockResolvedValue(undefined);
    webSession.refresh.mockReset();
    webSession.refresh.mockResolvedValue(null);
  });
describe('authority transitions', () => {


    it('remounts when profile organization changes with identical role names', async () => {
      let profileOrganization = 'organization-a';
      let authorityVersion = `v1:${'a'.repeat(64)}`;
      sessionStorage.removeItem('authContext_roles_u1');
      webSession.principal = { userId: 'u1' };
      webSession.status.mockResolvedValue({ userId: 'u1' });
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
            credentials: 'include',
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
        webSession.listeners[webSession.listeners.length - 1]?.('REFRESHED', { userId: 'u1' });
      });

      await waitFor(() => {
        expect(screen.getByTestId('authority-query')).toHaveTextContent('query-empty');
        expect(screen.getByTestId('authority-mutation')).toHaveTextContent(
          'mutation-empty',
        );
        expect(screen.getByRole('textbox', { name: 'Authority draft' })).toHaveValue('');
      });
      expect(authorityProbeMounted).toHaveBeenCalledTimes(mountsBeforeMove + 1);
      expect(backendApi.get).toHaveBeenCalledWith('/users/me/profile');
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/v1/auth/roles',
        expect.objectContaining({
          credentials: 'include',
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
      webSession.principal = { userId: 'u1' };
      webSession.status.mockResolvedValue({ userId: 'u1' });
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: {
          session: {
            user: { id: 'u1', email: 'person@example.test' },
            access_token: 'token-1',
          },
        },
        error: null,
      } as never);
      let roleCalls = 0;
      vi.mocked(backendApi.get).mockImplementation(async () => ({
        data: {
          id: 'u1',
          status: 'active',
          tenant_id: 'tenant-1',
          organization_id: profileOrganization,
          school_id: profileOrganization,
        },
      } as never));
      const fetchSpy = vi.spyOn(global, 'fetch').mockImplementation(async (input) => {
        if (String(input).endsWith('/auth/roles')) {
          roleCalls += 1;
          if (roleCalls > 1) return refreshRoles;
        }
        return {
          ok: true,
          json: async () => ({
            data: {
              roles: ['admin'],
              authorityVersion: `v1:${'a'.repeat(64)}`,
            },
          }),
        } as Response;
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
        webSession.listeners[webSession.listeners.length - 1]?.('REFRESHED', { userId: 'u1' });
      });
      await waitFor(() =>
        expect(fetchSpy).toHaveBeenCalledWith(
          '/api/v1/auth/roles',
          expect.objectContaining({
            credentials: 'include',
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
      webSession.login.mockResolvedValue({ userId: 'u1' });

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      let signInResult: { error: Error | null } | undefined;
      await act(async () => {
        signInResult = await result.current.signIn('a@b.com', 'Password1!');
      });

      expect(signInResult!.error).toBeNull();
      expect(webSession.login).toHaveBeenCalledWith('a@b.com', 'Password1!');
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
      // R16-05 regression: the SG-8 user_login funnel event fires on a
      // successful sign-in (not as a dead, never-invoked helper).
      expect(trackEvent).toHaveBeenCalledWith('user_login', { method: 'password' });
    });

    it('keeps sign-in successful when the best-effort post-login user lookup resolves an error', async () => {
      webSession.login.mockResolvedValue({ userId: 'u1' });
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      let signInResult: { error: Error | null } | undefined;
      await act(async () => {
        signInResult = await result.current.signIn('a@b.com', 'Password1!');
      });

      expect(signInResult?.error).toBeNull();
      expect(supabase.auth.getUser).not.toHaveBeenCalled();
      expect(trackEvent).toHaveBeenCalledWith('user_login', { method: 'password' });
    });

    it('does not report a credential failure after the provider established a session', async () => {
      webSession.login.mockResolvedValue({ userId: 'u1' });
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
});

});
