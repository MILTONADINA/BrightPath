/**
 * Tests for financial.ts — Analytics, Revenue Trends, MRR, Collection Rate,
 * Subscription Invoices, Plan Instances, Tenants
 *
 * Covers subscription analytics functions not tested elsewhere.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import {
  fetchMonthlyRevenueTrend,
  fetchMRR,
  fetchAvgInvoice,
  fetchCollectionRate,
  fetchSubscriptionInvoices,
  fetchPaymentMethodDistribution,
  fetchAllPlanInstances,
  fetchAllTenants,
} from '@/lib/api/financial';

describe('Financial API — Subscription Analytics', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('fetchMonthlyRevenueTrend', () => {
    it('calls GET /finance/analytics/monthly-revenue', async () => {
      const trend = [
        { month: '2026-01', currency: 'KES', revenue: '50000.00', invoice_count: 90, paid_count: 100 },
        { month: '2026-02', currency: 'KES', revenue: '55000.00', invoice_count: 100, paid_count: 110 },
      ];
      mockGet.mockResolvedValue({ data: trend });

      const result = await fetchMonthlyRevenueTrend();
      expect(mockGet).toHaveBeenCalledWith('/finance/analytics/monthly-revenue');
      expect(result).toHaveLength(2);
      expect(result[0].month).toBe('2026-01');
      expect(result[0].revenue).toBe('50000.00');
    });

    it('returns empty array when no data', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const result = await fetchMonthlyRevenueTrend();
      expect(result).toEqual([]);
    });
  });

  describe('fetchMRR', () => {
    it('calls GET /finance/analytics/mrr', async () => {
      const mrr = { currency: 'KES', current_mrr: '15000.00', previous_mrr: '12000.00', growth_percentage: 25 };
      mockGet.mockResolvedValue({ data: mrr });

      const result = await fetchMRR();
      expect(mockGet).toHaveBeenCalledWith('/finance/analytics/mrr');
      expect(result.current_mrr).toBe('15000.00');
      expect(result.growth_percentage).toBe(25);
    });
  });

  describe('fetchAvgInvoice', () => {
    it('calls GET /finance/analytics/avg-invoice', async () => {
      const avg = { currency: 'KES', average_amount: '5000.00', median_amount: '4500.00', total_invoices: 200 };
      mockGet.mockResolvedValue({ data: avg });

      const result = await fetchAvgInvoice();
      expect(mockGet).toHaveBeenCalledWith('/finance/analytics/avg-invoice');
      expect(result.average_amount).toBe('5000.00');
      expect(result.total_invoices).toBe(200);
    });
  });

  describe('fetchCollectionRate', () => {
    it('calls GET /finance/analytics/collection-rate', async () => {
      const rate = { currency: 'KES', collection_rate: 85.5, total_invoiced: '100000.00', total_collected: '85500.00' };
      mockGet.mockResolvedValue({ data: rate });

      const result = await fetchCollectionRate();
      expect(mockGet).toHaveBeenCalledWith('/finance/analytics/collection-rate');
      expect(result.collection_rate).toBe(85.5);
      expect(result.total_invoiced).toBe('100000.00');
      expect(result.total_collected).toBe('85500.00');
    });
  });

  describe('fetchSubscriptionInvoices', () => {
    it('calls the authoritative subscription-invoice page', async () => {
      const invoices = [
        { id: 'si1', tenant_id: 't1', amount: '5000.00', status: 'paid', due_date: '2026-03-01' },
        { id: 'si2', tenant_id: 't2', amount: '7500.00', status: 'pending', due_date: '2026-04-01' },
      ];
      mockGet.mockResolvedValue({
        data: {
          data: invoices,
          meta: { total: 2, limit: 100, hasMore: false, nextCursor: null },
        },
      });

      const result = await fetchSubscriptionInvoices();
      expect(mockGet).toHaveBeenCalledWith('/finance/subscription-invoices/page', {
        params: { limit: 100 },
      });
      expect(result).toHaveLength(2);
      expect(result[0].status).toBe('paid');
      expect(result[1].status).toBe('pending');
    });
  });

  describe('fetchPaymentMethodDistribution', () => {
    it('calls GET /finance/analytics/payment-methods', async () => {
      const distribution = [
        { method: 'mpesa', currency: 'KES', count: 150, total_amount: '750000.00', percentage: 50 },
        { method: 'bank_transfer', currency: 'KES', count: 50, total_amount: '500000.00', percentage: 33.33 },
        { method: 'card', currency: 'KES', count: 50, total_amount: '250000.00', percentage: 16.67 },
      ];
      mockGet.mockResolvedValue({ data: distribution });

      const result = await fetchPaymentMethodDistribution();
      expect(mockGet).toHaveBeenCalledWith('/finance/analytics/payment-methods');
      expect(result).toHaveLength(3);
      expect(result[0].method).toBe('mpesa');
      expect(result[0].percentage).toBe(50);
    });
  });

  describe('fetchAllPlanInstances', () => {
    it('calls GET /finance/plan-instances', async () => {
      const instances = [
        { id: 'pi1', tenant_id: 't1', plan_name: 'Pro', status: 'active' },
        { id: 'pi2', tenant_id: 't2', plan_name: 'Starter', status: 'expired' },
      ];
      mockGet.mockResolvedValue({
        data: {
          data: instances,
          meta: { total: 2, page: 1, limit: 100, hasMore: false },
        },
      });

      const result = await fetchAllPlanInstances();
      expect(mockGet).toHaveBeenCalledWith('/finance/platform/plan-instances', {
        params: { page: 1, limit: 100 },
      });
      expect(result).toHaveLength(2);
      expect(result[0].plan_name).toBe('Pro');
      expect(result[1].status).toBe('expired');
    });
  });

  describe('fetchAllTenants', () => {
    it('calls GET /finance/tenants', async () => {
      const tenants = [
        { id: 't1', name: 'School A', status: 'active', created_at: '2025-01-01' },
        { id: 't2', name: 'School B', status: 'suspended', created_at: '2025-06-01' },
      ];
      mockGet.mockResolvedValue({
        data: {
          data: tenants,
          meta: { total: 2, page: 1, limit: 100, hasMore: false },
        },
      });

      const result = await fetchAllTenants();
      expect(mockGet).toHaveBeenCalledWith('/finance/tenants', {
        params: { page: 1, limit: 100 },
      });
      expect(result).toHaveLength(2);
      expect(result[0].name).toBe('School A');
      expect(result[1].status).toBe('suspended');
    });

    it('returns empty array for no tenants', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [],
          meta: { total: 0, page: 1, limit: 100, hasMore: false },
        },
      });
      const result = await fetchAllTenants();
      expect(result).toEqual([]);
    });

    it('exhausts every authoritative tenant page for churn denominators', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: {
            data: Array.from({ length: 100 }, (_, index) => ({
              id: `t-${index}`,
              name: `Tenant ${index}`,
            })),
            meta: { total: 150, page: 1, limit: 100, hasMore: true },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: Array.from({ length: 50 }, (_, index) => ({
              id: `t-${index + 100}`,
              name: `Tenant ${index + 100}`,
            })),
            meta: { total: 150, page: 2, limit: 100, hasMore: false },
          },
        });
      await expect(fetchAllTenants()).resolves.toHaveLength(150);
      expect(mockGet).toHaveBeenNthCalledWith(2, '/finance/tenants', {
        params: { page: 2, limit: 100 },
      });
    });
  });
});
