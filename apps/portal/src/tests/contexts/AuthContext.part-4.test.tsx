import { mockNavigate,mockRateLimiterReset,queryClient,webSession,wrapper } from './AuthContext.fixtures';
import { useAuth } from '@/contexts/AuthContext';
import { backendApi } from '@/lib/api/backendApi';
import { supabase } from '@/lib/auth/supabase-client';
import { trackEvent } from '@/lib/posthog';
import { act,renderHook,waitFor } from '@testing-library/react';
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
describe('refreshUserData', () => {

    it('bypasses the role cache and fetches current roles explicitly', async () => {
      webSession.principal = { userId: 'u1' };
      webSession.status.mockResolvedValue({ userId: 'u1' });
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
          credentials: 'include',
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
      webSession.principal = { userId: 'u1' };
      webSession.status.mockResolvedValue({ userId: 'u1' });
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
      webSession.principal = { userId: 'u1' };
      webSession.status.mockResolvedValue({ userId: 'u1' });
      const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue({
        ok: true,
        json: async () => ({ data: { roles: ['teacher'], authorityVersion: `v1:${'a'.repeat(64)}` } }),
      } as Response);
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await expect(result.current.refreshUserData()).resolves.toBeUndefined();
      expect(fetchSpy).toHaveBeenCalled();
      expect(supabase.auth.getSession).not.toHaveBeenCalled();
      fetchSpy.mockRestore();
    });
});
describe('signUp', () => {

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

      expect(signUpResult!.error?.message).toMatch(/not available/i);
      expect(supabase.auth.signUp).not.toHaveBeenCalled();
      expect(backendApi.post).not.toHaveBeenCalledWith('/organization/initialize', expect.anything());
      expect(trackEvent).not.toHaveBeenCalledWith('user_signup', expect.anything());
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

      expect(signUpResult?.error?.message).toMatch(/not available/i);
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

      expect(signUpResult?.error?.message).toMatch(/not available/i);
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
      expect(signUpResult!.error!.message).toMatch(/not available/i);
      expect(supabase.auth.signUp).not.toHaveBeenCalled();
    });
});
describe('refreshToken', () => {

    it('should call supabase.auth.refreshSession', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.refreshToken();
      });

      expect(webSession.refresh).toHaveBeenCalled();
      expect(supabase.auth.refreshSession).not.toHaveBeenCalled();
    });

    it('signs out when Supabase resolves a refresh error', async () => {
      webSession.refresh.mockResolvedValueOnce(null);
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.refreshToken();
      });

      expect(webSession.logout).toHaveBeenCalled();
      expect(supabase.auth.signOut).not.toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true });
    });
});

});
