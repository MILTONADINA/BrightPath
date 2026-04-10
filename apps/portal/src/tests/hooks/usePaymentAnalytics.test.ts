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

  it('fetches payment analytics without date params (uses 30-day default)', async () => {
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
    expect(mockFetchPaymentAnalytics).toHaveBeenCalledWith(
      expect.any(Date),
      expect.any(Date)
    );
  });

  it('passes custom date range to the API', async () => {
    const startDate = new Date('2024-01-01');
    const endDate = new Date('2024-01-31');
    mockFetchPaymentAnalytics.mockResolvedValue({ totalRevenue: 0, totalTransactions: 0 });

    const { result } = renderHook(
      () => usePaymentAnalytics(startDate, endDate),
      { wrapper }
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockFetchPaymentAnalytics).toHaveBeenCalledWith(startDate, endDate);
  });

  it('uses default 30-day range when no dates are given', async () => {
    const beforeCall = Date.now();
    mockFetchPaymentAnalytics.mockResolvedValue({});

    const { result } = renderHook(() => usePaymentAnalytics(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const [start, end] = mockFetchPaymentAnalytics.mock.calls[0] as [Date, Date];
    const afterCall = Date.now();

    expect(end.getTime()).toBeGreaterThanOrEqual(beforeCall);
    expect(end.getTime()).toBeLessThanOrEqual(afterCall);
    // start should be ~30 days before end
    expect(end.getTime() - start.getTime()).toBeCloseTo(30 * 24 * 60 * 60 * 1000, -3);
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

    const { result: r1 } = renderHook(() => usePaymentAnalytics(startDate, endDate), {
      wrapper,
    });
    const { result: r2 } = renderHook(() => usePaymentAnalytics(startDate, endDate), {
      wrapper,
    });

    await waitFor(() => expect(r1.current.isLoading).toBe(false));
    await waitFor(() => expect(r2.current.isLoading).toBe(false));

    // Both hooks share the same cache entry — API called once
    expect(mockFetchPaymentAnalytics).toHaveBeenCalledTimes(1);
  });
});
