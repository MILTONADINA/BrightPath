/**
 * Tests for usePlatformDashboard hook
 * Exports: usePlatformMetrics, usePlatformTenantsList,
 *          usePaymentIssues, useQuotaBreaches
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchPlatformMetrics = vi.fn();
const mockFetchPlatformTenantsList = vi.fn();
const mockFetchPaymentIssues = vi.fn();
const mockFetchQuotaBreaches = vi.fn();

vi.mock('@/lib/api/platform', () => ({
  fetchPlatformMetrics: (...args: unknown[]) => mockFetchPlatformMetrics(...args),
  fetchPlatformTenantsList: (...args: unknown[]) => mockFetchPlatformTenantsList(...args),
  fetchPaymentIssues: (...args: unknown[]) => mockFetchPaymentIssues(...args),
  fetchQuotaBreaches: (...args: unknown[]) => mockFetchQuotaBreaches(...args),
}));

vi.mock('@/lib/production-logger', () => ({
  default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  usePlatformMetrics,
  usePlatformTenantsList,
  usePaymentIssues,
  useQuotaBreaches,
} from '@/hooks/usePlatformDashboard';

describe('usePlatformDashboard hooks', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  // ---------------------------------------------------------------------------
  describe('usePlatformMetrics', () => {
    it('fetches platform metrics', async () => {
      const metrics = {
        total_tenants: 150,
        active_tenants: 140,
        total_students: 4_000,
        total_staff: 500,
        total_revenue: '90071992547409.91',
        total_revenue_currency: 'KES',
        total_revenue_by_currency: [
          { currency: 'KES', revenue: '90071992547409.91' },
        ],
        total_revenue_unconverted_currencies: [],
        mrr: '85000.00',
        arr: '1020000.00',
        churn_rate: 0.02,
        growth_rate: null,
      };
      mockFetchPlatformMetrics.mockResolvedValue(metrics);

      const { result } = renderHook(() => usePlatformMetrics(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(metrics);
      expect(mockFetchPlatformMetrics).toHaveBeenCalled();
    });

    it('is in loading state initially', () => {
      mockFetchPlatformMetrics.mockReturnValue(new Promise(() => {}));

      const { result } = renderHook(() => usePlatformMetrics(), { wrapper });

      expect(result.current.isLoading).toBe(true);
    });

    it('returns error state on API failure', async () => {
      mockFetchPlatformMetrics.mockRejectedValue(new Error('Metrics error'));

      const { result } = renderHook(() => usePlatformMetrics(), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.data).toBeUndefined();
    });
  });

  // ---------------------------------------------------------------------------
  describe('usePlatformTenantsList', () => {
    const tenants = [
      { id: 't-1', name: 'School A', status: 'active' },
      { id: 't-2', name: 'School B', status: 'inactive' },
    ];

    it('fetches tenants list without search query', async () => {
      mockFetchPlatformTenantsList.mockResolvedValue(tenants);

      const { result } = renderHook(() => usePlatformTenantsList(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(tenants);
      expect(mockFetchPlatformTenantsList).toHaveBeenCalledWith(undefined);
    });

    it('passes search query to the API', async () => {
      mockFetchPlatformTenantsList.mockResolvedValue([tenants[0]]);

      const { result } = renderHook(
        () => usePlatformTenantsList('School A'),
        { wrapper }
      );

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(mockFetchPlatformTenantsList).toHaveBeenCalledWith('School A');
      expect(result.current.data).toHaveLength(1);
    });

    it('uses different cache keys for different search queries', async () => {
      mockFetchPlatformTenantsList.mockResolvedValue([]);

      const { result: r1 } = renderHook(
        () => usePlatformTenantsList('alpha'),
        { wrapper }
      );
      const { result: r2 } = renderHook(
        () => usePlatformTenantsList('beta'),
        { wrapper }
      );

      await waitFor(() => expect(r1.current.isLoading).toBe(false));
      await waitFor(() => expect(r2.current.isLoading).toBe(false));

      expect(mockFetchPlatformTenantsList).toHaveBeenCalledTimes(2);
    });

    it('returns error state on failure', async () => {
      mockFetchPlatformTenantsList.mockRejectedValue(new Error('Tenant fetch error'));

      const { result } = renderHook(() => usePlatformTenantsList(), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });

  // ---------------------------------------------------------------------------
  describe('usePaymentIssues', () => {
    it('fetches payment issues list', async () => {
      const issues = [
        { tenant_id: 't-1', tenant_name: 'School A', issue_type: 'overdue', amount: '5000.00', currency: 'KES', due_date: '2026-08-01' },
        { tenant_id: 't-2', tenant_name: 'School B', issue_type: 'failed', amount: '2500.00', currency: 'USD', due_date: '2026-08-02' },
      ];
      mockFetchPaymentIssues.mockResolvedValue(issues);

      const { result } = renderHook(() => usePaymentIssues(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(issues);
      expect(mockFetchPaymentIssues).toHaveBeenCalled();
    });

    it('returns error state on API failure', async () => {
      mockFetchPaymentIssues.mockRejectedValue(new Error('Payment issues error'));

      const { result } = renderHook(() => usePaymentIssues(), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });

  // ---------------------------------------------------------------------------
  describe('useQuotaBreaches', () => {
    it('fetches quota breaches', async () => {
      const breaches = [
        { tenant_id: 't-1', resource: 'students', limit: 500, current: 520 },
      ];
      mockFetchQuotaBreaches.mockResolvedValue(breaches);

      const { result } = renderHook(() => useQuotaBreaches(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(breaches);
    });

    it('returns empty array when there are no breaches', async () => {
      mockFetchQuotaBreaches.mockResolvedValue([]);

      const { result } = renderHook(() => useQuotaBreaches(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual([]);
    });

    it('returns error state on API failure', async () => {
      mockFetchQuotaBreaches.mockRejectedValue(new Error('Quota error'));

      const { result } = renderHook(() => useQuotaBreaches(), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });
});
