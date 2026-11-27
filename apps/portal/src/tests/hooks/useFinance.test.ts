/**
 * Tests for useFinance hooks
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Mock dependencies
const mockProfile = {
  id: 'user-1',
  tenant_id: 'tenant-1',
  school_id: 'school-1',
};

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: mockProfile,
    roles: [{ role: 'admin' }],
    user: { id: 'user-1' },
    isLoading: false,
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({
    locale: { timezone: 'Pacific/Kiritimati' },
    isLoading: false,
  }),
}));

const mockFetchFinanceSummary = vi.fn();
const mockFetchRecentInvoices = vi.fn();
const mockFetchRecentPayments = vi.fn();

vi.mock('@/lib/api/finance', () => ({
  fetchFinanceSummary: (...args: unknown[]) => mockFetchFinanceSummary(...args),
  fetchRecentInvoices: (...args: unknown[]) => mockFetchRecentInvoices(...args),
  fetchRecentPayments: (...args: unknown[]) => mockFetchRecentPayments(...args),
}));

const mockUpdatePayment = vi.fn();
const mockFetchPaymentsPage = vi.fn();

vi.mock('@/lib/api/financial', () => ({
  updatePayment: (...args: unknown[]) => mockUpdatePayment(...args),
  fetchPaymentsPage: (...args: unknown[]) => mockFetchPaymentsPage(...args),
}));

import {
  useFinanceStats,
  useRecentInvoices,
  useRecentPayments,
  usePayments,
  financeDateRange,
} from '@/hooks/useFinance';
import * as useFinanceModule from '@/hooks/useFinance';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
}

describe('useFinance hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  describe('useFinanceStats', () => {
    it('fetches finance stats when tenantId is available', async () => {
      const stats = { totalRevenue: 100000, totalExpenses: 50000 };
      mockFetchFinanceSummary.mockResolvedValue(stats);

      const { result } = renderHook(() => useFinanceStats(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(stats);
      expect(mockFetchFinanceSummary).toHaveBeenCalledWith(
        'tenant-1',
        expect.any(String),
        expect.any(String),
      );
    });

    it('anchors DATE-backed finance ranges on the tenant day (INV-TIME-001)', () => {
      expect(
        financeDateRange(
          'Pacific/Kiritimati',
          new Date('2026-08-21T12:30:00.000Z'),
        ),
      ).toEqual({ startDate: '2026-07-23', endDate: '2026-08-22' });
    });
  });

  describe('useRecentInvoices', () => {
    it('fetches recent invoices with default limit', async () => {
      const invoices = [{ id: '1', invoice_number: 'INV-001' }];
      mockFetchRecentInvoices.mockResolvedValue(invoices);

      const { result } = renderHook(() => useRecentInvoices(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(invoices);
      expect(mockFetchRecentInvoices).toHaveBeenCalledWith('tenant-1', 10);
    });

    it('respects custom limit', async () => {
      mockFetchRecentInvoices.mockResolvedValue([]);

      const { result } = renderHook(() => useRecentInvoices(5), {
        wrapper: createWrapper(),
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockFetchRecentInvoices).toHaveBeenCalledWith('tenant-1', 5);
    });
  });

  describe('useRecentPayments', () => {
    it('fetches recent payments', async () => {
      const payments = [{ id: '1', amount: 5000 }];
      mockFetchRecentPayments.mockResolvedValue(payments);

      const { result } = renderHook(() => useRecentPayments(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(payments);
      expect(mockFetchRecentPayments).toHaveBeenCalledWith('tenant-1', 10);
    });
  });

  describe('useReconcilePayment (removed)', () => {
    // FR-028 R6: POST /finance/payments/:id/reconcile is DISABLE-SPEC (provider
    // reconciliation is list C disabled, BP-PAYMENT-RECONCILE-001), so the
    // portal write hook is gone. Re-adding a reconcile mutation — which would
    // reach a route the backend refuses — must fail this spec.
    it('exports no reconcile mutation from the finance hooks', () => {
      expect('useReconcilePayment' in useFinanceModule).toBe(false);
      expect(mockUpdatePayment).not.toHaveBeenCalled();
    });
  });

  describe('usePayments', () => {
    it('fetches payments with options', async () => {
      mockFetchPaymentsPage.mockResolvedValue({
        data: [{ id: '1' }],
        meta: { hasMore: false, nextCursor: null },
      });

      const { result } = renderHook(
        () => usePayments({ status: 'pending', method: 'mpesa' }),
        { wrapper: createWrapper() },
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      // Backend payments-list endpoint reads @Query('method'); the hook maps
      // the `method` option to the `method` param name.
      expect(mockFetchPaymentsPage).toHaveBeenCalledWith({
        status: 'pending',
        method: 'mpesa',
        limit: 100,
        after: undefined,
      });
    });

    it('fetches payments without options', async () => {
      mockFetchPaymentsPage.mockResolvedValue({
        data: [],
        meta: { hasMore: false, nextCursor: null },
      });

      const { result } = renderHook(() => usePayments(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockFetchPaymentsPage).toHaveBeenCalledWith({
        status: undefined,
        method: undefined,
        limit: 100,
        after: undefined,
      });
    });

    it('quarantines a 409 continuation and restarts the general payment list', async () => {
      const conflict = Object.assign(new Error('payment generation changed'), {
        response: { status: 409 },
      });
      mockFetchPaymentsPage
        .mockResolvedValueOnce({
          data: [{ id: 'pay-generation-a' }],
          meta: {
            total: 2,
            limit: 100,
            generation: 'a'.repeat(32),
            hasMore: true,
            nextCursor: 'stale-payment-cursor',
          },
        })
        .mockRejectedValueOnce(conflict)
        .mockResolvedValueOnce({
          data: [{ id: 'pay-generation-b' }],
          meta: {
            total: 1,
            limit: 100,
            generation: 'b'.repeat(32),
            hasMore: false,
            nextCursor: null,
          },
        });

      const { result } = renderHook(() => usePayments(), {
        wrapper: createWrapper(),
      });
      await waitFor(() => expect(result.current.data).toEqual([{ id: 'pay-generation-a' }]));

      await act(async () => {
        await result.current.fetchNextPage();
      });
      await waitFor(() => expect(result.current.snapshotConflict).toBe(true));
      expect(result.current.data).toEqual([]);

      await act(async () => {
        await result.current.restartFromFirstPage();
      });
      await waitFor(() => expect(result.current.data).toEqual([{ id: 'pay-generation-b' }]));
      expect(mockFetchPaymentsPage).toHaveBeenNthCalledWith(3, {
        status: undefined,
        method: undefined,
        limit: 100,
        after: undefined,
      });
    });
  });
});
