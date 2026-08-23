/**
 * Tests for AuthContext — AuthProvider + useAuth hook
 *
 * Mocks Supabase client, backendApi, rate limiter, and security audit logger.
 * Uses renderHook with AuthProvider wrapper inside MemoryRouter.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

// ---------- mocks (must be before imports) ----------

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('@/integrations/supabase/client', () => {
  const onAuthStateChangeCb: Array<(event: string, session: unknown) => void> = [];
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
    reset = vi.fn().mockResolvedValue(undefined);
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

const mockOfflineQueueClearAll = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('@/lib/offline/offlineQueue', () => ({
  offlineQueue: { clearAll: mockOfflineQueueClearAll },
}));

// R45: logout must ALSO flush the offline READ stores (students/grades/…), not
// just the mutation queue, so a shared device leaves no prior-tenant PII at rest.
const mockOfflineStorageClearAll = vi.hoisted(() =>
  vi.fn().mockResolvedValue(undefined),
);
vi.mock('@/lib/offline/offlineStorage', () => ({
  offlineStorage: { clearAll: mockOfflineStorageClearAll },
  STORES: {},
}));

// Import after mocks
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { backendApi } from '@/lib/api/backendApi';
import { trackEvent } from '@/lib/posthog';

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

// ---------- tests ----------

describe('AuthContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

    it('should resolve username to email before sign in', async () => {
      vi.mocked(backendApi.get).mockResolvedValueOnce({ data: { email: 'resolved@b.com' } } as never);
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: { id: 'u1' }, session: { access_token: 'tok' } },
        error: null,
      } as never);
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'u1' } },
        error: null,
      } as never);

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.signIn('myuser', 'Password1!');
      });

      expect(backendApi.get).toHaveBeenCalledWith('/auth/resolve-username/myuser');
      expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
        email: 'resolved@b.com',
        password: 'Password1!',
      });
    });

    it('should return error on failed sign in', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'Invalid credentials' },
      } as never);

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      let signInResult: { error: Error | null } | undefined;
      await act(async () => {
        signInResult = await result.current.signIn('a@b.com', 'wrong');
      });

      expect(signInResult!.error).toBeInstanceOf(Error);
      expect(signInResult!.error!.message).toBe('Invalid credentials');
    });

    it('should handle sign in with failed supabase call gracefully', async () => {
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
      expect(signInResult!.error!.message).toBe('Network failure');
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
      expect(mockOfflineQueueClearAll).toHaveBeenCalled();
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

      expect(mockOfflineQueueClearAll).not.toHaveBeenCalled();
      expect(mockOfflineStorageClearAll).not.toHaveBeenCalled();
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

      expect(mockOfflineQueueClearAll).toHaveBeenCalled();
    });

    it('should flush the offline READ stores on logout (R45 — data-at-rest)', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.signOut();
      });

      expect(mockOfflineStorageClearAll).toHaveBeenCalled();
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

      expect(signUpResult!.error).toBeNull();
      expect(supabase.auth.signUp).toHaveBeenCalled();
      expect(backendApi.post).toHaveBeenCalledWith('/organization/initialize', expect.objectContaining({
        schoolName: 'Test School',
      }));
      // R16-05 regression: the SG-8 user_signup funnel event fires on a
      // successful sign-up (not as a dead, never-invoked helper).
      expect(trackEvent).toHaveBeenCalledWith('user_signup', { method: 'password' });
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
