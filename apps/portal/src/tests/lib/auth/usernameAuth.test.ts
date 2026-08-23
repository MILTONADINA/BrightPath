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

vi.mock('@/integrations/supabase/client', () => ({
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
} from '@/lib/auth/usernameAuth';
import { supabase } from '@/integrations/supabase/client';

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
    it('logs in with email directly', async () => {
      (supabase.auth.signInWithPassword as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        data: { user: { id: 'u1' } },
        error: null,
      });
      mockPost.mockResolvedValueOnce({}); // updateLastReauth

      const result = await loginWithUsernameOrEmail('user@test.com', 'pass123');
      expect(result.success).toBe(true);
      expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
        email: 'user@test.com',
        password: 'pass123',
      });
      expect(mockPost).toHaveBeenCalledWith('/auth/session/login');
    });

    it('keeps a valid login successful when session tracking is unavailable', async () => {
      (supabase.auth.signInWithPassword as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        data: { user: { id: 'u1' } },
        error: null,
      });
      mockPost.mockImplementation((path: string) =>
        path === '/auth/session/login'
          ? Promise.reject(new Error('session tracking unavailable'))
          : Promise.resolve({}),
      );

      const result = await loginWithUsernameOrEmail('user@test.com', 'pass123');

      expect(mockPost).toHaveBeenCalledWith('/auth/session/login');
      expect(result).toEqual({ success: true });
    });

    it('looks up email for username login', async () => {
      mockPost.mockResolvedValueOnce({ data: { email: 'found@test.com' } }); // lookup
      (supabase.auth.signInWithPassword as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        data: { user: { id: 'u1' } },
        error: null,
      });
      mockPost.mockResolvedValueOnce({}); // updateLastReauth

      const result = await loginWithUsernameOrEmail('jdoe', 'pass123', 'tenant1');
      expect(result.success).toBe(true);
      expect(mockPost).toHaveBeenCalledWith('/auth/username/lookup-email', {
        username: 'jdoe',
        tenantId: 'tenant1',
      });
    });

    it('returns error when username lookup fails', async () => {
      mockPost.mockResolvedValueOnce({ data: { error: 'Not found' } });
      const result = await loginWithUsernameOrEmail('unknown', 'pass');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Not found');
    });

    it('returns error when supabase auth fails', async () => {
      (supabase.auth.signInWithPassword as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        data: { user: null },
        error: { message: 'Invalid credentials' },
      });
      const result = await loginWithUsernameOrEmail('user@test.com', 'wrong');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid credentials');
    });

    it('returns error when no user returned', async () => {
      (supabase.auth.signInWithPassword as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        data: { user: null },
        error: null,
      });
      const result = await loginWithUsernameOrEmail('user@test.com', 'pass');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Login failed');
    });

    it('handles thrown exceptions', async () => {
      (supabase.auth.signInWithPassword as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
        new Error('Network timeout')
      );
      const result = await loginWithUsernameOrEmail('user@test.com', 'pass');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Network timeout');
    });
  });
});
