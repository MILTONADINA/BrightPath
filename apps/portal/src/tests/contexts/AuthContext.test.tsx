import { authorityProbeMounted,AuthoritySnapshotProbe,mockRateLimiterReset,queryClient,webSession,wrapper } from './AuthContext.fixtures';
import { AuthProvider,useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/auth/supabase-client';
import { FINANCE_AUTHORITY_CHANGED_EVENT } from '@/lib/finance-authority-cache';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import {
QueryClientProvider
} from '@tanstack/react-query';
import { act,fireEvent,render,renderHook,screen,waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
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
            credentials: 'include',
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
        webSession.listeners[webSession.listeners.length - 1]?.('REFRESHED', { userId: 'u1' });
      });
      await waitFor(() =>
        expect(
          fetchSpy.mock.calls.filter((call) => String(call[0]).includes('/auth/roles')).length,
        ).toBeGreaterThanOrEqual(2),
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

      currentAuthorityVersion = organizationBVersion;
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
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/v1/auth/roles',
        expect.objectContaining({
          credentials: 'include',
        }),
      );
      fetchSpy.mockRestore();
    });
});

});
