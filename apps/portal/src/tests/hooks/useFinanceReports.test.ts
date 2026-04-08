/**
 * Tests for useFinanceReports hooks
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchUnreconciledPayments = vi.fn();
const mockFetchUnreconciledInvoices = vi.fn();
const mockFetchReconciliationHistory = vi.fn();
const mockFetchFinanceSummary = vi.fn();
const mockFetchPaymentsByMethod = vi.fn();
const mockFetchFeeCollectionByGrade = vi.fn();

vi.mock('@/lib/api/finance', () => ({
  fetchUnreconciledPayments: (...args: unknown[]) => mockFetchUnreconciledPayments(...args),
  fetchUnreconciledInvoices: (...args: unknown[]) => mockFetchUnreconciledInvoices(...args),
  fetchReconciliationHistory: (...args: unknown[]) => mockFetchReconciliationHistory(...args),
  fetchFinanceSummary: (...args: unknown[]) => mockFetchFinanceSummary(...args),
  fetchPaymentsByMethod: (...args: unknown[]) => mockFetchPaymentsByMethod(...args),
  fetchFeeCollectionByGrade: (...args: unknown[]) => mockFetchFeeCollectionByGrade(...args),
}));

import {
  useUnreconciledPayments,
  useUnreconciledInvoices,
  useReconciliationHistory,
  useFinanceSummary,
  usePaymentsByMethod,
  useFeeCollectionByGrade,
} from '@/hooks/useFinanceReports';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
}

describe('useFinanceReports hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('useUnreconciledPayments', () => {
    it('fetches unreconciled payments when tenantId is provided', async () => {
      const payments = [{ id: '1', amount: 5000 }];
      mockFetchUnreconciledPayments.mockResolvedValue(payments);

      const { result } = renderHook(() => useUnreconciledPayments('tenant-1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(payments);
    });

    it('does not fetch when tenantId is undefined', () => {
      const { result } = renderHook(() => useUnreconciledPayments(undefined), { wrapper: createWrapper() });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useUnreconciledInvoices', () => {
    it('fetches unreconciled invoices', async () => {
      const invoices = [{ id: '1', invoice_number: 'INV-001' }];
      mockFetchUnreconciledInvoices.mockResolvedValue(invoices);

      const { result } = renderHook(() => useUnreconciledInvoices('tenant-1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(invoices);
    });

    it('is disabled when tenantId is undefined', () => {
      const { result } = renderHook(() => useUnreconciledInvoices(undefined), { wrapper: createWrapper() });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useReconciliationHistory', () => {
    it('fetches reconciliation history with default limit', async () => {
      const history = [{ id: '1', action: 'reconcile' }];
      mockFetchReconciliationHistory.mockResolvedValue(history);

      const { result } = renderHook(() => useReconciliationHistory('tenant-1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockFetchReconciliationHistory).toHaveBeenCalledWith('tenant-1', 50);
    });

    it('accepts custom limit', async () => {
      mockFetchReconciliationHistory.mockResolvedValue([]);

      const { result } = renderHook(() => useReconciliationHistory('tenant-1', 20), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockFetchReconciliationHistory).toHaveBeenCalledWith('tenant-1', 20);
    });
  });

  describe('useFinanceSummary', () => {
    it('fetches finance summary with date range', async () => {
      const summary = { totalRevenue: 100000 };
      mockFetchFinanceSummary.mockResolvedValue(summary);

      const { result } = renderHook(
        () => useFinanceSummary('tenant-1', '2026-01-01', '2026-01-31'),
        { wrapper: createWrapper() }
      );
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockFetchFinanceSummary).toHaveBeenCalledWith('tenant-1', '2026-01-01', '2026-01-31');
    });

    it('is disabled without required params', () => {
      const { result } = renderHook(
        () => useFinanceSummary(undefined, '', ''),
        { wrapper: createWrapper() }
      );
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('usePaymentsByMethod', () => {
    it('fetches payments grouped by method', async () => {
      const data = [{ method: 'mpesa', total: 50000 }];
      mockFetchPaymentsByMethod.mockResolvedValue(data);

      const { result } = renderHook(
        () => usePaymentsByMethod('tenant-1', '2026-01-01', '2026-01-31'),
        { wrapper: createWrapper() }
      );
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(data);
    });
  });

  describe('useFeeCollectionByGrade', () => {
    it('fetches fee collection by grade', async () => {
      const data = [{ grade: 'Grade 1', collected: 80000 }];
      mockFetchFeeCollectionByGrade.mockResolvedValue(data);

      const { result } = renderHook(() => useFeeCollectionByGrade('tenant-1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(data);
    });

    it('is disabled without tenantId', () => {
      const { result } = renderHook(() => useFeeCollectionByGrade(undefined), { wrapper: createWrapper() });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });
});
