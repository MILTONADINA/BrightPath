/**
 * Tests for lib/api/auth.ts
 *
 * Mocks supabase client and backendApi, tests each exported function.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

// ---------- mocks ----------

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

vi.mock('@/integrations/supabase/client', () => ({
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

vi.mock('@/lib/api/tenant', () => ({
  fetchPlanDefinitions: vi.fn(),
  upgradePlan: vi.fn(),
}));

import { supabase } from '@/integrations/supabase/client';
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
  fetchInvitationByToken,
  signUpForInvitation,
  acceptInvitation,
  fetchEmailWhitelist,
  addEmailToWhitelist,
  deleteEmailFromWhitelist,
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

    it('returns null on error', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      const profile = await fetchUserProfile('u1');
      expect(profile).toBeNull();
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
  });

  describe('initializeStandaloneTenant', () => {
    it('posts to backend', async () => {
      mockPost.mockResolvedValue({ data: {} });
      await initializeStandaloneTenant('School', 'KE', 'KES', 'secondary', 'John', 'a@b.com');
      expect(mockPost).toHaveBeenCalledWith('/onboarding/init-standalone', expect.objectContaining({ schoolName: 'School' }));
    });
  });

  describe('initializeGroupTenant', () => {
    it('posts to backend', async () => {
      mockPost.mockResolvedValue({ data: {} });
      await initializeGroupTenant('Org', 'KE', 'KES', 'John', 'a@b.com');
      expect(mockPost).toHaveBeenCalledWith('/onboarding/init-group', expect.objectContaining({ organizationName: 'Org' }));
    });
  });

  describe('verifyProfileSetup', () => {
    it('returns true when profile exists', async () => {
      mockGet.mockResolvedValue({ data: { id: 'u1', tenant_id: 't1' } });
      const result = await verifyProfileSetup('u1', false, 1, 10);
      expect(result).toBe(true);
    });

    it('returns false after max retries when no profile', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      const result = await verifyProfileSetup('u1', false, 1, 10);
      expect(result).toBe(false);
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

  describe('invitation functions', () => {
    it('fetchInvitationByToken returns invitation', async () => {
      mockGet.mockResolvedValue({ data: { id: 'inv1', token: 'abc' } });
      const result = await fetchInvitationByToken('abc');
      expect(result!.id).toBe('inv1');
    });

    it('fetchInvitationByToken returns null on error', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      const result = await fetchInvitationByToken('bad');
      expect(result).toBeNull();
    });

    it('signUpForInvitation creates user', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: { user: { id: 'u1' }, session: {} },
        error: null,
      } as never);

      const result = await signUpForInvitation('a@b.com', 'pass', 'Alice', 'alice');
      expect(result!.userId).toBe('u1');
    });

    it('acceptInvitation posts to backend', async () => {
      mockPost.mockResolvedValue({ data: {} });
      const result = await acceptInvitation('tok1', 'u1');
      expect(result).toBe(true);
      expect(mockPost).toHaveBeenCalledWith('/invitations/accept', { token: 'tok1', userId: 'u1' });
    });
  });

  describe('email whitelist functions', () => {
    it('fetchEmailWhitelist returns entries', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'e1', email: 'a@b.com' }] });
      const result = await fetchEmailWhitelist('t1');
      expect(result).toHaveLength(1);
    });

    it('fetchEmailWhitelist returns empty on error', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      const result = await fetchEmailWhitelist('t1');
      expect(result).toEqual([]);
    });

    it('addEmailToWhitelist posts entry', async () => {
      mockPost.mockResolvedValue({ data: { id: 'e1', email: 'a@b.com' } });
      const result = await addEmailToWhitelist({ tenant_id: 't1', email: 'a@b.com', user_type: 'student' });
      expect(result.email).toBe('a@b.com');
    });

    it('deleteEmailFromWhitelist deletes entry', async () => {
      mockDelete.mockResolvedValue({});
      await deleteEmailFromWhitelist('e1');
      expect(mockDelete).toHaveBeenCalledWith('/email-whitelist/e1');
    });
  });
});
