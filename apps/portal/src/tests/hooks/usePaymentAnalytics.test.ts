/**
 * Tests for usePaymentAnalytics hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchPaymentAnalytics = vi.fn();

vi.mock('@/lib/api/financial', () => ({
  fetchPaymentAnalytics: (...args: unknown[]) => mockFetchPaymentAnalytics(...args),
}));

import { usePaymentAnalytics } from '@/hooks/usePaymentAnalytics';

describe('usePaymentAnalytics', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  it('fetches payment analytics with no window when no dates are given', async () => {
    const mockMetrics = {
      totalRevenue: 500000,
      totalTransactions: 120,
      successRate: 0.94,
      gatewayBreakdown: [],
      trends: [],
    };
    mockFetchPaymentAnalytics.mockResolvedValue(mockMetrics);

    const { result } = renderHook(() => usePaymentAnalytics(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(mockMetrics);
    // Omitting the range means ALL TIME. The hook used to substitute a silent
    // 30-day default, which was harmless only because the fetcher discarded
    // both arguments; now that the window is real, inventing one would change
    // /finance/analytics from all-time to last-30-days without anyone asking.
    expect(mockFetchPaymentAnalytics).toHaveBeenCalledWith(undefined, undefined);
  });

  it('passes custom date range to the API', async () => {
    const startDate = new Date('2024-01-01');
    const endDate = new Date('2024-01-31');
    mockFetchPaymentAnalytics.mockResolvedValue({ totalRevenue: 0, totalTransactions: 0 });

    const { result } = renderHook(
      () => usePaymentAnalytics(startDate, endDate, 'Africa/Nairobi'),
      { wrapper }
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockFetchPaymentAnalytics).toHaveBeenCalledWith(startDate, endDate, 'Africa/Nairobi');
  });

  it('REGRESSION: forwards the caller window verbatim, inventing nothing', async () => {
    mockFetchPaymentAnalytics.mockResolvedValue({});

    const from = new Date('2026-03-01T00:00:00');
    renderHook(() => usePaymentAnalytics(from, undefined, 'Africa/Nairobi'), { wrapper });

    await waitFor(() =>
      expect(mockFetchPaymentAnalytics).toHaveBeenCalledWith(from, undefined, 'Africa/Nairobi'),
    );
  });

  it('handles API error gracefully', async () => {
    mockFetchPaymentAnalytics.mockRejectedValue(new Error('Analytics unavailable'));

    const { result } = renderHook(() => usePaymentAnalytics(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toBeTruthy();
  });

  it('uses a 5-minute stale time (data stays fresh)', async () => {
    // Verify the query runs only once for the same key within stale period
    mockFetchPaymentAnalytics.mockResolvedValue({ totalRevenue: 100 });

    const startDate = new Date('2024-06-01');
    const endDate = new Date('2024-06-30');

    const { result: r1 } = renderHook(() => usePaymentAnalytics(startDate, endDate, 'Africa/Nairobi'), {
      wrapper,
    });
    const { result: r2 } = renderHook(() => usePaymentAnalytics(startDate, endDate, 'Africa/Nairobi'), {
      wrapper,
    });

    await waitFor(() => expect(r1.current.isLoading).toBe(false));
    await waitFor(() => expect(r2.current.isLoading).toBe(false));

    // Both hooks share the same cache entry — API called once
    expect(mockFetchPaymentAnalytics).toHaveBeenCalledTimes(1);
  });
});
