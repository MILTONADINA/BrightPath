/**
 * Tests for usePayments hook
 * Exports: usePaymentPlans, useCreditNotes, useApplyCreditNote
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchPaymentPlans = vi.fn();
const mockFetchCreditNotes = vi.fn();

vi.mock('@/lib/api/financial', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/financial')>();
  return {
    ...actual,
    fetchPaymentPlans: (...args: unknown[]) => mockFetchPaymentPlans(...args),
    fetchCreditNotes: (...args: unknown[]) => mockFetchCreditNotes(...args),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: {
      id: 'user-1',
      tenant_id: 'tenant-1',
      organization_id: 'organization-1',
      status: 'active',
    },
    roles: [{ role: 'finance' }],
    user: { id: 'user-1' },
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  usePaymentPlans,
  useCreditNotes,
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
  describe('useCreditNotes', () => {
    it('fetches credit notes for a given studentId', async () => {
      const notes = [{ id: 'cn-1', student_id: 'student-1', amount: 5000 }];
      mockFetchCreditNotes.mockResolvedValue({
        data: notes,
        meta: {
          total: 1,
          limit: 25,
          hasMore: false,
          nextCursor: null,
          generation: 'a'.repeat(32),
        },
      });

      const { result } = renderHook(() => useCreditNotes('student-1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(notes);
      expect(mockFetchCreditNotes).toHaveBeenCalledWith('student-1', { limit: 25 });
    });

    it('keeps 25 loaded credits through a continuation failure and reaches credit 26 on retry', async () => {
      const first = Array.from({ length: 25 }, (_, index) => ({
        id: `cn-${index + 1}`,
        student_id: 'student-1',
        amount: '1.00',
      }));
      const firstPage = {
        data: first,
        meta: {
          total: 26,
          limit: 25,
          hasMore: true,
          nextCursor: 'credit-cursor-26',
          generation: 'b'.repeat(32),
        },
      };
      const finalPage = {
        data: [{ id: 'cn-26', student_id: 'student-1', amount: '1.00' }],
        meta: {
          total: 26,
          limit: 25,
          hasMore: false,
          nextCursor: null,
          generation: 'b'.repeat(32),
        },
      };
      mockFetchCreditNotes
        .mockResolvedValueOnce(firstPage)
        .mockRejectedValueOnce(new Error('continuation unavailable'))
        .mockResolvedValueOnce(finalPage);

      const { result } = renderHook(() => useCreditNotes('student-1'), { wrapper });
      await waitFor(() => expect(result.current.data).toHaveLength(25));

      await act(async () => { await result.current.fetchNextPage(); });
      await waitFor(() => expect(result.current.loadMoreError).toBeInstanceOf(Error));
      expect(result.current.data).toHaveLength(25);
      expect(result.current.isError).toBe(false);

      await act(async () => { await result.current.fetchNextPage(); });
      await waitFor(() => expect(result.current.data).toHaveLength(26));
      expect(result.current.data?.slice(-1)[0]?.id).toBe('cn-26');
      expect(mockFetchCreditNotes).toHaveBeenLastCalledWith('student-1', {
        limit: 25,
        after: 'credit-cursor-26',
      });
    });

    it('is disabled when studentId is empty', () => {
      const { result } = renderHook(() => useCreditNotes(''), { wrapper });

      expect(result.current.fetchStatus).toBe('idle');
      expect(mockFetchCreditNotes).not.toHaveBeenCalled();
    });

    it('preserves a first-page credit failure as an initial error', async () => {
      mockFetchCreditNotes.mockRejectedValue(new Error('credit service unavailable'));
      const { result } = renderHook(() => useCreditNotes('student-1'), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.data).toBeUndefined();
      expect(result.current.error).toBeInstanceOf(Error);
      expect(result.current.loadMoreError).toBeNull();
    });

    it('quarantines a generation conflict and restarts credit notes at page one', async () => {
      const first = [{ id: 'cn-generation-a', student_id: 'student-1', amount: '1.00' }];
      const refreshed = [{ id: 'cn-generation-b', student_id: 'student-1', amount: '2.00' }];
      const conflict = Object.assign(new Error('snapshot changed'), {
        response: { status: 409 },
      });
      mockFetchCreditNotes
        .mockResolvedValueOnce({
          data: first,
          meta: {
            total: 2,
            limit: 25,
            hasMore: true,
            nextCursor: 'stale-credit-cursor',
            generation: 'c'.repeat(32),
          },
        })
        .mockRejectedValueOnce(conflict)
        .mockResolvedValueOnce({
          data: refreshed,
          meta: {
            total: 1,
            limit: 25,
            hasMore: false,
            nextCursor: null,
            generation: 'd'.repeat(32),
          },
        });

      const { result } = renderHook(() => useCreditNotes('student-1'), { wrapper });
      await waitFor(() => expect(result.current.data).toEqual(first));

      await act(async () => { await result.current.fetchNextPage(); });
      await waitFor(() => expect(result.current.snapshotConflict).toBe(true));
      expect(result.current.data).toBeUndefined();

      await act(async () => { await result.current.restartFromFirstPage(); });
      await waitFor(() => expect(result.current.data).toEqual(refreshed));
      expect(mockFetchCreditNotes).toHaveBeenNthCalledWith(3, 'student-1', {
        limit: 25,
      });
    });
  });

});
