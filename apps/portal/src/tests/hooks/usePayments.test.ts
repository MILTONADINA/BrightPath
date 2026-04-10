/**
 * Tests for usePayments hook
 * Exports: usePaymentPlans, useInstallments, useCreditNotes,
 *          useOverdueInstallments, usePaymentStats
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchPaymentPlans = vi.fn();
const mockFetchInstallments = vi.fn();
const mockFetchCreditNotes = vi.fn();
const mockFetchOverdueInstallments = vi.fn();
const mockFetchPaymentStats = vi.fn();

vi.mock('@/lib/api/financial', () => ({
  fetchPaymentPlans: (...args: unknown[]) => mockFetchPaymentPlans(...args),
  fetchInstallments: (...args: unknown[]) => mockFetchInstallments(...args),
  fetchCreditNotes: (...args: unknown[]) => mockFetchCreditNotes(...args),
  fetchOverdueInstallments: (...args: unknown[]) => mockFetchOverdueInstallments(...args),
  fetchPaymentStats: (...args: unknown[]) => mockFetchPaymentStats(...args),
}));

vi.mock('@/lib/production-logger', () => ({
  default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  usePaymentPlans,
  useInstallments,
  useCreditNotes,
  useOverdueInstallments,
  usePaymentStats,
} from '@/hooks/usePayments';

describe('usePayments hooks', () => {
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
  describe('usePaymentPlans', () => {
    it('fetches payment plans for a given studentId', async () => {
      const plans = [{ id: 'plan-1', student_id: 'student-1', total_amount: 30000 }];
      mockFetchPaymentPlans.mockResolvedValue(plans);

      const { result } = renderHook(() => usePaymentPlans('student-1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(plans);
      expect(mockFetchPaymentPlans).toHaveBeenCalledWith('student-1');
    });

    it('fetches all plans when no studentId is provided (enabled = true)', async () => {
      mockFetchPaymentPlans.mockResolvedValue([]);

      const { result } = renderHook(() => usePaymentPlans(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(mockFetchPaymentPlans).toHaveBeenCalledWith(undefined);
    });

    it('is disabled when studentId is an empty string', () => {
      mockFetchPaymentPlans.mockResolvedValue([]);

      const { result } = renderHook(() => usePaymentPlans(''), { wrapper });

      // enabled: !!studentId || studentId === undefined → false for ''
      expect(result.current.fetchStatus).toBe('idle');
    });

    it('returns error state on API failure', async () => {
      mockFetchPaymentPlans.mockRejectedValue(new Error('Fetch failed'));

      const { result } = renderHook(() => usePaymentPlans('student-1'), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.data).toBeUndefined();
    });
  });

  // ---------------------------------------------------------------------------
  describe('useInstallments', () => {
    it('fetches installments for a given planId', async () => {
      const installments = [{ id: 'inst-1', plan_id: 'plan-1', amount: 10000 }];
      mockFetchInstallments.mockResolvedValue(installments);

      const { result } = renderHook(() => useInstallments('plan-1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(installments);
      expect(mockFetchInstallments).toHaveBeenCalledWith('plan-1');
    });

    it('is disabled when planId is empty string', () => {
      const { result } = renderHook(() => useInstallments(''), { wrapper });

      expect(result.current.fetchStatus).toBe('idle');
      expect(mockFetchInstallments).not.toHaveBeenCalled();
    });

    it('returns error state on API failure', async () => {
      mockFetchInstallments.mockRejectedValue(new Error('Installments error'));

      const { result } = renderHook(() => useInstallments('plan-1'), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });

  // ---------------------------------------------------------------------------
  describe('useCreditNotes', () => {
    it('fetches credit notes for a given studentId', async () => {
      const notes = [{ id: 'cn-1', student_id: 'student-1', amount: 5000 }];
      mockFetchCreditNotes.mockResolvedValue(notes);

      const { result } = renderHook(() => useCreditNotes('student-1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(notes);
      expect(mockFetchCreditNotes).toHaveBeenCalledWith('student-1');
    });

    it('is disabled when studentId is empty', () => {
      const { result } = renderHook(() => useCreditNotes(''), { wrapper });

      expect(result.current.fetchStatus).toBe('idle');
      expect(mockFetchCreditNotes).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  describe('useOverdueInstallments', () => {
    it('fetches overdue installments unconditionally', async () => {
      const overdue = [{ id: 'inst-1', days_overdue: 30 }];
      mockFetchOverdueInstallments.mockResolvedValue(overdue);

      const { result } = renderHook(() => useOverdueInstallments(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(overdue);
      expect(mockFetchOverdueInstallments).toHaveBeenCalled();
    });

    it('returns error state on API failure', async () => {
      mockFetchOverdueInstallments.mockRejectedValue(new Error('Overdue error'));

      const { result } = renderHook(() => useOverdueInstallments(), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });

  // ---------------------------------------------------------------------------
  describe('usePaymentStats', () => {
    it('fetches payment stats without dates (uses 30-day default)', async () => {
      const stats = { totalCollected: 500000, pending: 50000 };
      mockFetchPaymentStats.mockResolvedValue(stats);

      const { result } = renderHook(() => usePaymentStats(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(stats);
      expect(mockFetchPaymentStats).toHaveBeenCalledWith(
        expect.any(Date),
        expect.any(Date)
      );
    });

    it('passes custom date range to the API', async () => {
      const start = new Date('2026-01-01');
      const end = new Date('2026-01-31');
      mockFetchPaymentStats.mockResolvedValue({});

      const { result } = renderHook(() => usePaymentStats(start, end), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(mockFetchPaymentStats).toHaveBeenCalledWith(start, end);
    });

    it('the default date range spans ~30 days', async () => {
      const beforeCall = Date.now();
      mockFetchPaymentStats.mockResolvedValue({});

      const { result } = renderHook(() => usePaymentStats(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      const [start, end] = mockFetchPaymentStats.mock.calls[0] as [Date, Date];
      const afterCall = Date.now();

      expect(end.getTime()).toBeGreaterThanOrEqual(beforeCall);
      expect(end.getTime()).toBeLessThanOrEqual(afterCall);
      expect(end.getTime() - start.getTime()).toBeCloseTo(30 * 24 * 60 * 60 * 1000, -3);
    });

    it('returns error state on API failure', async () => {
      mockFetchPaymentStats.mockRejectedValue(new Error('Stats error'));

      const { result } = renderHook(() => usePaymentStats(), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });
});
