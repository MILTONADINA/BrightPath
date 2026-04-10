/**
 * Tests for lib/import/rate-limiter.ts
 *
 * Tests checkInviteRateLimit (bulk size guard + API call), getTenantRateLimits,
 * recordInviteAttempt.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---------- mocks ----------

const { mockPost, mockGet } = vi.hoisted(() => ({ mockPost: vi.fn(), mockGet: vi.fn() }));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: mockPost,
    get: mockGet,
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import {
  checkInviteRateLimit,
  getTenantRateLimits,
  recordInviteAttempt,
} from '@/lib/import/rate-limiter';

import type { RateLimitConfig } from '@/lib/import/rate-limiter';

const DEFAULT_CONFIG: RateLimitConfig = {
  maxInvitesPerHour: 100,
  maxInvitesPerDay: 1000,
  maxBulkInviteSize: 500,
};

describe('lib/import/rate-limiter.ts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ===== checkInviteRateLimit =====
  describe('checkInviteRateLimit', () => {
    it('immediately rejects when requestedCount exceeds maxBulkInviteSize', async () => {
      const result = await checkInviteRateLimit('tenant-1', 501, DEFAULT_CONFIG);
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
      expect(result.reason).toContain('500');
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('returns API result when requestedCount within bulk limit', async () => {
      mockPost.mockResolvedValue({
        data: { allowed: true, remaining: 75, resetAt: new Date(Date.now() + 3600000).toISOString() },
      });

      const result = await checkInviteRateLimit('tenant-1', 25, DEFAULT_CONFIG);
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(75);
    });

    it('returns allowed=false when API denies request', async () => {
      mockPost.mockResolvedValue({
        data: {
          allowed: false,
          remaining: 0,
          resetAt: new Date(Date.now() + 3600000).toISOString(),
          reason: 'hourly limit reached',
        },
      });

      const result = await checkInviteRateLimit('tenant-1', 10, DEFAULT_CONFIG);
      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('hourly limit reached');
    });

    it('fails open (allowed=true) when API throws', async () => {
      mockPost.mockRejectedValue(new Error('network error'));
      const result = await checkInviteRateLimit('tenant-1', 10, DEFAULT_CONFIG);
      expect(result.allowed).toBe(true);
    });

    it('fails open with remaining=maxInvitesPerHour when API throws', async () => {
      mockPost.mockRejectedValue(new Error('timeout'));
      const result = await checkInviteRateLimit('tenant-1', 5, DEFAULT_CONFIG);
      expect(result.remaining).toBe(DEFAULT_CONFIG.maxInvitesPerHour);
    });

    it('converts resetAt string from API to a Date', async () => {
      const futureTime = new Date(Date.now() + 3600000).toISOString();
      mockPost.mockResolvedValue({
        data: { allowed: true, remaining: 50, resetAt: futureTime },
      });

      const result = await checkInviteRateLimit('tenant-1', 5, DEFAULT_CONFIG);
      expect(result.resetAt).toBeInstanceOf(Date);
    });

    it('uses default config when none provided', async () => {
      mockPost.mockResolvedValue({ data: { allowed: true, remaining: 100, resetAt: new Date().toISOString() } });
      // 501 > default 500 maxBulkInviteSize
      const result = await checkInviteRateLimit('tenant-1', 501);
      expect(result.allowed).toBe(false);
    });

    it('sends tenantId, requestedCount, config to API', async () => {
      mockPost.mockResolvedValue({ data: { allowed: true, remaining: 80, resetAt: new Date().toISOString() } });
      await checkInviteRateLimit('tenant-xyz', 50, DEFAULT_CONFIG);
      expect(mockPost).toHaveBeenCalledWith('/import/rate-limit/check', expect.objectContaining({
        tenantId: 'tenant-xyz',
        requestedCount: 50,
        config: DEFAULT_CONFIG,
      }));
    });

    it('handles API returning null data by using defaults', async () => {
      mockPost.mockResolvedValue({ data: null });
      const result = await checkInviteRateLimit('tenant-1', 10, DEFAULT_CONFIG);
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(DEFAULT_CONFIG.maxInvitesPerHour);
    });

    it('sets bulk rejection resetAt to current time (no wait)', async () => {
      const before = new Date();
      const result = await checkInviteRateLimit('tenant-1', 999, DEFAULT_CONFIG);
      const after = new Date();
      expect(result.allowed).toBe(false);
      expect(result.resetAt.getTime()).toBeGreaterThanOrEqual(before.getTime() - 100);
      expect(result.resetAt.getTime()).toBeLessThanOrEqual(after.getTime() + 100);
    });
  });

  // ===== getTenantRateLimits =====
  describe('getTenantRateLimits', () => {
    it('returns config from API on success', async () => {
      const customConfig: RateLimitConfig = { maxInvitesPerHour: 200, maxInvitesPerDay: 2000, maxBulkInviteSize: 1000 };
      mockGet.mockResolvedValue({ data: customConfig });

      const result = await getTenantRateLimits('premium-tenant');
      expect(result).toEqual(customConfig);
    });

    it('returns default config when API throws', async () => {
      mockGet.mockRejectedValue(new Error('not found'));
      const result = await getTenantRateLimits('unknown-tenant');
      expect(result).toEqual({
        maxInvitesPerHour: 100,
        maxInvitesPerDay: 1000,
        maxBulkInviteSize: 500,
      });
    });

    it('returns default config when API returns null', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await getTenantRateLimits('tenant-1');
      expect(result).toMatchObject({ maxInvitesPerHour: 100 });
    });

    it('calls correct API endpoint with tenantId', async () => {
      mockGet.mockResolvedValue({ data: DEFAULT_CONFIG });
      await getTenantRateLimits('tenant-abc');
      expect(mockGet).toHaveBeenCalledWith('/import/rate-limit/config/tenant-abc');
    });
  });

  // ===== recordInviteAttempt =====
  describe('recordInviteAttempt', () => {
    it('does not throw in any environment', async () => {
      await expect(recordInviteAttempt('tenant-1', 10)).resolves.not.toThrow();
    });

    it('resolves to void/undefined', async () => {
      const result = await recordInviteAttempt('tenant-1', 5);
      expect(result).toBeUndefined();
    });
  });
});
