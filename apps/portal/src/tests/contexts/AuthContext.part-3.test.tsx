import { mockNavigate,mockPurgeLegacyOfflineQueueData,mockRateLimiterReset,queryClient,webSession,wrapper } from './AuthContext.fixtures';
import { useAuth } from '@/contexts/AuthContext';
import { backendApi } from '@/lib/api/backendApi';
import { logLoginFailure } from '@/lib/auth/securityAuditLogger';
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
describe('signIn', () => {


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
      webSession.login.mockRejectedValue(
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

      expect(webSession.logout).toHaveBeenCalled();
      expect(supabase.auth.signOut).not.toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true });
    });

    it('falls back to local sign-out when global revocation returns an error', async () => {
      webSession.logout.mockRejectedValueOnce(new Error('global unavailable'));
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await expect(
        act(async () => {
          await result.current.signOut();
        }),
      ).rejects.toThrow('global unavailable');

      expect(webSession.logout).toHaveBeenCalledTimes(1);
      expect(supabase.auth.signOut).not.toHaveBeenCalled();
      expect(mockPurgeLegacyOfflineQueueData).toHaveBeenCalled();
      expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('does not flush or navigate when both global and local sign-out fail', async () => {
      webSession.logout.mockRejectedValueOnce(new Error('local unavailable'));
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await expect(
        act(async () => {
          await result.current.signOut();
        }),
      ).rejects.toThrow('local unavailable');

      // CSRF is already forgotten when revocation fails, so local private
      // state is cleared, but the UI must not navigate as if logout succeeded.
      expect(mockPurgeLegacyOfflineQueueData).toHaveBeenCalled();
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

});
