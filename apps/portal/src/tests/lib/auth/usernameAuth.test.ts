/**
 * Tests for usernameAuth.ts
 *
 * Mocks backendApi and supabase auth for all exported functions.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---------- mocks ----------

const mockPost = vi.fn();
const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

const web = vi.hoisted(() => ({
  webSessionLogin: vi.fn(),
  currentWebSessionPrincipal: vi.fn(() => null),
  webSessionStatus: vi.fn(),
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
      signInWithPassword: vi.fn(),
    },
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import {
  validateUsername,
  usernameExists,
  getUserIdentity,
  getUserIdentityByUsername,
  setUsername,
  updateLastReauth,
  isReauthRequired,
  loginWithUsernameOrEmail,
  GENERIC_LOGIN_FAILURE,
} from '@/lib/auth/usernameAuth';
import { supabase } from '@/lib/auth/supabase-client';
import { prodConsole } from '@/lib/production-logger';
import { WebSessionError } from '@/lib/api/auth/web-session';

const principal = {
  userId: 'u1',
  tenantId: 't1',
  role: 'teacher',
  mustChangePassword: false,
  assurance: 'aal1' as const,
  mfaRequired: false,
};

describe('usernameAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPost.mockReset();
    mockGet.mockReset();
  });

  // ========== validateUsername ==========
  describe('validateUsername', () => {
    it('returns valid result from backend', async () => {
      mockPost.mockResolvedValueOnce({ data: { valid: true, available: true, canonical: 'jdoe' } });
      const result = await validateUsername('JDoe', 'tenant1');
      expect(mockPost).toHaveBeenCalledWith('/auth/username/validate', {
        username: 'JDoe',
        tenantId: 'tenant1',
      });
      expect(result).toEqual({ valid: true, available: true, canonical: 'jdoe' });
    });

    it('returns invalid when no response data', async () => {
      mockPost.mockResolvedValueOnce({ data: null });
      const result = await validateUsername('test', 't1');
      expect(result).toEqual({ valid: false, available: false, error: 'No response' });
    });

    it('handles errors gracefully', async () => {
      mockPost.mockRejectedValueOnce(new Error('Network error'));
      const result = await validateUsername('test', 't1');
      expect(result.valid).toBe(false);
      expect(result.error).toBe('Network error');
    });

    it('handles non-Error thrown values', async () => {
      mockPost.mockRejectedValueOnce('string error');
      const result = await validateUsername('test', 't1');
      expect(result.valid).toBe(false);
      expect(result.error).toBe('Failed to validate username');
    });
  });

  // ========== usernameExists ==========
  describe('usernameExists', () => {
    it('returns true when username exists', async () => {
      mockGet.mockResolvedValueOnce({ data: { exists: true } });
      const result = await usernameExists('jdoe', 'tenant1');
      expect(result).toBe(true);
    });

    it('returns false when username does not exist', async () => {
      mockGet.mockResolvedValueOnce({ data: { exists: false } });
      const result = await usernameExists('jdoe', 'tenant1');
      expect(result).toBe(false);
    });

    it('returns false on error', async () => {
      mockGet.mockRejectedValueOnce(new Error('fail'));
      const result = await usernameExists('jdoe', 'tenant1');
      expect(result).toBe(false);
    });

    it('returns false when data is null', async () => {
      mockGet.mockResolvedValueOnce({ data: null });
      const result = await usernameExists('jdoe', 'tenant1');
      expect(result).toBe(false);
    });
  });

  // ========== getUserIdentity ==========
  describe('getUserIdentity', () => {
    it('returns identity on success', async () => {
      const identity = { id: 'id1', user_id: 'u1', username: 'jdoe', canonical_username: 'jdoe', last_reauth_at: null, created_at: '2025-01-01', tenant_id: 't1' };
      mockGet.mockResolvedValueOnce({ data: identity });
      const result = await getUserIdentity('u1');
      expect(result).toEqual(identity);
    });

    it('propagates a failed identity request', async () => {
      const requestFailure = new Error('fail');
      mockGet.mockRejectedValueOnce(requestFailure);
      await expect(getUserIdentity('u1')).rejects.toBe(requestFailure);
    });
  });

  // ========== getUserIdentityByUsername ==========
  describe('getUserIdentityByUsername', () => {
    it('passes lowercase username', async () => {
      mockGet.mockResolvedValueOnce({ data: null });
      await getUserIdentityByUsername('JDoe');
      expect(mockGet).toHaveBeenCalledWith('/auth/identity/by-username', {
        params: { username: 'jdoe' },
      });
    });

    it('propagates a failed username identity request', async () => {
      const requestFailure = new Error('fail');
      mockGet.mockRejectedValueOnce(requestFailure);
      await expect(getUserIdentityByUsername('test')).rejects.toBe(
        requestFailure,
      );
    });
  });

  // ========== setUsername ==========
  describe('setUsername', () => {
    it('validates then sets username', async () => {
      mockPost
        .mockResolvedValueOnce({ data: { valid: true, available: true, canonical: 'jdoe' } }) // validate
        .mockResolvedValueOnce({ data: {} }); // set
      const result = await setUsername('u1', 'JDoe', 't1');
      expect(result).toEqual({ success: true });
      expect(mockPost).toHaveBeenCalledTimes(2);
    });

    it('does not set a format-valid username that is already taken', async () => {
      mockPost.mockResolvedValueOnce({
        data: { valid: true, available: false, error: 'Username already taken' },
      });
      const result = await setUsername('u1', 'taken', 't1');
      expect(result).toEqual({ success: false, error: 'Username already taken' });
      expect(mockPost).toHaveBeenCalledTimes(1);
    });

    it('returns error on exception', async () => {
      mockPost.mockRejectedValueOnce(new Error('Server error'));
      const result = await setUsername('u1', 'test', 't1');
      expect(result).toEqual({ success: false, error: 'Server error' });
    });
  });

  // ========== updateLastReauth ==========
  describe('updateLastReauth', () => {
    it('calls backend post', async () => {
      mockPost.mockResolvedValueOnce({});
      await updateLastReauth('u1');
      expect(mockPost).toHaveBeenCalledWith('/auth/identity/u1/reauth');
    });

    it('does not throw on error', async () => {
      mockPost.mockRejectedValueOnce(new Error('fail'));
      await expect(updateLastReauth('u1')).resolves.toBeUndefined();
    });
  });

  // ========== isReauthRequired ==========
  describe('isReauthRequired', () => {
    it('returns true when no identity', async () => {
      mockGet.mockResolvedValueOnce({ data: null });
      const result = await isReauthRequired('u1');
      expect(result).toBe(true);
    });

    it('returns true when no last_reauth_at', async () => {
      mockGet.mockResolvedValueOnce({ data: { last_reauth_at: null } });
      const result = await isReauthRequired('u1');
      expect(result).toBe(true);
    });

    it('returns false when recently reauthed', async () => {
      const recent = new Date(Date.now() - 5 * 60 * 1000).toISOString(); // 5 min ago
      mockGet.mockResolvedValueOnce({
        data: { id: 'id1', user_id: 'u1', username: 'test', canonical_username: 'test', last_reauth_at: recent, created_at: '2025-01-01', tenant_id: 't1' },
      });
      const result = await isReauthRequired('u1');
      expect(result).toBe(false);
    });

    it('returns true when reauth is old (>15 min)', async () => {
      const old = new Date(Date.now() - 20 * 60 * 1000).toISOString(); // 20 min ago
      mockGet.mockResolvedValueOnce({
        data: { id: 'id1', user_id: 'u1', username: 'test', canonical_username: 'test', last_reauth_at: old, created_at: '2025-01-01', tenant_id: 't1' },
      });
      const result = await isReauthRequired('u1');
      expect(result).toBe(true);
    });

    it('returns true on error (fail safe)', async () => {
      mockGet.mockRejectedValueOnce(new Error('fail'));
      const result = await isReauthRequired('u1');
      expect(result).toBe(true);
    });
  });

  // ========== loginWithUsernameOrEmail ==========
  describe('loginWithUsernameOrEmail', () => {
    it('logs in with email through the BFF', async () => {
      web.webSessionLogin.mockResolvedValueOnce(principal);
      mockPost.mockResolvedValueOnce({});

      const result = await loginWithUsernameOrEmail('user@test.com', 'pass123');
      expect(result.success).toBe(true);
      expect(web.webSessionLogin).toHaveBeenCalledWith('user@test.com', 'pass123');
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
      expect(mockPost).toHaveBeenCalledWith('/auth/identity/u1/reauth');
      expect(JSON.stringify(principal)).not.toContain('access_token');
      expect(JSON.stringify(principal)).not.toContain('provider-');
    });

    it('keeps a valid login successful when reauth tracking is unavailable', async () => {
      web.webSessionLogin.mockResolvedValueOnce(principal);
      mockPost.mockRejectedValueOnce(new Error('session tracking unavailable'));

      const result = await loginWithUsernameOrEmail('user@test.com', 'pass123');

      expect(web.webSessionLogin).toHaveBeenCalledWith('user@test.com', 'pass123');
      expect(mockPost).toHaveBeenCalledWith('/auth/identity/u1/reauth');
      expect(result).toEqual({ success: true });
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    });

    it('rejects username sign-in without calling the public email oracle', async () => {
      const result = await loginWithUsernameOrEmail(
        'jdoe',
        'pass123',
        'client-tenant',
      );
      expect(result).toEqual({
        success: false,
        error: 'Please sign in with your email address',
      });
      expect(mockPost).not.toHaveBeenCalledWith(
        '/auth/username/lookup-email',
        expect.anything(),
      );
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
      expect(web.webSessionLogin).not.toHaveBeenCalled();
    });

    it('maps revealing provider auth failures to one opaque credential error', async () => {
      web.webSessionLogin.mockRejectedValueOnce(new WebSessionError('denied', 401));
      const result = await loginWithUsernameOrEmail('user@test.com', 'wrong');
      expect(result).toEqual({ success: false, error: GENERIC_LOGIN_FAILURE });
      expect(result.error).not.toMatch(/user not found|email does not exist/i);
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    });

    it('returns the opaque error when the BFF refuses the login', async () => {
      web.webSessionLogin.mockRejectedValueOnce(new WebSessionError('refused', 400));
      const result = await loginWithUsernameOrEmail('user@test.com', 'pass');
      expect(result.success).toBe(false);
      expect(result.error).toBe(GENERIC_LOGIN_FAILURE);
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    });

    it('keeps thrown provider details out of the response and client diagnostics', async () => {
      web.webSessionLogin.mockRejectedValueOnce(
        new Error('User not found: email does not exist')
      );
      const result = await loginWithUsernameOrEmail('user@test.com', 'pass');
      expect(result.success).toBe(false);
      expect(result.error).toBe(GENERIC_LOGIN_FAILURE);
      expect(prodConsole.error).not.toHaveBeenCalled();
      expect(prodConsole.warn).not.toHaveBeenCalled();
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    });

    it('reports an outage without turning it into a credential failure', async () => {
      const unavailable = new WebSessionError('unavailable', 503);
      web.webSessionLogin.mockRejectedValueOnce(unavailable);
      const result = await loginWithUsernameOrEmail('user@test.com', 'pass');
      expect(result).toEqual({ success: false, error: unavailable.message });
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    });
  });
});
