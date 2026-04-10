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
    it('returns subscription metrics from platform API', async () => {
      const metrics = {
        totalTenants: 120,
        activeTenants: 110,
        totalRevenue: 5000000,
        monthlyRecurringRevenue: 450000,
        churnRate: 0.02,
        growthRate: 0.08,
        planBreakdown: [
          { plan: 'starter', count: 50, revenue: 100000 },
          { plan: 'professional', count: 40, revenue: 200000 },
          { plan: 'enterprise', count: 20, revenue: 150000 },
        ],
        revenueByMonth: [
          { month: '2026-01', revenue: 400000 },
          { month: '2026-02', revenue: 420000 },
          { month: '2026-03', revenue: 450000 },
        ],
      };
      mockGet.mockResolvedValue({ data: metrics });

      const result = await vendorService.fetchVendorMetrics();
      expect(mockGet).toHaveBeenCalledWith('/platform/metrics');
      expect(result.totalTenants).toBe(120);
      expect(result.activeTenants).toBe(110);
      expect(result.monthlyRecurringRevenue).toBe(450000);
    });

    it('returns plan breakdown with correct structure', async () => {
      const metrics = {
        totalTenants: 10,
        activeTenants: 8,
        totalRevenue: 100000,
        monthlyRecurringRevenue: 10000,
        churnRate: 0.05,
        growthRate: 0.1,
        planBreakdown: [{ plan: 'starter', count: 10, revenue: 100000 }],
        revenueByMonth: [],
      };
      mockGet.mockResolvedValue({ data: metrics });

      const result = await vendorService.fetchVendorMetrics();
      expect(result.planBreakdown).toHaveLength(1);
      expect(result.planBreakdown[0].plan).toBe('starter');
      expect(result.planBreakdown[0].revenue).toBe(100000);
    });

    it('returns revenue by month', async () => {
      const metrics = {
        totalTenants: 5,
        activeTenants: 5,
        totalRevenue: 50000,
        monthlyRecurringRevenue: 5000,
        churnRate: 0.0,
        growthRate: 0.05,
        planBreakdown: [],
        revenueByMonth: [
          { month: '2026-01', revenue: 4000 },
          { month: '2026-02', revenue: 5000 },
        ],
      };
      mockGet.mockResolvedValue({ data: metrics });

      const result = await vendorService.fetchVendorMetrics();
      expect(result.revenueByMonth).toHaveLength(2);
      expect(result.revenueByMonth[1].month).toBe('2026-02');
    });

    it('handles zero growth rate', async () => {
      const metrics = {
        totalTenants: 50,
        activeTenants: 45,
        totalRevenue: 200000,
        monthlyRecurringRevenue: 20000,
        churnRate: 0.1,
        growthRate: 0.0,
        planBreakdown: [],
        revenueByMonth: [],
      };
      mockGet.mockResolvedValue({ data: metrics });

      const result = await vendorService.fetchVendorMetrics();
      expect(result.growthRate).toBe(0.0);
      expect(result.churnRate).toBe(0.1);
    });

    it('propagates API errors', async () => {
      mockGet.mockRejectedValue(new Error('Unauthorized — platform admin only'));
      await expect(vendorService.fetchVendorMetrics()).rejects.toThrow('Unauthorized');
    });
  });
});
