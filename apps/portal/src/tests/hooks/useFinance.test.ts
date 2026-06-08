/**
 * Tests for useFinance hooks
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Mock dependencies
const mockProfile = {
  tenant_id: 'tenant-1',
  school_id: 'school-1',
};

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: mockProfile,
    roles: [{ role: 'admin' }],
    isLoading: false,
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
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
const mockFetchPayments = vi.fn();

vi.mock('@/lib/api/financial', () => ({
  updatePayment: (...args: unknown[]) => mockUpdatePayment(...args),
  fetchPayments: (...args: unknown[]) => mockFetchPayments(...args),
}));

vi.mock('date-fns', () => ({
  format: (_date: Date, fmt: string) => fmt === 'yyyy-MM-dd' ? '2026-01-01' : '2026-01-01',
  subDays: (_date: Date, _days: number) => new Date('2025-12-02'),
}));

import {
  useFinanceStats,
  useRecentInvoices,
  useRecentPayments,
  useReconcilePayment,
  usePayments,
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

      const { result } = renderHook(() => useFinanceStats(), { wrapper: createWrapper() });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(stats);
      expect(mockFetchFinanceSummary).toHaveBeenCalledWith('tenant-1', expect.any(String), expect.any(String));
    });
  });

  describe('useRecentInvoices', () => {
    it('fetches recent invoices with default limit', async () => {
      const invoices = [{ id: '1', invoice_number: 'INV-001' }];
      mockFetchRecentInvoices.mockResolvedValue(invoices);

      const { result } = renderHook(() => useRecentInvoices(), { wrapper: createWrapper() });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(invoices);
      expect(mockFetchRecentInvoices).toHaveBeenCalledWith('tenant-1', 10);
    });

    it('respects custom limit', async () => {
      mockFetchRecentInvoices.mockResolvedValue([]);

      const { result } = renderHook(() => useRecentInvoices(5), { wrapper: createWrapper() });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockFetchRecentInvoices).toHaveBeenCalledWith('tenant-1', 5);
    });
  });

  describe('useRecentPayments', () => {
    it('fetches recent payments', async () => {
      const payments = [{ id: '1', amount: 5000 }];
      mockFetchRecentPayments.mockResolvedValue(payments);

      const { result } = renderHook(() => useRecentPayments(), { wrapper: createWrapper() });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(payments);
      expect(mockFetchRecentPayments).toHaveBeenCalledWith('tenant-1', 10);
    });
  });

  describe('useReconcilePayment', () => {
    it('calls updatePayment with correct params', async () => {
      mockUpdatePayment.mockResolvedValue({ id: 'p1', status: 'completed' });

      const { result } = renderHook(() => useReconcilePayment(), { wrapper: createWrapper() });

      result.current.mutate({ paymentId: 'p1', receiptNumber: 'REC-001' });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockUpdatePayment).toHaveBeenCalledWith('p1', {
        payment_reference: 'REC-001',
        status: 'completed',
      });
    });
  });

  describe('usePayments', () => {
    it('fetches payments with options', async () => {
      mockFetchPayments.mockResolvedValue([{ id: '1' }]);

      const { result } = renderHook(
        () => usePayments({ status: 'pending', method: 'mpesa' }),
        { wrapper: createWrapper() }
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      // Backend payments-list endpoint reads @Query('method'); the hook maps
      // the `method` option to the `method` param name.
      expect(mockFetchPayments).toHaveBeenCalledWith({
        status: 'pending',
        method: 'mpesa',
      });
    });

    it('fetches payments without options', async () => {
      mockFetchPayments.mockResolvedValue([]);

      const { result } = renderHook(() => usePayments(), { wrapper: createWrapper() });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockFetchPayments).toHaveBeenCalledWith({});
    });
  });
});
