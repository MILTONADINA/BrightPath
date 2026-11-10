/**
 * Tests for services/authService.ts
 *
 * Mocks supabase auth client and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock production logger
vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    log: vi.fn(),
  },
  registerErrorTracker: vi.fn(),
}));

// Mock supabase client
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

const mockBackendPost = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { post: (...args: unknown[]) => mockBackendPost(...args) },
}));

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

describe('authService (services)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, 'location', {
      value: { origin: 'http://localhost:8080' },
      writable: true,
    });
  });

  // ============ getCurrentUser ============

  describe('getCurrentUser', () => {
    it('returns user when authenticated', async () => {
      const user = { id: 'u1', email: 'test@test.com' };
      mockGetUser.mockResolvedValueOnce({ data: { user }, error: null });
      const result = await getCurrentUser();
      expect(result).toEqual(user);
    });

    it('returns null on error', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: new Error('Not auth') });
      const result = await getCurrentUser();
      expect(result).toBeNull();
    });
  });

  // ============ requireCurrentUser ============

  describe('requireCurrentUser', () => {
    it('returns user when authenticated', async () => {
      const user = { id: 'u1' };
      mockGetUser.mockResolvedValueOnce({ data: { user }, error: null });
      const result = await requireCurrentUser();
      expect(result).toEqual(user);
    });

    it('throws when not authenticated', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: null });
      await expect(requireCurrentUser()).rejects.toThrow('User not authenticated');
    });
  });

  // ============ getCurrentSession ============

  describe('getCurrentSession', () => {
    it('returns session when active', async () => {
      const session = { access_token: 'token', user: { id: 'u1' } };
      mockGetSession.mockResolvedValueOnce({ data: { session }, error: null });
      const result = await getCurrentSession();
      expect(result).toEqual(session);
    });

    it('returns null on error', async () => {
      mockGetSession.mockResolvedValueOnce({ data: { session: null }, error: new Error('expired') });
      const result = await getCurrentSession();
      expect(result).toBeNull();
    });
  });

  // signOut removed from this module by audit F-063 (dead-code duplicate that
  // bypassed the centralized logout flush); canonical path is signOutUser in
  // contexts/auth-helpers.ts. No test here — the export no longer exists.

  // ============ signUp ============

  describe('signUp', () => {
    // BP-TENANT-PROVISION-001: the legacy provider sign-up is kept only when the BFF is disabled.
    beforeEach(() => { vi.stubEnv('VITE_BFF_WEB_SESSION', 'false'); });
    afterEach(() => { vi.unstubAllEnvs(); });
    it('calls supabase signUp with email and password', async () => {
      const authData = { user: { id: 'u1' }, session: null };
      mockSignUp.mockResolvedValueOnce({ data: authData, error: null });
      const result = await signUp({ email: 'test@test.com', password: 'Password123!' });
      expect(mockSignUp).toHaveBeenCalledWith({
        email: 'test@test.com',
        password: 'Password123!',
        options: undefined,
      });
      expect(result).toEqual(authData);
    });

    it('passes options through', async () => {
      mockSignUp.mockResolvedValueOnce({ data: { user: null }, error: null });
      await signUp({
        email: 'test@test.com',
        password: 'Pass123!',
        options: { data: { role: 'teacher' } },
      });
      expect(mockSignUp).toHaveBeenCalledWith({
        email: 'test@test.com',
        password: 'Pass123!',
        options: { data: { role: 'teacher' } },
      });
    });

    it('throws on error', async () => {
      mockSignUp.mockResolvedValueOnce({ data: null, error: new Error('Email taken') });
      await expect(signUp({ email: 'test@test.com', password: 'Pass123!' })).rejects.toThrow('Email taken');
    });
  });

  // ============ signUpWithPhone ============

  describe('signUpWithPhone', () => {
    // BP-TENANT-PROVISION-001: the legacy provider sign-up is kept only when the BFF is disabled.
    beforeEach(() => { vi.stubEnv('VITE_BFF_WEB_SESSION', 'false'); });
    afterEach(() => { vi.unstubAllEnvs(); });
    it('calls supabase signUp with phone metadata', async () => {
      const authData = { user: { id: 'u1' }, session: null };
      mockSignUp.mockResolvedValueOnce({ data: authData, error: null });
      const result = await signUpWithPhone({
        email: 'test@test.com',
        password: 'Pass123!',
        fullName: 'John Doe',
        phone: '+254712345678',
      });
      expect(mockSignUp).toHaveBeenCalledWith({
        email: 'test@test.com',
        password: 'Pass123!',
        options: {
          data: {
            full_name: 'John Doe',
            phone: '+254712345678',
            phone_verified: false,
          },
        },
      });
      expect(result).toEqual(authData);
    });

    it('passes phoneVerified flag', async () => {
      mockSignUp.mockResolvedValueOnce({ data: { user: null }, error: null });
      await signUpWithPhone({
        email: 'test@test.com',
        password: 'Pass123!',
        fullName: 'Jane Doe',
        phone: '+254712345678',
        phoneVerified: true,
      });
      expect(mockSignUp).toHaveBeenCalledWith(
        expect.objectContaining({
          options: {
            data: expect.objectContaining({ phone_verified: true }),
          },
        })
      );
    });

    it('throws on error', async () => {
      mockSignUp.mockResolvedValueOnce({ data: null, error: new Error('Invalid') });
      await expect(signUpWithPhone({
        email: 'a@b.com', password: 'p', fullName: 'X', phone: '123',
      })).rejects.toThrow('Invalid');
    });
  });

  // ============ updatePassword ============

  describe('updatePassword', () => {
    it('calls supabase updateUser with new password', async () => {
      const authData = { user: { id: 'u1' } };
      mockUpdateUser.mockResolvedValueOnce({ data: authData, error: null });
      const result = await updatePassword('NewPass123!');
      expect(mockUpdateUser).toHaveBeenCalledWith({ password: 'NewPass123!' });
      expect(result).toEqual(authData);
    });

    it('throws on error', async () => {
      mockUpdateUser.mockResolvedValueOnce({ data: null, error: new Error('Too weak') });
      await expect(updatePassword('weak')).rejects.toThrow('Too weak');
    });
  });

  describe('changePassword', () => {
    it('reauthenticates the same user before updating the password', async () => {
      const user = { id: 'u1', email: 'test@test.com' };
      mockGetUser.mockResolvedValueOnce({ data: { user }, error: null });
      mockSignInWithPassword.mockResolvedValueOnce({ data: { user }, error: null });
      mockBackendPost.mockResolvedValueOnce({});
      mockUpdateUser.mockResolvedValueOnce({ data: { user }, error: null });

      await changePassword('CurrentPass123!', 'NewPass123!');

      expect(mockSignInWithPassword).toHaveBeenCalledWith({
        email: 'test@test.com',
        password: 'CurrentPass123!',
      });
      expect(mockUpdateUser).toHaveBeenCalledWith({ password: 'NewPass123!' });
      expect(mockSignInWithPassword.mock.invocationCallOrder[0]).toBeLessThan(
        mockUpdateUser.mock.invocationCallOrder[0],
      );
    });

    it('does not update when the current password is rejected', async () => {
      const user = { id: 'u1', email: 'test@test.com' };
      mockGetUser.mockResolvedValueOnce({ data: { user }, error: null });
      mockSignInWithPassword.mockResolvedValueOnce({
        data: { user: null },
        error: new Error('Invalid login credentials'),
      });

      await expect(changePassword('wrong', 'NewPass123!')).rejects.toThrow(
        'Invalid login credentials',
      );
      expect(mockUpdateUser).not.toHaveBeenCalled();
      expect(mockBackendPost).not.toHaveBeenCalled();
    });

    it('does not update when reauthentication returns another identity', async () => {
      const user = { id: 'u1', email: 'test@test.com' };
      mockGetUser.mockResolvedValueOnce({ data: { user }, error: null });
      mockSignInWithPassword.mockResolvedValueOnce({
        data: { user: { id: 'u2', email: 'test@test.com' } },
        error: null,
      });

      await expect(changePassword('CurrentPass123!', 'NewPass123!')).rejects.toThrow(
        'Reauthentication identity mismatch',
      );
      expect(mockUpdateUser).not.toHaveBeenCalled();
    });

    it('continues after a session-inventory write outage', async () => {
      const user = { id: 'u1', email: 'test@test.com' };
      mockGetUser.mockResolvedValueOnce({ data: { user }, error: null });
      mockSignInWithPassword.mockResolvedValueOnce({ data: { user }, error: null });
      mockBackendPost.mockRejectedValueOnce(new Error('offline'));
      mockUpdateUser.mockResolvedValueOnce({ data: { user }, error: null });

      await expect(
        changePassword('CurrentPass123!', 'NewPass123!'),
      ).resolves.toEqual({ user });
      expect(mockUpdateUser).toHaveBeenCalledTimes(1);
    });
  });

  // ============ signInWithOAuth ============

  describe('signInWithOAuth', () => {
    it('calls supabase signInWithOAuth for google', async () => {
      const authData = { url: 'https://auth.google.com/...' };
      mockSignInWithOAuth.mockResolvedValueOnce({ data: authData, error: null });
      const result = await signInWithOAuth('google');
      expect(mockSignInWithOAuth).toHaveBeenCalledWith({
        provider: 'google',
        options: {
          redirectTo: 'http://localhost:8080/auth/callback',
          skipBrowserRedirect: false,
        },
      });
      expect(result).toEqual(authData);
    });

    it('uses custom redirectTo', async () => {
      mockSignInWithOAuth.mockResolvedValueOnce({ data: {}, error: null });
      await signInWithOAuth('azure', { redirectTo: 'http://custom.com/callback' });
      expect(mockSignInWithOAuth).toHaveBeenCalledWith({
        provider: 'azure',
        options: {
          redirectTo: 'http://custom.com/callback',
          skipBrowserRedirect: false,
        },
      });
    });

    it('throws on error', async () => {
      mockSignInWithOAuth.mockResolvedValueOnce({ data: null, error: new Error('OAuth failed') });
      await expect(signInWithOAuth('google')).rejects.toThrow('OAuth failed');
    });
  });

  // ============ refreshSession ============

  describe('refreshSession', () => {
    it('refreshes the session', async () => {
      const sessionData = { session: { access_token: 'new_token' }, user: { id: 'u1' } };
      mockRefreshSession.mockResolvedValueOnce({ data: sessionData, error: null });
      const result = await refreshSession();
      expect(result).toEqual(sessionData);
    });

    it('throws on error', async () => {
      mockRefreshSession.mockResolvedValueOnce({ data: null, error: new Error('Expired') });
      await expect(refreshSession()).rejects.toThrow('Expired');
    });
  });
});
