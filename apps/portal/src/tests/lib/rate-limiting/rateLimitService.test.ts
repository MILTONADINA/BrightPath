/**
 * Tests for lib/rate-limiting/rateLimitService.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn(), info: vi.fn() },
}));

const mockGetUser = vi.fn();
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: { auth: { getUser: (...args: unknown[]) => mockGetUser(...args) } },
}));

const mockPost = vi.fn();
const mockGet = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

import {
  checkRateLimit,
  recordUsage,
  getUsageStats,
} from '@/lib/rate-limiting/rateLimitService';
import { prodConsole } from '@/lib/production-logger';

const AUTHED_USER = { data: { user: { id: 'user-1' } } };
const NO_USER = { data: { user: null } };
const AUTH_ERROR = { data: { user: null }, error: new Error('Auth unavailable') };

describe('rateLimitService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ── checkRateLimit ────────────────────────────────────────────────────────

  describe('checkRateLimit', () => {
    it('returns not-allowed when user is not authenticated', async () => {
      mockGetUser.mockResolvedValue(NO_USER);
      const result = await checkRateLimit('export');
      expect(result.allowed).toBe(false);
      expect(result.message).toMatch(/not authenticated/i);
    });

    it('returns allowed:true when backend responds allowed', async () => {
      mockGetUser.mockResolvedValue(AUTHED_USER);
      mockPost.mockResolvedValue({ data: { allowed: true, available: 9, limit: 10 } });
      const result = await checkRateLimit('bulk_import', 1);
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(9);
      expect(result.limit).toBe(10);
    });

    it('returns allowed:false when backend says not allowed', async () => {
      mockGetUser.mockResolvedValue(AUTHED_USER);
      mockPost.mockResolvedValue({
        data: { allowed: false, available: 0, limit: 5, reason: 'Limit reached' },
      });
      const result = await checkRateLimit('invite_send');
      expect(result.allowed).toBe(false);
      expect(result.message).toBe('Limit reached');
    });

    it('denies when the backend returns no reservation result', async () => {
      mockGetUser.mockResolvedValue(AUTHED_USER);
      mockPost.mockResolvedValue({ data: null });
      const result = await checkRateLimit('message_send');
      expect(result).toMatchObject({ allowed: false, degraded: true });
    });

    it('fails closed on backend error', async () => {
      mockGetUser.mockResolvedValue(AUTHED_USER);
      mockPost.mockRejectedValue(new Error('Network error'));
      const result = await checkRateLimit('export');
      expect(result).toMatchObject({ allowed: false, degraded: true });
    });

    it('marks a resolved auth error as a degraded check, not logged-out proof', async () => {
      mockGetUser.mockResolvedValue(AUTH_ERROR);
      const result = await checkRateLimit('export');
      expect(result).toMatchObject({ allowed: false, degraded: true });
      expect(prodConsole.error).toHaveBeenCalled();
    });

    it('posts to the correct endpoint with operation and count', async () => {
      mockGetUser.mockResolvedValue(AUTHED_USER);
      mockPost.mockResolvedValue({ data: { allowed: true } });
      await checkRateLimit('bulk_import', 3);
      expect(mockPost).toHaveBeenCalledWith('/billing/rate-limit/check', {
        operation: 'bulk_import',
        count: 3,
      });
    });
  });

  // ── recordUsage ───────────────────────────────────────────────────────────

  describe('recordUsage', () => {
    it('fails when user is not authenticated', async () => {
      mockGetUser.mockResolvedValue(NO_USER);
      await expect(recordUsage('export')).rejects.toThrow('Not authenticated');
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('posts to the usage record endpoint', async () => {
      mockGetUser.mockResolvedValue(AUTHED_USER);
      mockPost.mockResolvedValue({ data: { success: true } });
      await recordUsage('bulk_import', 5);
      expect(mockPost).toHaveBeenCalledWith('/billing/usage/record', {
        operation: 'bulk_import',
        count: 5,
      });
    });

    it('propagates a backend error so the effect cannot be acknowledged', async () => {
      mockGetUser.mockResolvedValue(AUTHED_USER);
      mockPost.mockRejectedValue(new Error('fail'));
      await expect(recordUsage('invite_send')).rejects.toThrow('fail');
    });

    it('observes and logs a resolved auth error instead of silently undercounting', async () => {
      mockGetUser.mockResolvedValue(AUTH_ERROR);
      await expect(recordUsage('export')).rejects.toThrow('Auth unavailable');
      expect(mockPost).not.toHaveBeenCalled();
      expect(prodConsole.error).toHaveBeenCalledWith(
        'Failed to record usage:',
        AUTH_ERROR.error,
      );
    });
  });

  // ── getUsageStats ─────────────────────────────────────────────────────────

  describe('getUsageStats', () => {
    it('returns zeros when user is not authenticated', async () => {
      mockGetUser.mockResolvedValue(NO_USER);
      const stats = await getUsageStats('export');
      expect(stats).toEqual({ current: 0, limit: null, percentUsed: 0, unlimited: false });
    });

    it('maps backend response correctly', async () => {
      mockGetUser.mockResolvedValue(AUTHED_USER);
      mockGet.mockResolvedValue({
        data: { current: 3, limit: 10, percent_used: 30, unlimited: false },
      });
      const stats = await getUsageStats('bulk_import');
      expect(stats.current).toBe(3);
      expect(stats.limit).toBe(10);
      expect(stats.percentUsed).toBe(30);
      expect(stats.unlimited).toBe(false);
    });

    it('returns unlimited:true when backend says so', async () => {
      mockGetUser.mockResolvedValue(AUTHED_USER);
      mockGet.mockResolvedValue({ data: { current: 0, limit: null, percent_used: 0, unlimited: true } });
      const stats = await getUsageStats('message_send');
      expect(stats.unlimited).toBe(true);
    });

    it('returns zeros on backend error', async () => {
      mockGetUser.mockResolvedValue(AUTHED_USER);
      mockGet.mockRejectedValue(new Error('fail'));
      const stats = await getUsageStats('export');
      expect(stats).toEqual({ current: 0, limit: null, percentUsed: 0, unlimited: false });
    });

    it('observes a resolved auth error when usage cannot be verified', async () => {
      mockGetUser.mockResolvedValue(AUTH_ERROR);
      const stats = await getUsageStats('export');
      expect(stats).toEqual({ current: 0, limit: null, percentUsed: 0, unlimited: false });
      expect(prodConsole.error).toHaveBeenCalled();
    });

    it('passes the operation as a query param', async () => {
      mockGetUser.mockResolvedValue(AUTHED_USER);
      mockGet.mockResolvedValue({ data: { current: 0, limit: 5, percent_used: 0, unlimited: false } });
      await getUsageStats('invite_send');
      expect(mockGet).toHaveBeenCalledWith('/billing/usage/stats', {
        params: { operation: 'invite_send' },
      });
    });
  });
});
