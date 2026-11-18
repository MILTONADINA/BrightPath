/**
 * Tests for services/authService.ts
 *
 * Password refresh goes through the BFF web session. Disabled ceremonies
 * throw AUTH_OPERATION_DISABLED and never touch supabase.auth.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    log: vi.fn(),
  },
  registerErrorTracker: vi.fn(),
}));

const mockSignOut = vi.fn();
const mockSignUp = vi.fn();
const mockSignInWithOAuth = vi.fn();
const mockSignInWithPassword = vi.fn();
const mockUpdateUser = vi.fn();
const mockGetUser = vi.fn();
const mockGetSession = vi.fn();
const mockRefreshSession = vi.fn();

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      signOut: (...args: unknown[]) => mockSignOut(...args),
      signUp: (...args: unknown[]) => mockSignUp(...args),
      signInWithOAuth: (...args: unknown[]) => mockSignInWithOAuth(...args),
      signInWithPassword: (...args: unknown[]) => mockSignInWithPassword(...args),
      updateUser: (...args: unknown[]) => mockUpdateUser(...args),
      getUser: (...args: unknown[]) => mockGetUser(...args),
      getSession: (...args: unknown[]) => mockGetSession(...args),
      refreshSession: (...args: unknown[]) => mockRefreshSession(...args),
    },
  },
}));

const web = vi.hoisted(() => ({
  currentWebSessionPrincipal: vi.fn(() => null as null),
  webSessionStatus: vi.fn(),
  webSessionRefresh: vi.fn(),
  webSessionLogin: vi.fn(),
}));

vi.mock('@/lib/api/auth/web-session', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/auth/web-session')>(
    '@/lib/api/auth/web-session',
  );
  return { ...actual, ...web };
});

const mockBackendPost = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { post: (...args: unknown[]) => mockBackendPost(...args) },
}));

import { AUTH_OPERATION_DISABLED } from '@/lib/auth/authService';
import {
  getCurrentUser,
  requireCurrentUser,
  getCurrentSession,
  signUp,
  signUpWithPhone,
  updatePassword,
  changePassword,
  signInWithOAuth,
  refreshSession,
} from '@/lib/services/authService';
import { WebSessionError } from '@/lib/api/auth/web-session';

const principal = {
  userId: 'u1',
  tenantId: 't1',
  role: 'teacher',
  mustChangePassword: false,
  assurance: 'aal1' as const,
  mfaRequired: false,
};

function expectNoProviderAuth() {
  expect(mockSignOut).not.toHaveBeenCalled();
  expect(mockSignUp).not.toHaveBeenCalled();
  expect(mockSignInWithOAuth).not.toHaveBeenCalled();
  expect(mockSignInWithPassword).not.toHaveBeenCalled();
  expect(mockUpdateUser).not.toHaveBeenCalled();
  expect(mockGetUser).not.toHaveBeenCalled();
  expect(mockGetSession).not.toHaveBeenCalled();
  expect(mockRefreshSession).not.toHaveBeenCalled();
}

describe('authService (services)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    web.currentWebSessionPrincipal.mockReturnValue(null);
  });

  describe('getCurrentUser', () => {
    it('returns the BFF principal when authenticated', async () => {
      web.webSessionStatus.mockResolvedValueOnce(principal);
      const result = await getCurrentUser();
      expect(result?.id).toBe('u1');
      expect(JSON.stringify(result)).not.toContain('access_token');
      expect(JSON.stringify(result)).not.toContain('provider-');
      expectNoProviderAuth();
    });

    it('returns null on error', async () => {
      web.webSessionStatus.mockRejectedValueOnce(new Error('Not auth'));
      const result = await getCurrentUser();
      expect(result).toBeNull();
      expectNoProviderAuth();
    });
  });

  describe('requireCurrentUser', () => {
    it('returns user when authenticated', async () => {
      web.webSessionStatus.mockResolvedValueOnce(principal);
      const result = await requireCurrentUser();
      expect(result?.id).toBe('u1');
    });

    it('throws when not authenticated', async () => {
      web.webSessionStatus.mockResolvedValueOnce(null);
      await expect(requireCurrentUser()).rejects.toThrow('User not authenticated');
    });
  });

  describe('getCurrentSession', () => {
    it('returns null and never a provider session', async () => {
      mockGetSession.mockResolvedValueOnce({
        data: { session: { access_token: 'token', user: { id: 'u1' } } },
        error: null,
      });
      const result = await getCurrentSession();
      expect(result).toBeNull();
      expect(mockGetSession).not.toHaveBeenCalled();
    });

    it('returns null on error', async () => {
      mockGetSession.mockResolvedValueOnce({ data: { session: null }, error: new Error('expired') });
      const result = await getCurrentSession();
      expect(result).toBeNull();
      expect(mockGetSession).not.toHaveBeenCalled();
    });
  });

  describe('signUp', () => {
    it('is disabled and does not call supabase signUp', async () => {
      await expect(signUp({ email: 'test@test.com', password: 'Password123!' })).rejects.toThrow(
        AUTH_OPERATION_DISABLED,
      );
      expectNoProviderAuth();
    });

    it('stays disabled when options are passed', async () => {
      await expect(
        signUp({
          email: 'test@test.com',
          password: 'Pass123!',
          options: { data: { role: 'teacher' } },
        }),
      ).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expect(mockSignUp).not.toHaveBeenCalled();
    });

    it('does not surface a provider sign-up error', async () => {
      mockSignUp.mockResolvedValueOnce({ data: null, error: new Error('Email taken') });
      await expect(signUp({ email: 'test@test.com', password: 'Pass123!' })).rejects.toThrow(
        AUTH_OPERATION_DISABLED,
      );
      expect(mockSignUp).not.toHaveBeenCalled();
    });
  });

  describe('signUpWithPhone', () => {
    it('is disabled and does not call supabase signUp', async () => {
      await expect(
        signUpWithPhone({
          email: 'test@test.com',
          password: 'Pass123!',
          fullName: 'John Doe',
          phone: '+254712345678',
        }),
      ).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expect(mockSignUp).not.toHaveBeenCalled();
    });

    it('stays disabled when phoneVerified is set', async () => {
      await expect(
        signUpWithPhone({
          email: 'test@test.com',
          password: 'Pass123!',
          fullName: 'Jane Doe',
          phone: '+254712345678',
          phoneVerified: true,
        }),
      ).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expect(mockSignUp).not.toHaveBeenCalled();
    });

    it('does not surface a provider error', async () => {
      mockSignUp.mockResolvedValueOnce({ data: null, error: new Error('Invalid') });
      await expect(
        signUpWithPhone({ email: 'a@b.com', password: 'p', fullName: 'X', phone: '123' }),
      ).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expect(mockSignUp).not.toHaveBeenCalled();
    });
  });

  describe('updatePassword', () => {
    it('is disabled and does not call supabase updateUser', async () => {
      await expect(updatePassword('NewPass123!')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expect(mockUpdateUser).not.toHaveBeenCalled();
    });

    it('does not surface a provider password error', async () => {
      mockUpdateUser.mockResolvedValueOnce({ data: null, error: new Error('Too weak') });
      await expect(updatePassword('weak')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expect(mockUpdateUser).not.toHaveBeenCalled();
    });
  });

  describe('changePassword', () => {
    it('is disabled and does not reauthenticate through supabase', async () => {
      await expect(changePassword('CurrentPass123!', 'NewPass123!')).rejects.toThrow(
        AUTH_OPERATION_DISABLED,
      );
      expect(mockSignInWithPassword).not.toHaveBeenCalled();
      expect(mockUpdateUser).not.toHaveBeenCalled();
      expect(mockBackendPost).not.toHaveBeenCalled();
    });

    it('does not update when the current password would have been rejected', async () => {
      mockSignInWithPassword.mockResolvedValueOnce({
        data: { user: null },
        error: new Error('Invalid login credentials'),
      });
      await expect(changePassword('wrong', 'NewPass123!')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expect(mockUpdateUser).not.toHaveBeenCalled();
      expect(mockSignInWithPassword).not.toHaveBeenCalled();
    });

    it('does not update when a provider would return another identity', async () => {
      mockSignInWithPassword.mockResolvedValueOnce({
        data: { user: { id: 'u2', email: 'test@test.com' } },
        error: null,
      });
      await expect(changePassword('CurrentPass123!', 'NewPass123!')).rejects.toThrow(
        AUTH_OPERATION_DISABLED,
      );
      expect(mockUpdateUser).not.toHaveBeenCalled();
      expect(mockSignInWithPassword).not.toHaveBeenCalled();
    });

    it('does not continue into a provider write after an inventory outage', async () => {
      mockBackendPost.mockRejectedValueOnce(new Error('offline'));
      await expect(changePassword('CurrentPass123!', 'NewPass123!')).rejects.toThrow(
        AUTH_OPERATION_DISABLED,
      );
      expect(mockUpdateUser).not.toHaveBeenCalled();
    });
  });

  describe('signInWithOAuth', () => {
    it('is disabled and does not call supabase signInWithOAuth', async () => {
      await expect(signInWithOAuth('google')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expect(mockSignInWithOAuth).not.toHaveBeenCalled();
    });

    it('ignores a custom redirectTo', async () => {
      await expect(signInWithOAuth('azure', { redirectTo: 'http://custom.com/callback' })).rejects.toThrow(
        AUTH_OPERATION_DISABLED,
      );
      expect(mockSignInWithOAuth).not.toHaveBeenCalled();
    });

    it('does not surface a provider OAuth error', async () => {
      mockSignInWithOAuth.mockResolvedValueOnce({ data: null, error: new Error('OAuth failed') });
      await expect(signInWithOAuth('google')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expect(mockSignInWithOAuth).not.toHaveBeenCalled();
    });
  });

  describe('refreshSession', () => {
    it('rotates the BFF session and returns no token', async () => {
      web.webSessionRefresh.mockResolvedValueOnce(principal);
      const result = await refreshSession();
      expect(web.webSessionRefresh).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ session: null });
      expect(JSON.stringify(result)).not.toContain('access_token');
      expect(mockRefreshSession).not.toHaveBeenCalled();
    });

    it('rethrows a refresh failure', async () => {
      const unavailable = new WebSessionError('unavailable', 503);
      web.webSessionRefresh.mockRejectedValueOnce(unavailable);
      await expect(refreshSession()).rejects.toBe(unavailable);
      expect(mockRefreshSession).not.toHaveBeenCalled();
    });
  });
});
