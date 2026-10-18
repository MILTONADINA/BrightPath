/**
 * Tests for lib/entitlements/quotaService.ts
 *
 * Tests checkQuotaAvailable, incrementUsage, getCurrentUsage, checkAndIncrementQuota.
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
  checkQuotaAvailable,
  incrementUsage,
  getCurrentUsage,
  checkAndIncrementQuota,
} from '@/lib/entitlements/quotaService';

const mockGet = backendApi.get as ReturnType<typeof vi.fn>;
const mockPost = backendApi.post as ReturnType<typeof vi.fn>;

describe('quotaService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ========== checkQuotaAvailable ==========
  describe('checkQuotaAvailable', () => {
    it('returns quota status from API when allowed', async () => {
      const status = { allowed: true, unlimited: false, limit: 100, current: 10, available: 90, percentUsed: 10 };
      mockGet.mockResolvedValueOnce({ data: status });

      const result = await checkQuotaAvailable('tenant-1', 'students');
      expect(result).toEqual(status);
      expect(mockGet).toHaveBeenCalledWith('/entitlements/quota/check', {
        params: { counterKey: 'students', increment: '1' },
      });
    });

    it('passes custom increment as string param', async () => {
      mockGet.mockResolvedValueOnce({ data: { allowed: true, unlimited: false } });
      await checkQuotaAvailable('tenant-1', 'sms', 5);
      expect(mockGet).toHaveBeenCalledWith('/entitlements/quota/check', {
        params: { counterKey: 'sms', increment: '5' },
      });
    });

    it('returns denied status when quota exceeded', async () => {
      const status = { allowed: false, unlimited: false, limit: 100, current: 100, available: 0, percentUsed: 100, reason: 'Quota exceeded' };
      mockGet.mockResolvedValueOnce({ data: status });

      const result = await checkQuotaAvailable('tenant-1', 'students');
      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('Quota exceeded');
    });

    it('throws and logs when API call fails', async () => {
      const error = new Error('Network error');
      mockGet.mockRejectedValueOnce(error);

      await expect(checkQuotaAvailable('tenant-1', 'students')).rejects.toThrow('Network error');
    });

    it('handles unlimited quota', async () => {
      mockGet.mockResolvedValueOnce({ data: { allowed: true, unlimited: true } });
      const result = await checkQuotaAvailable('tenant-1', 'unlimited-feature');
      expect(result.unlimited).toBe(true);
    });
  });

  // ========== incrementUsage ==========
  describe('incrementUsage', () => {
    it('calls POST with counterKey and incrementBy', async () => {
      mockPost.mockResolvedValueOnce({});
      await incrementUsage('tenant-1', 'students', 1);
      expect(mockPost).toHaveBeenCalledWith('/entitlements/quota/increment', {
        counterKey: 'students',
        incrementBy: 1,
      });
    });

    it('defaults incrementBy to 1', async () => {
      mockPost.mockResolvedValueOnce({});
      await incrementUsage('tenant-1', 'sms');
      expect(mockPost).toHaveBeenCalledWith('/entitlements/quota/increment', {
        counterKey: 'sms',
        incrementBy: 1,
      });
    });

    it('throws and logs when POST fails', async () => {
      mockPost.mockRejectedValueOnce(new Error('Server error'));
      await expect(incrementUsage('tenant-1', 'students')).rejects.toThrow('Server error');
    });
  });

  // ========== getCurrentUsage ==========
  describe('getCurrentUsage', () => {
    it('returns usage value from API', async () => {
      mockGet.mockResolvedValueOnce({ data: { usage: 42 } });
      const result = await getCurrentUsage('tenant-1', 'students');
      expect(result).toBe(42);
    });

    it('returns 0 when usage is missing', async () => {
      mockGet.mockResolvedValueOnce({ data: {} });
      const result = await getCurrentUsage('tenant-1', 'students');
      expect(result).toBe(0);
    });

    it('surfaces an API error instead of publishing measured zero', async () => {
      mockGet.mockRejectedValueOnce(new Error('Network error'));
      await expect(getCurrentUsage('tenant-1', 'students')).rejects.toThrow(
        'Network error',
      );
    });
  });

  // ========== checkAndIncrementQuota ==========
  describe('checkAndIncrementQuota', () => {
    it('increments usage when quota is allowed and returns allowed:true', async () => {
      const status = { allowed: true, unlimited: false, limit: 100, current: 10 };
      mockGet.mockResolvedValueOnce({ data: status }); // checkQuotaAvailable
      mockPost.mockResolvedValueOnce({});              // incrementUsage

      const result = await checkAndIncrementQuota('tenant-1', 'students');
      expect(result.allowed).toBe(true);
      expect(result.status).toEqual(status);
      expect(mockPost).toHaveBeenCalledTimes(1);
    });

    it('does NOT increment when quota is denied', async () => {
      const status = { allowed: false, unlimited: false, reason: 'Quota exceeded' };
      mockGet.mockResolvedValueOnce({ data: status });

      const result = await checkAndIncrementQuota('tenant-1', 'students');
      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('Quota exceeded');
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('passes reason from status through', async () => {
      mockGet.mockResolvedValueOnce({ data: { allowed: false, unlimited: false, reason: 'Limit hit' } });
      const result = await checkAndIncrementQuota('tenant-1', 'sms');
      expect(result.reason).toBe('Limit hit');
    });
  });
});
