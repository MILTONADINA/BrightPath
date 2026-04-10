/**
 * Tests for usePaymentAnalytics hooks (hooks/queries/usePaymentAnalytics.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/financial', () => ({
  getPaymentAnalytics: vi.fn().mockResolvedValue({ total: 5000, count: 25 }),
  getRevenueByMonth: vi.fn().mockResolvedValue([{ month: 'Jan', revenue: 10000 }]),
  getOutstandingBalances: vi.fn().mockResolvedValue([{ studentId: 's1', balance: 500 }]),
  getPaymentMethodBreakdown: vi.fn().mockResolvedValue([{ method: 'mpesa', count: 15 }]),
  getCollectionRateTrends: vi.fn().mockResolvedValue([{ month: 'Jan', rate: 0.85 }]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  usePaymentAnalytics,
  useRevenueByMonth,
  useOutstandingBalances,
  usePaymentMethodBreakdown,
  useCollectionRateTrends,
} from '@/hooks/queries/usePaymentAnalytics';

import * as financialApi from '@/lib/api/financial';

describe('usePaymentAnalytics hooks', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false, gcTime: 0 },
      },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  describe('usePaymentAnalytics', () => {
    it('fetches payment analytics without date range', async () => {
      const { result } = renderHook(() => usePaymentAnalytics(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ total: 5000, count: 25 });
      expect(financialApi.getPaymentAnalytics).toHaveBeenCalledWith(undefined, undefined);
    });

    it('fetches payment analytics with date range', async () => {
      const { result } = renderHook(
        () => usePaymentAnalytics('2026-01-01', '2026-03-31'),
        { wrapper }
      );
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(financialApi.getPaymentAnalytics).toHaveBeenCalledWith('2026-01-01', '2026-03-31');
    });
  });

  describe('useRevenueByMonth', () => {
    it('fetches revenue by month for current year when no year given', async () => {
      const { result } = renderHook(() => useRevenueByMonth(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ month: 'Jan', revenue: 10000 }]);
      expect(financialApi.getRevenueByMonth).toHaveBeenCalledWith(new Date().getFullYear());
    });

    it('fetches revenue by month for a specific year', async () => {
      const { result } = renderHook(() => useRevenueByMonth(2025), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(financialApi.getRevenueByMonth).toHaveBeenCalledWith(2025);
    });
  });

  describe('useOutstandingBalances', () => {
    it('fetches outstanding balances', async () => {
      const { result } = renderHook(() => useOutstandingBalances(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ studentId: 's1', balance: 500 }]);
      expect(financialApi.getOutstandingBalances).toHaveBeenCalled();
    });
  });

  describe('usePaymentMethodBreakdown', () => {
    it('fetches payment method breakdown', async () => {
      const { result } = renderHook(() => usePaymentMethodBreakdown(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ method: 'mpesa', count: 15 }]);
    });
  });

  describe('useCollectionRateTrends', () => {
    it('fetches collection rate trends with default months', async () => {
      const { result } = renderHook(() => useCollectionRateTrends(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(financialApi.getCollectionRateTrends).toHaveBeenCalledWith(12);
    });

    it('fetches with custom month count', async () => {
      const { result } = renderHook(() => useCollectionRateTrends(6), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(financialApi.getCollectionRateTrends).toHaveBeenCalledWith(6);
    });
  });
});
