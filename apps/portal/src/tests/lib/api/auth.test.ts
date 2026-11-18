/**
 * Tests for lib/api/auth.ts
 *
 * Mocks supabase client and backendApi, tests each exported function.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

// ---------- mocks ----------

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

const web = vi.hoisted(() => ({
  webSessionLogin: vi.fn(),
  webSessionStatus: vi.fn(),
  currentWebSessionPrincipal: vi.fn(() => null as null),
}));

vi.mock('@/lib/api/auth/web-session', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/auth/web-session')>(
    '@/lib/api/auth/web-session',
  );
  return { ...actual, ...web };
});

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      getUser: vi.fn(),
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      signInWithOAuth: vi.fn(),
    },
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { supabase } from '@/lib/auth/supabase-client';
import { AUTH_OPERATION_DISABLED } from '@/lib/auth/authService';
import { GENERIC_LOGIN_FAILURE } from '@/lib/auth/primary-auth-errors';
import { WebSessionError } from '@/lib/api/auth/web-session';

const principal = {
  userId: 'u1',
  tenantId: 't1',
  role: 'teacher',
  mustChangePassword: false,
  assurance: 'aal1' as const,
  mfaRequired: false,
};
import {
  getCurrentUser,
  fetchUserProfile,
  signInWithOAuth,
  getProfileForOAuthCallback,
  getUserRolesForOAuthCallback,
  signUpWithEmail,
  getOrCreateSession,
  signInWithPassword,
  initializeStandaloneTenant,
  initializeGroupTenant,
  verifyProfileSetup,
  verifyFinalProfileSetup,
  trySignInSilent,
  trySignInForExistingUser,
} from '@/lib/api/auth';

describe('auth API', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('getCurrentUser', () => {
    it('returns the BFF principal as a user', async () => {
      web.webSessionStatus.mockResolvedValue(principal);
      const user = await getCurrentUser();
      expect(user!.id).toBe('u1');
      expect(JSON.stringify(user)).not.toContain('access_token');
      expect(JSON.stringify(user)).not.toContain('provider-');
      expect(supabase.auth.getUser).not.toHaveBeenCalled();
    });

    it('rethrows an outage and does not call the provider', async () => {
      web.webSessionStatus.mockRejectedValue(new Error('Not authenticated'));
      await expect(getCurrentUser()).rejects.toThrow('Not authenticated');
      expect(supabase.auth.getUser).not.toHaveBeenCalled();
    });
  });

  describe('fetchUserProfile', () => {
    it('returns profile data', async () => {
      mockGet.mockResolvedValue({ data: { id: 'u1', full_name: 'Alice' } });
      const profile = await fetchUserProfile('u1');
      expect(profile).toEqual({ id: 'u1', full_name: 'Alice' });
    });

    it('INV-TRUTH-001: propagates an error instead of reporting no profile', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      await expect(fetchUserProfile('u1')).rejects.toThrow('fail');
    });
  });

  describe('signInWithOAuth', () => {
    it('is disabled and never calls supabase.auth', async () => {
      await expect(signInWithOAuth('google')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expect(supabase.auth.signInWithOAuth).not.toHaveBeenCalled();
    });

    it('does not surface a provider OAuth error', async () => {
      vi.mocked(supabase.auth.signInWithOAuth).mockResolvedValue({ error: new Error('fail') } as never);
      await expect(signInWithOAuth('google')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expect(supabase.auth.signInWithOAuth).not.toHaveBeenCalled();
    });
  });

  describe('getProfileForOAuthCallback', () => {
    it('is disabled and does not read a profile', async () => {
      mockGet.mockResolvedValue({ data: { id: 'u1' } });
      await expect(getProfileForOAuthCallback('u1')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expect(mockGet).not.toHaveBeenCalled();
      expect(supabase.auth.getUser).not.toHaveBeenCalled();
    });
  });

  describe('getUserRolesForOAuthCallback', () => {
    it('is disabled and does not fetch roles', async () => {
      mockGet.mockResolvedValue({ data: { roles: ['admin'] } });
      await expect(getUserRolesForOAuthCallback('u1', 't1')).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expect(mockGet).not.toHaveBeenCalled();
    });
  });

  describe('signUpWithEmail', () => {
    // Self-service sign-up is off (OWNER-IDENTITY-001): no success path and
    // no provider call, whatever setup type is requested.
    it('throws the generic disabled error for a standalone sign-up', async () => {
      await expect(
        signUpWithEmail('a@b.com', 'pass', 'John Doe', 'John', 'Doe', 'standalone', 'School', 'secondary', 'KE'),
      ).rejects.toThrow(AUTH_OPERATION_DISABLED);
      expect(supabase.auth.signUp).not.toHaveBeenCalled();
    });

    it('throws the generic disabled error when no setup type is given', async () => {
      await expect(signUpWithEmail('a@b.com', 'pass', 'John Doe', 'John', 'Doe', null)).rejects.toThrow(
        AUTH_OPERATION_DISABLED,
      );
      expect(supabase.auth.signUp).not.toHaveBeenCalled();
    });

    it('throws for invalid input as well', async () => {
      await expect(signUpWithEmail('bad', 'pass', 'J', 'J', '', null)).rejects.toThrow();
      expect(supabase.auth.signUp).not.toHaveBeenCalled();
    });
  });

  describe('getOrCreateSession', () => {
    it('returns no provider session after a successful BFF login', async () => {
      web.webSessionLogin.mockResolvedValue(principal);
      const result = await getOrCreateSession('a@b.com', 'pass');
      expect(web.webSessionLogin).toHaveBeenCalledWith('a@b.com', 'pass');
      expect(result).toEqual({ session: null, needsEmailConfirmation: false });
      expect(JSON.stringify(result)).not.toContain('access_token');
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    });

    it('has no email-not-confirmed branch', async () => {
      web.webSessionLogin.mockRejectedValue(new WebSessionError('denied', 401));
      await expect(getOrCreateSession('a@b.com', 'pass')).rejects.toThrow(GENERIC_LOGIN_FAILURE);
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    });

    it('rethrows an outage', async () => {
      const unavailable = new WebSessionError('unavailable', 503);
      web.webSessionLogin.mockRejectedValue(unavailable);
      await expect(getOrCreateSession('a@b.com', 'pass')).rejects.toBe(unavailable);
    });
  });

  describe('signInWithPassword', () => {
    it('returns the BFF user id', async () => {
      web.webSessionLogin.mockResolvedValue(principal);
      const result = await signInWithPassword('a@b.com', 'pass');
      expect(web.webSessionLogin).toHaveBeenCalledWith('a@b.com', 'pass');
      expect(result.user!.id).toBe('u1');
      expect(JSON.stringify(result)).not.toContain('access_token');
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    });

    it('maps non-outage failures to one stable failure and rethrows unavailable', async () => {
      web.webSessionLogin
        .mockRejectedValueOnce(new WebSessionError('denied', 401))
        .mockRejectedValueOnce(new Error('account disabled internally'));

      await expect(signInWithPassword('a@b.com', 'pass')).rejects.toThrow(GENERIC_LOGIN_FAILURE);
      await expect(signInWithPassword('a@b.com', 'pass')).rejects.toThrow(GENERIC_LOGIN_FAILURE);
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    });
  });

  describe('initializeStandaloneTenant', () => {
    // DEPRECATED: the live flow uses setupService.initializeTenant
    // (POST /organization/initialize). The /onboarding/init-standalone route
    // never existed on the backend, so this legacy wrapper throws loudly
    // instead of issuing a silent 404. It must never reach the API client.
    it('throws (deprecated) and never calls the backend', async () => {
      mockPost.mockResolvedValue({ data: {} });
      await expect(
        initializeStandaloneTenant('School', 'KE', 'KES', 'secondary', 'John', 'a@b.com'),
      ).rejects.toThrow('deprecated');
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  describe('initializeGroupTenant', () => {
    // DEPRECATED: the live flow uses setupService.initializeGroupTenant
    // (POST /organization/initialize). The /onboarding/init-group route never
    // existed on the backend, so this legacy wrapper throws loudly.
    it('throws (deprecated) and never calls the backend', async () => {
      mockPost.mockResolvedValue({ data: {} });
      await expect(
        initializeGroupTenant('Org', 'KE', 'KES', 'John', 'a@b.com'),
      ).rejects.toThrow('deprecated');
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  describe('verifyProfileSetup', () => {
    it('returns true when profile exists', async () => {
      mockGet.mockResolvedValue({ data: { id: 'u1', tenant_id: 't1' } });
      const result = await verifyProfileSetup('u1', false, 1, 10);
      expect(result).toBe(true);
    });

    it('returns false after max retries when no profile', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await verifyProfileSetup('u1', false, 1, 10);
      expect(result).toBe(false);
    });

    it('INV-TRUTH-001: propagates a profile outage instead of reporting setup incomplete', async () => {
      mockGet.mockRejectedValue(new Error('profile unavailable'));
      await expect(verifyProfileSetup('u1', false, 1, 10)).rejects.toThrow('profile unavailable');
    });

    it('requires tenant_id when requireSchoolId=true', async () => {
      mockGet.mockResolvedValue({ data: { id: 'u1', tenant_id: null } });
      const result = await verifyProfileSetup('u1', true, 1, 10);
      expect(result).toBe(false);
    });
  });

  describe('verifyFinalProfileSetup', () => {
    it('delegates with requireSchoolId=true', async () => {
      mockGet.mockResolvedValue({ data: { id: 'u1', tenant_id: 't1' } });
      const result = await verifyFinalProfileSetup('u1');
      expect(result).toBe(true);
    });
  });

  describe('trySignInSilent', () => {
    it('returns true on success', async () => {
      web.webSessionLogin.mockResolvedValue(principal);
      expect(await trySignInSilent('a@b.com', 'pass')).toBe(true);
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    });

    it('returns false on a denied login', async () => {
      web.webSessionLogin.mockRejectedValue(new WebSessionError('denied', 401));
      expect(await trySignInSilent('a@b.com', 'pass')).toBe(false);
    });

    it('returns false on an outage', async () => {
      web.webSessionLogin.mockRejectedValue(new WebSessionError('unavailable', 503));
      expect(await trySignInSilent('a@b.com', 'pass')).toBe(false);
    });
  });

  describe('trySignInForExistingUser', () => {
    it('returns success=true with userId', async () => {
      web.webSessionLogin.mockResolvedValue(principal);
      const result = await trySignInForExistingUser('a@b.com', 'pass');
      expect(result.success).toBe(true);
      expect(result.userId).toBe('u1');
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    });

    it('returns success=false on error', async () => {
      web.webSessionLogin.mockRejectedValue(new WebSessionError('denied', 401));
      const result = await trySignInForExistingUser('a@b.com', 'pass');
      expect(result.success).toBe(false);
      expect(result.userId).toBeNull();
    });
  });

});
