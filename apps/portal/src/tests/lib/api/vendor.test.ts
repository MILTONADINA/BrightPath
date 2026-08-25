/**
 * Tests for vendor.ts API service layer
 *
 * Mocks backendApi and tests vendorService methods.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backendApi';
import { vendorService } from '@/lib/api/vendor';

const mockGet = vi.mocked(backendApi.get);

describe('Vendor API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // fetchVendorMetrics
  // ============================================================================

  describe('fetchVendorMetrics', () => {
    it('maps the backend snake_case response to camelCase SubscriptionMetrics', async () => {
      // Real backend GET /platform/metrics shape (snake_case)
      const backendResponse = {
        total_tenants: 120,
        active_tenants: 110,
        total_students: 4000,
        total_staff: 500,
        total_revenue: 5000000,
        mrr: 450000,
        arr: 5400000,
        churn_rate: 0.02,
        growth_rate: 0.08,
      };
      mockGet.mockResolvedValue({ data: backendResponse });

      const result = await vendorService.fetchVendorMetrics();
      expect(mockGet).toHaveBeenCalledWith('/platform/metrics');
      expect(result).toEqual({
        totalTenants: 120,
        activeTenants: 110,
        totalRevenue: 5000000,
        monthlyRecurringRevenue: 450000,
        churnRate: 0.02,
        growthRate: 0.08,
      });
    });

    it('keeps unmeasured churn and growth unavailable when the backend omits them', async () => {
      mockGet.mockResolvedValue({ data: {} });

      const result = await vendorService.fetchVendorMetrics();
      expect(result).toEqual({
        totalTenants: 0,
        activeTenants: 0,
        totalRevenue: 0,
        monthlyRecurringRevenue: 0,
        churnRate: null,
        growthRate: null,
      });
    });

    it('preserves an explicit zero growth rate', async () => {
      mockGet.mockResolvedValue({
        data: {
          total_tenants: 50,
          active_tenants: 45,
          total_revenue: 200000,
          mrr: 20000,
          churn_rate: 0.1,
          growth_rate: 0,
        },
      });

      const result = await vendorService.fetchVendorMetrics();
      expect(result.growthRate).toBe(0);
      expect(result.churnRate).toBe(0.1);
    });

    it('propagates API errors', async () => {
      mockGet.mockRejectedValue(new Error('Unauthorized — platform admin only'));
      await expect(vendorService.fetchVendorMetrics()).rejects.toThrow('Unauthorized');
    });
  });
});
