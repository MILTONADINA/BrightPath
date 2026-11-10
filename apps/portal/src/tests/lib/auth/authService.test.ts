/**
 * Tests for authService.ts
 *
 * Mocks supabase auth client and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ---------- mocks ----------

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      signOut: vi.fn(),
      signInWithOAuth: vi.fn(),
      resetPasswordForEmail: vi.fn(),
      updateUser: vi.fn(),
      signUp: vi.fn(),
      getUser: vi.fn(),
      getSession: vi.fn(),
      signInWithPassword: vi.fn(),
      exchangeCodeForSession: vi.fn(),
      verifyOtp: vi.fn(),
      resend: vi.fn(),
    },
  },
}));

import { supabase } from '@/lib/auth/supabase-client';
import {
  signInWithOAuth,
  resetPasswordForEmail,
  updatePassword,
  signUp,
  getUser,
  getSession,
  signInWithPassword,
  exchangeCodeForSession,
  verifyOtp,
  resendVerificationEmail,
  updateUser,
} from '@/lib/auth/authService';

const auth = supabase.auth as Record<string, ReturnType<typeof vi.fn>>;

describe('authService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, 'location', {
      value: { origin: 'http://localhost:8080' },
      writable: true,
    });
  });

  // signOut removed from this module by audit F-063 (dead-code duplicate that
  // bypassed the centralized logout flush); canonical path is signOutUser in
  // contexts/auth-helpers.ts. No test here — the export no longer exists.

  // ========== signInWithOAuth ==========
  describe('signInWithOAuth', () => {
    it('calls supabase with provider and default redirect', async () => {
      auth.signInWithOAuth.mockResolvedValueOnce({ data: { url: 'https://oauth.url' }, error: null });
      const result = await signInWithOAuth('google');
      expect(auth.signInWithOAuth).toHaveBeenCalledWith({
        provider: 'google',
        options: { redirectTo: 'http://localhost:8080/auth/callback' },
      });
      expect(result).toEqual({ url: 'https://oauth.url' });
    });

    it('uses custom redirectTo', async () => {
      auth.signInWithOAuth.mockResolvedValueOnce({ data: {}, error: null });
      await signInWithOAuth('azure', 'https://custom.redirect/path');
      expect(auth.signInWithOAuth).toHaveBeenCalledWith({
        provider: 'azure',
        options: { redirectTo: 'https://custom.redirect/path' },
      });
    });

    it('throws on error', async () => {
      auth.signInWithOAuth.mockResolvedValueOnce({ data: null, error: new Error('OAuth error') });
      await expect(signInWithOAuth('google')).rejects.toThrow('OAuth error');
    });
  });

  // ========== resetPasswordForEmail ==========
  describe('resetPasswordForEmail', () => {
    it('calls supabase with email and default redirect', async () => {
      auth.resetPasswordForEmail.mockResolvedValueOnce({ data: {}, error: null });
      await resetPasswordForEmail('user@test.com');
      expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('user@test.com', {
        redirectTo: 'http://localhost:8080/reset-password',
      });
    });

    it('throws on error', async () => {
      auth.resetPasswordForEmail.mockResolvedValueOnce({ data: null, error: new Error('Rate limited') });
      await expect(resetPasswordForEmail('user@test.com')).rejects.toThrow('Rate limited');
    });
  });

  // ========== updatePassword ==========
  describe('updatePassword', () => {
    it('calls supabase updateUser with password', async () => {
      auth.updateUser.mockResolvedValueOnce({ data: { user: { id: 'u1' } }, error: null });
      const result = await updatePassword('newPass123');
      expect(auth.updateUser).toHaveBeenCalledWith({ password: 'newPass123' });
      expect(result.user.id).toBe('u1');
    });

    it('throws on error', async () => {
      auth.updateUser.mockResolvedValueOnce({ data: null, error: new Error('Weak password') });
      await expect(updatePassword('123')).rejects.toThrow('Weak password');
    });
  });

  // ========== signUp ==========
  describe('signUp', () => {
    // BP-TENANT-PROVISION-001: the legacy provider sign-up is kept only when the BFF is disabled.
    beforeEach(() => { vi.stubEnv('VITE_BFF_WEB_SESSION', 'false'); });
    afterEach(() => { vi.unstubAllEnvs(); });
    it('signs up with email, password, and metadata', async () => {
      auth.signUp.mockResolvedValueOnce({
        data: { user: { id: 'u1' }, session: {} },
        error: null,
      });
      const result = await signUp({
        email: 'new@test.com',
        password: 'Pass123!',
        fullName: 'Test User',
        metadata: { role: 'admin' },
      });
      expect(auth.signUp).toHaveBeenCalledWith({
        email: 'new@test.com',
        password: 'Pass123!',
        options: {
          data: { full_name: 'Test User', role: 'admin' },
        },
      });
      expect(result.user.id).toBe('u1');
    });

    it('throws on error', async () => {
      auth.signUp.mockResolvedValueOnce({
        data: null,
        error: new Error('Email already registered'),
      });
      await expect(signUp({ email: 'dup@test.com', password: 'Pass123!' })).rejects.toThrow(
        'Email already registered'
      );
    });
  });

  // ========== getUser ==========
  describe('getUser', () => {
    it('returns user', async () => {
      auth.getUser.mockResolvedValueOnce({
        data: { user: { id: 'u1', email: 'test@test.com' } },
        error: null,
      });
      const user = await getUser();
      expect(user.id).toBe('u1');
    });

    it('throws on error', async () => {
      auth.getUser.mockResolvedValueOnce({
        data: { user: null },
        error: new Error('Not authenticated'),
      });
      await expect(getUser()).rejects.toThrow('Not authenticated');
    });
  });

  // ========== getSession ==========
  describe('getSession', () => {
    it('returns session', async () => {
      auth.getSession.mockResolvedValueOnce({
        data: { session: { access_token: 'tok' } },
        error: null,
      });
      const session = await getSession();
      expect(session.access_token).toBe('tok');
    });

    it('throws on error', async () => {
      auth.getSession.mockResolvedValueOnce({
        data: { session: null },
        error: new Error('Session expired'),
      });
      await expect(getSession()).rejects.toThrow('Session expired');
    });
  });

  // ========== signInWithPassword ==========
  describe('signInWithPassword', () => {
    it('signs in with email and password', async () => {
      auth.signInWithPassword.mockResolvedValueOnce({
        data: { user: { id: 'u1' }, session: { access_token: 'tok' } },
        error: null,
      });
      const result = await signInWithPassword('user@test.com', 'pass');
      expect(result.user.id).toBe('u1');
    });

    it('maps resolved provider detail to the stable credential failure', async () => {
      auth.signInWithPassword.mockResolvedValueOnce({
        data: null,
        error: new Error('User not found'),
      });
      await expect(signInWithPassword('user@test.com', 'wrong')).rejects.toThrow(
        'Invalid email or password'
      );
    });

    it('maps a thrown provider diagnostic to the same stable failure', async () => {
      auth.signInWithPassword.mockRejectedValueOnce(
        new Error('account disabled: internal diagnostic'),
      );
      await expect(signInWithPassword('user@test.com', 'wrong')).rejects.toThrow(
        'Invalid email or password',
      );
    });
  });

  // ========== exchangeCodeForSession ==========
  describe('exchangeCodeForSession', () => {
    it('exchanges code successfully', async () => {
      auth.exchangeCodeForSession.mockResolvedValueOnce({
        data: { session: { access_token: 'tok' } },
        error: null,
      });
      const result = await exchangeCodeForSession('code123');
      expect(result.session.access_token).toBe('tok');
    });

    it('throws on error', async () => {
      auth.exchangeCodeForSession.mockResolvedValueOnce({
        data: null,
        error: new Error('Invalid code'),
      });
      await expect(exchangeCodeForSession('bad')).rejects.toThrow('Invalid code');
    });
  });

  // ========== verifyOtp ==========
  describe('verifyOtp', () => {
    it('verifies OTP successfully', async () => {
      auth.verifyOtp.mockResolvedValueOnce({
        data: { user: { id: 'u1' } },
        error: null,
      });
      const result = await verifyOtp('123456', 'signup', 'user@test.com');
      expect(auth.verifyOtp).toHaveBeenCalledWith({
        token: '123456',
        type: 'signup',
        email: 'user@test.com',
      });
      expect(result.user.id).toBe('u1');
    });

    it('throws on invalid OTP', async () => {
      auth.verifyOtp.mockResolvedValueOnce({
        data: null,
        error: new Error('Invalid OTP'),
      });
      await expect(verifyOtp('000000', 'signup', 'user@test.com')).rejects.toThrow('Invalid OTP');
    });
  });

  // ========== resendVerificationEmail ==========
  describe('resendVerificationEmail', () => {
    it('resends email successfully', async () => {
      auth.resend.mockResolvedValueOnce({ data: {}, error: null });
      await resendVerificationEmail('user@test.com');
      expect(auth.resend).toHaveBeenCalledWith({
        type: 'signup',
        email: 'user@test.com',
      });
    });

    it('throws on error', async () => {
      auth.resend.mockResolvedValueOnce({
        data: null,
        error: new Error('Rate limited'),
      });
      await expect(resendVerificationEmail('user@test.com')).rejects.toThrow('Rate limited');
    });
  });

  // ========== updateUser ==========
  describe('updateUser', () => {
    it('updates user attributes', async () => {
      auth.updateUser.mockResolvedValueOnce({
        data: { user: { id: 'u1' } },
        error: null,
      });
      const result = await updateUser({ email: 'new@test.com', data: { full_name: 'New Name' } });
      expect(auth.updateUser).toHaveBeenCalledWith({
        email: 'new@test.com',
        data: { full_name: 'New Name' },
      });
      expect(result.user.id).toBe('u1');
    });

    it('throws on error', async () => {
      auth.updateUser.mockResolvedValueOnce({
        data: null,
        error: new Error('Update failed'),
      });
      await expect(updateUser({ password: 'new' })).rejects.toThrow('Update failed');
    });
  });
});
