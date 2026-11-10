/**
 * Tests for lib/api/auth.ts
 *
 * Mocks supabase client and backendApi, tests each exported function.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// ---------- mocks ----------

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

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
    it('returns user on success', async () => {
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'u1', email: 'a@b.com' } },
        error: null,
      } as never);
      const user = await getCurrentUser();
      expect(user!.id).toBe('u1');
    });

    it('throws on error', async () => {
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: null },
        error: new Error('Not authenticated'),
      } as never);
      await expect(getCurrentUser()).rejects.toThrow();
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
    it('calls supabase.auth.signInWithOAuth', async () => {
      vi.mocked(supabase.auth.signInWithOAuth).mockResolvedValue({ error: null } as never);
      await signInWithOAuth('google');
      expect(supabase.auth.signInWithOAuth).toHaveBeenCalledWith({
        provider: 'google',
        options: { redirectTo: expect.stringContaining('/auth/callback') },
      });
    });

    it('throws on OAuth error', async () => {
      vi.mocked(supabase.auth.signInWithOAuth).mockResolvedValue({ error: new Error('fail') } as never);
      await expect(signInWithOAuth('google')).rejects.toThrow('fail');
    });
  });

  describe('getProfileForOAuthCallback', () => {
    it('delegates to fetchUserProfile', async () => {
      mockGet.mockResolvedValue({ data: { id: 'u1' } });
      const result = await getProfileForOAuthCallback('u1');
      expect(result).toEqual({ id: 'u1' });
    });
  });

  describe('getUserRolesForOAuthCallback', () => {
    it('fetches roles from backend', async () => {
      mockGet.mockResolvedValue({ data: { roles: ['admin'] } });
      const roles = await getUserRolesForOAuthCallback('u1', 't1');
      expect(mockGet).toHaveBeenCalledWith('/auth/roles');
      expect(roles).toEqual([{ role: 'admin' }]);
    });
  });

  describe('signUpWithEmail', () => {
    // BP-TENANT-PROVISION-001: the legacy provider sign-up is kept only when the BFF is disabled.
    beforeEach(() => { vi.stubEnv('VITE_BFF_WEB_SESSION', 'false'); });
    afterEach(() => { vi.unstubAllEnvs(); });
    it('returns signup result', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: { user: { id: 'u1' }, session: { access_token: 'tok' } },
        error: null,
      } as never);

      const result = await signUpWithEmail('a@b.com', 'pass', 'John Doe', 'John', 'Doe', 'standalone', 'School', 'secondary', 'KE');
      expect(result.id).toBe('u1');
      expect(result.needsEmailConfirmation).toBe(false);
    });

    it('returns needsEmailConfirmation=true when no session', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: { user: { id: 'u1' }, session: null },
        error: null,
      } as never);

      const result = await signUpWithEmail('a@b.com', 'pass', 'John Doe', 'John', 'Doe', null);
      expect(result.needsEmailConfirmation).toBe(true);
    });

    it('throws on error', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: { user: null, session: null },
        error: new Error('Email invalid'),
      } as never);
      await expect(signUpWithEmail('bad', 'pass', 'J', 'J', '', null)).rejects.toThrow();
    });
  });

  describe('getOrCreateSession', () => {
    it('returns session on success', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: { id: 'u1' }, session: { access_token: 'tok' } },
        error: null,
      } as never);

      const result = await getOrCreateSession('a@b.com', 'pass');
      expect(result.needsEmailConfirmation).toBe(false);
      expect(result.session).toBeTruthy();
    });

    it('returns needsEmailConfirmation for email not confirmed', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'Email not confirmed' },
      } as never);

      const result = await getOrCreateSession('a@b.com', 'pass');
      expect(result.needsEmailConfirmation).toBe(true);
      expect(result.session).toBeNull();
    });

    it('throws on other errors', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'Server error' },
      } as never);
      await expect(getOrCreateSession('a@b.com', 'pass')).rejects.toThrow();
    });
  });

  describe('signInWithPassword', () => {
    it('returns user on success', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: { id: 'u1' }, session: {} },
        error: null,
      } as never);

      const result = await signInWithPassword('a@b.com', 'pass');
      expect(result.user!.id).toBe('u1');
    });

    it('maps resolved and thrown provider diagnostics to one stable failure', async () => {
      vi.mocked(supabase.auth.signInWithPassword)
        .mockResolvedValueOnce({
          data: { user: null, session: null },
          error: { message: 'User not found' },
        } as never)
        .mockRejectedValueOnce(new Error('account disabled internally'));

      await expect(signInWithPassword('a@b.com', 'pass')).rejects.toThrow(
        'Invalid email or password',
      );
      await expect(signInWithPassword('a@b.com', 'pass')).rejects.toThrow(
        'Invalid email or password',
      );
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
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({ error: null } as never);
      expect(await trySignInSilent('a@b.com', 'pass')).toBe(true);
    });

    it('returns false on error', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({ error: new Error('fail') } as never);
      expect(await trySignInSilent('a@b.com', 'pass')).toBe(false);
    });

    it('returns false on exception', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockRejectedValue(new Error('crash'));
      expect(await trySignInSilent('a@b.com', 'pass')).toBe(false);
    });
  });

  describe('trySignInForExistingUser', () => {
    it('returns success=true with userId', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: { id: 'u1' }, session: {} },
        error: null,
      } as never);

      const result = await trySignInForExistingUser('a@b.com', 'pass');
      expect(result.success).toBe(true);
      expect(result.userId).toBe('u1');
    });

    it('returns success=false on error', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: null, session: null },
        error: new Error('fail'),
      } as never);

      const result = await trySignInForExistingUser('a@b.com', 'pass');
      expect(result.success).toBe(false);
      expect(result.userId).toBeNull();
    });
  });

});
