/**
 * Tests for lib/features/usageTracking.ts
 *
 * Tests checkQuota, incrementUsage, getUsageSummary, isApproachingLimit.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---------- mocks ----------

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  checkQuota,
  incrementUsage,
  getUsageSummary,
  isApproachingLimit,
} from '@/lib/features/usageTracking';

const mockGet = backendApi.get as ReturnType<typeof vi.fn>;
const mockPost = backendApi.post as ReturnType<typeof vi.fn>;

describe('usageTracking', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ========== checkQuota ==========
  describe('checkQuota', () => {
    it('returns unlimited:true when no limit defined for feature', async () => {
      // standalone-free has no 'communication.whatsapp' limit
      const result = await checkQuota('tenant-1', 'communication.whatsapp', 'standalone-free');
      expect(result.allowed).toBe(true);
      expect(result.unlimited).toBe(true);
    });

    it('returns allowed when current usage is within limit', async () => {
      // standalone-free has students limit of 100/year
      mockGet.mockResolvedValueOnce({ data: { current_value: 50 } });
      const result = await checkQuota('tenant-1', 'students', 'standalone-free', 1);
      expect(result.allowed).toBe(true);
      expect(result.unlimited).toBe(false);
      expect(result.current).toBe(50);
      expect(result.limit).toBe(100);
    });

    it('returns allowed:false when usage exceeds limit', async () => {
      mockGet.mockResolvedValueOnce({ data: { current_value: 100 } });
      const result = await checkQuota('tenant-1', 'students', 'standalone-free', 1);
      expect(result.allowed).toBe(false);
      expect(result.percent_used).toBe(100);
      expect(result.reason).toContain('Quota exceeded');
    });

    it('calculates percent_used correctly', async () => {
      mockGet.mockResolvedValueOnce({ data: { current_value: 25 } });
      const result = await checkQuota('tenant-1', 'students', 'standalone-free', 1);
      expect(result.percent_used).toBe(25); // 25/100 = 25%
    });

    it('returns allowed:false on API error with error reason', async () => {
      mockGet.mockRejectedValueOnce(new Error('Network error'));
      const result = await checkQuota('tenant-1', 'students', 'standalone-free');
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('Error checking');
    });

    it('handles null data from API as 0 usage', async () => {
      mockGet.mockResolvedValueOnce({ data: null });
      const result = await checkQuota('tenant-1', 'students', 'standalone-free', 1);
      expect(result.allowed).toBe(true);
      expect(result.current).toBe(0);
    });

    it('returns allowed:false with available:0 when already at limit', async () => {
      // Already at the limit — any increment should be denied with available:0.
      mockGet.mockResolvedValueOnce({ data: { current_value: 100 } });
      const result = await checkQuota('tenant-1', 'students', 'standalone-free', 1);
      // 100 + 1 = 101 > 100 — denied; no remaining headroom.
      expect(result.allowed).toBe(false);
      expect(result.available).toBe(0);
    });
  });

  // ========== incrementUsage ==========
  describe('incrementUsage', () => {
    it('returns success:true when no limit is defined', async () => {
      // Feature without a limit in the plan — no API call needed
      const result = await incrementUsage('tenant-1', 'communication.whatsapp', 'standalone-free');
      expect(result.success).toBe(true);
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('calls POST endpoint with correct params when limit is defined', async () => {
      mockPost.mockResolvedValueOnce({ data: { success: true } });
      const result = await incrementUsage('tenant-1', 'students', 'standalone-free', 1, 'req-123');
      expect(result.success).toBe(true);
      expect(mockPost).toHaveBeenCalledWith('/billing/usage/increment', {
        tenantId: 'tenant-1',
        featureKey: 'students',
        increment: 1,
        requestId: 'req-123',
      });
    });

    it('returns success:false when API reports failure', async () => {
      mockPost.mockResolvedValueOnce({ data: { success: false, error: 'Quota exceeded' } });
      const result = await incrementUsage('tenant-1', 'students', 'standalone-free');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Quota exceeded');
    });

    it('returns success:false with error message on API throw', async () => {
      mockPost.mockRejectedValueOnce(new Error('Network failure'));
      const result = await incrementUsage('tenant-1', 'students', 'standalone-free');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Network failure');
    });

    it('returns success:false with Unknown error for non-Error throws', async () => {
      mockPost.mockRejectedValueOnce('string error');
      const result = await incrementUsage('tenant-1', 'students', 'standalone-free');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Unknown error');
    });
  });

  // ========== getUsageSummary ==========
  describe('getUsageSummary', () => {
    it('returns mapped usage summary with percent calculations', async () => {
      mockGet.mockResolvedValueOnce({
        data: [
          { counter_key: 'students', current_value: 50 },
          { counter_key: 'staff', current_value: 5 },
        ],
      });

      const summary = await getUsageSummary('tenant-1', 'standalone-free');
      expect(summary).toHaveLength(2);
      const studentEntry = summary.find(s => s.featureKey === 'students');
      expect(studentEntry).toBeDefined();
      expect(studentEntry!.current).toBe(50);
      expect(studentEntry!.limit).toBe(100);
      expect(studentEntry!.percentUsed).toBe(50);
    });

    it('returns limit:null for unlimited features', async () => {
      mockGet.mockResolvedValueOnce({
        data: [{ counter_key: 'communication.whatsapp', current_value: 100 }],
      });

      const summary = await getUsageSummary('tenant-1', 'standalone-free');
      expect(summary[0].limit).toBeNull();
      expect(summary[0].percentUsed).toBe(0);
    });

    it('returns empty array when API returns null', async () => {
      mockGet.mockResolvedValueOnce({ data: null });
      const summary = await getUsageSummary('tenant-1', 'standalone-free');
      expect(summary).toEqual([]);
    });

    it('returns empty array on API error', async () => {
      mockGet.mockRejectedValueOnce(new Error('API error'));
      const summary = await getUsageSummary('tenant-1', 'standalone-free');
      expect(summary).toEqual([]);
    });
  });

  // ========== isApproachingLimit ==========
  describe('isApproachingLimit', () => {
    it('returns true when usage is at 80%', () => {
      expect(isApproachingLimit(80, 100)).toBe(true);
    });

    it('returns true when usage exceeds 80%', () => {
      expect(isApproachingLimit(95, 100)).toBe(true);
    });

    it('returns false when usage is below 80%', () => {
      expect(isApproachingLimit(79, 100)).toBe(false);
    });

    it('returns false when limit is null (unlimited)', () => {
      expect(isApproachingLimit(999, null)).toBe(false);
    });

    it('returns false when current is 0', () => {
      expect(isApproachingLimit(0, 100)).toBe(false);
    });

    it('returns true when at exactly 100%', () => {
      expect(isApproachingLimit(100, 100)).toBe(true);
    });
  });
});
