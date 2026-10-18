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

// F0174: the canonical reconcile transition lives on the bursar API module
// (POST /finance/payments/:id/reconcile). Mock it separately from the generic
// PATCH so a test can prove WHICH transport the hook picked.
const mockReconcilePaymentApi = vi.fn();

vi.mock('@/lib/api/bursar', () => ({
  reconcilePayment: (...args: unknown[]) => mockReconcilePaymentApi(...args),
}));

import {
  useFinanceStats,
  useRecentInvoices,
  useRecentPayments,
  useReconcilePayment,
  usePayments,
  financeDateRange,
} from '@/hooks/useFinance';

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

  describe('useReconcilePayment', () => {
    // REGRESSION (F0174). Pre-fix the hook called the generic
    // PATCH /finance/payments/:id (Roles ADMIN,FINANCE) which 403s the bursar /
    // university_bursar staff this page is granted to, bypasses the pending-only
    // state guard, and has no compare-and-set so a late writer overwrites the
    // winning receipt. Distinct fixture values ('BURSAR-CANONICAL-RECEIPT') make
    // a wrong-transport pass impossible.
    it('reconciles through the canonical reconcile transition, never the generic payment PATCH', async () => {
      mockReconcilePaymentApi.mockResolvedValue({
        id: 'p1',
        status: 'completed',
        payment_reference: 'BURSAR-CANONICAL-RECEIPT',
      });
      mockUpdatePayment.mockResolvedValue({ id: 'p1', status: 'completed' });

      const { result } = renderHook(() => useReconcilePayment(), {
        wrapper: createWrapper(),
      });

      result.current.mutate({
        paymentId: 'p1',
        receiptNumber: 'BURSAR-CANONICAL-RECEIPT',
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockReconcilePaymentApi).toHaveBeenCalledTimes(1);
      expect(mockReconcilePaymentApi).toHaveBeenCalledWith(
        'p1',
        'BURSAR-CANONICAL-RECEIPT',
      );
      // The generic PATCH must not be used at all — it is the defect.
      expect(mockUpdatePayment).not.toHaveBeenCalled();
    });

    // PRESERVATION: the legitimate happy path still resolves with the server's
    // reconcile result (not a fabricated one) and reports success.
    it('returns the reconcile response and reports success', async () => {
      const serverResult = {
        id: 'p1',
        status: 'completed',
        payment_reference: 'BURSAR-CANONICAL-RECEIPT',
      };
      mockReconcilePaymentApi.mockResolvedValue(serverResult);

      const { result } = renderHook(() => useReconcilePayment(), {
        wrapper: createWrapper(),
      });

      result.current.mutate({
        paymentId: 'p1',
        receiptNumber: 'BURSAR-CANONICAL-RECEIPT',
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(serverResult);
    });

    // PRESERVATION: a server refusal (e.g. the pending-only state guard rejecting
    // a `processing` payment) must surface as an ERROR, never as a success.
    it('surfaces a rejected transition as an error, not a silent success', async () => {
      mockReconcilePaymentApi.mockRejectedValue(
        new Error("Payment with status 'processing' cannot be reconciled"),
      );

      const { result } = renderHook(() => useReconcilePayment(), {
        wrapper: createWrapper(),
      });

      result.current.mutate({
        paymentId: 'p9',
        receiptNumber: 'REC-PROCESSING',
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.error?.message).toContain('cannot be reconciled');
      expect(result.current.isSuccess).toBe(false);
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
