/**
 * Tests for authService.ts (FR-011, ADR-005).
 *
 * Every credential operation is mediated by the NestJS BFF web-session client.
 * The browser never calls the provider Auth SDK: enabled operations delegate to
 * the web-session module, and disabled operations throw one generic error.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { WebSessionPrincipal } from '@/lib/api/auth/web-session';

// ---------- mocks ----------

const webSession = vi.hoisted(() => ({
  currentWebSessionPrincipal: vi.fn<() => WebSessionPrincipal | null>(),
  requestRecovery: vi.fn<(email: string) => Promise<void>>(),
  webSessionLogin: vi.fn<(email: string, password: string) => Promise<WebSessionPrincipal>>(),
  webSessionStatus: vi.fn<() => Promise<WebSessionPrincipal | null>>(),
}));

vi.mock('@/lib/api/auth/web-session', async () => {
  const helpers = await vi.importActual<typeof import('@/lib/api/auth/web-session-helpers')>(
    '@/lib/api/auth/web-session-helpers',
  );
  return { ...webSession, WebSessionError: helpers.WebSessionError };
});

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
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
import { WebSessionError } from '@/lib/api/auth/web-session-helpers';
import {
  AUTH_OPERATION_DISABLED,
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

const principal: WebSessionPrincipal = {
  userId: 'u1',
  tenantId: 't1',
  role: 'teacher',
  mustChangePassword: false,
  assurance: 'aal1',
  mfaRequired: false,
  subjectReference: 'R'.repeat(43),
};

function expectNoProviderAuthCalls() {
  for (const fn of Object.values(supabase.auth)) {
    if (vi.isMockFunction(fn)) expect(fn).not.toHaveBeenCalled();
  }
}

describe('authService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    webSession.currentWebSessionPrincipal.mockReturnValue(null);
    webSession.webSessionStatus.mockResolvedValue(null);
  });

  // signOut removed from this module by audit F-063 (dead-code duplicate that
  // bypassed the centralized logout flush); canonical path is signOutUser in
  // contexts/auth-helpers.ts. No test here — the export no longer exists.

  // ========== disabled operations ==========
  describe('disabled operations', () => {
    const cases: Array<[string, () => Promise<never>]> = [
      ['signInWithOAuth', () => signInWithOAuth('google', 'http://localhost:8080/cb')],
      ['updatePassword', () => updatePassword('newPass123')],
      ['signUp', () => signUp({ email: 'new@test.com', password: 'Pass123!', fullName: 'Test User' })],
      ['exchangeCodeForSession', () => exchangeCodeForSession('code123')],
      ['verifyOtp', () => verifyOtp('123456', 'signup', 'user@test.com')],
      ['resendVerificationEmail', () => resendVerificationEmail('user@test.com')],
      ['updateUser', () => updateUser({ email: 'new@test.com', data: { full_name: 'New Name' } })],
    ];

    it.each(cases)('%s throws the generic disabled error without calling the provider', async (_name, call) => {
      await expect(call()).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expectNoProviderAuthCalls();
    });
  });

  // ========== resetPasswordForEmail ==========
  describe('resetPasswordForEmail', () => {
    it('requests identity-opaque recovery through the BFF', async () => {
      webSession.requestRecovery.mockResolvedValueOnce(undefined);
      await resetPasswordForEmail('user@test.com', 'http://evil.example/redirect');
      expect(webSession.requestRecovery).toHaveBeenCalledWith('user@test.com');
      expectNoProviderAuthCalls();
    });

    it('throws on error', async () => {
      webSession.requestRecovery.mockRejectedValueOnce(new Error('Rate limited'));
      await expect(resetPasswordForEmail('user@test.com')).rejects.toThrow('Rate limited');
    });
  });

  // ========== getUser ==========
  describe('getUser', () => {
    it('returns the user from the in-memory BFF principal', async () => {
      webSession.currentWebSessionPrincipal.mockReturnValueOnce(principal);
      const user = await getUser();
      expect(user?.id).toBe('u1');
      expect(webSession.webSessionStatus).not.toHaveBeenCalled();
    });

    it('falls back to the BFF session status', async () => {
      webSession.webSessionStatus.mockResolvedValueOnce(principal);
      const user = await getUser();
      expect(user?.id).toBe('u1');
    });

    it('returns null when there is no live session', async () => {
      await expect(getUser()).resolves.toBeNull();
      expectNoProviderAuthCalls();
    });
  });

  // ========== getSession ==========
  describe('getSession', () => {
    it('never exposes a provider session to the browser', async () => {
      await expect(getSession()).resolves.toBeNull();
      expectNoProviderAuthCalls();
    });
  });

  // ========== signInWithPassword ==========
  describe('signInWithPassword', () => {
    it('signs in through the BFF and returns no session', async () => {
      webSession.webSessionLogin.mockResolvedValueOnce(principal);
      const result = await signInWithPassword('user@test.com', 'pass');
      expect(webSession.webSessionLogin).toHaveBeenCalledWith('user@test.com', 'pass');
      expect(result.user.id).toBe('u1');
      expect(result.session).toBeNull();
      expectNoProviderAuthCalls();
    });

    it('maps a denied sign-in to the stable credential failure', async () => {
      webSession.webSessionLogin.mockRejectedValueOnce(new WebSessionError('denied', 401));
      await expect(signInWithPassword('user@test.com', 'wrong')).rejects.toThrow(
        'Invalid email or password',
      );
    });

    it('maps a thrown diagnostic to the same stable failure', async () => {
      webSession.webSessionLogin.mockRejectedValueOnce(
        new Error('account disabled: internal diagnostic'),
      );
      await expect(signInWithPassword('user@test.com', 'wrong')).rejects.toThrow(
        'Invalid email or password',
      );
    });

    it('surfaces an unavailable BFF as-is', async () => {
      const unavailable = new WebSessionError('unavailable', 503);
      webSession.webSessionLogin.mockRejectedValueOnce(unavailable);
      await expect(signInWithPassword('user@test.com', 'pass')).rejects.toBe(unavailable);
    });
  });
});
