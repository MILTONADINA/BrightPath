/**
 * Tests for usePlatformPerformance hook
 * The hook returns simulated performance data (no external API),
 * so tests focus on data shape, derived statistics, and value ranges.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

vi.mock('@/lib/production-logger', () => ({
  default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('date-fns', async (importOriginal) => {
  const actual = await importOriginal<typeof import('date-fns')>();
  return {
    ...actual,
    subHours: actual.subHours,
    format: actual.format,
  };
});

import { usePlatformPerformance } from '@/hooks/usePlatformPerformance';

describe('usePlatformPerformance', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  it('resolves successfully and returns data', async () => {
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.isSuccess).toBe(true);
    expect(result.current.data).toBeDefined();
  });

  it('hourlyData has exactly 24 entries (one per hour)', async () => {
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { hourlyData } = result.current.data!;
    expect(hourlyData).toHaveLength(24);
  });

  it('hourlyData entries have time, latency, requests, and errors fields', async () => {
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { hourlyData } = result.current.data!;
    hourlyData.forEach((entry) => {
      expect(entry).toHaveProperty('time');
      expect(entry).toHaveProperty('latency');
      expect(entry).toHaveProperty('requests');
      expect(entry).toHaveProperty('errors');
      expect(typeof entry.latency).toBe('number');
      expect(typeof entry.requests).toBe('number');
      expect(typeof entry.errors).toBe('number');
    });
  });

  it('endpoints array is non-empty and has the expected shape', async () => {
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { endpoints } = result.current.data!;
    expect(endpoints.length).toBeGreaterThan(0);

    const first = endpoints[0];
    expect(first).toHaveProperty('endpoint');
    expect(first).toHaveProperty('avg_latency_ms');
    expect(first).toHaveProperty('p95_latency_ms');
    expect(first).toHaveProperty('p99_latency_ms');
    expect(first).toHaveProperty('request_count');
    expect(first).toHaveProperty('error_rate');
  });

  it('endpoints include /api/auth/login', async () => {
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { endpoints } = result.current.data!;
    const authEndpoint = endpoints.find((e) => e.endpoint === '/api/auth/login');
    expect(authEndpoint).toBeDefined();
  });

  it('p95 latency is always >= avg latency for all endpoints', async () => {
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { endpoints } = result.current.data!;
    endpoints.forEach((e) => {
      expect(e.p95_latency_ms).toBeGreaterThanOrEqual(e.avg_latency_ms);
    });
  });

  it('p99 latency is always >= p95 latency for all endpoints', async () => {
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { endpoints } = result.current.data!;
    endpoints.forEach((e) => {
      expect(e.p99_latency_ms).toBeGreaterThanOrEqual(e.p95_latency_ms);
    });
  });

  it('pageLoads array is non-empty and has the expected shape', async () => {
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { pageLoads } = result.current.data!;
    expect(pageLoads.length).toBeGreaterThan(0);

    const first = pageLoads[0];
    expect(first).toHaveProperty('page');
    expect(first).toHaveProperty('avg_load_ms');
    expect(first).toHaveProperty('first_contentful_paint');
    expect(first).toHaveProperty('time_to_interactive');
  });

  it('avgLatency is computed as the mean of endpoint avg_latency_ms values', async () => {
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { endpoints, avgLatency } = result.current.data!;
    const expected =
      endpoints.reduce((sum, e) => sum + e.avg_latency_ms, 0) / endpoints.length;
    expect(avgLatency).toBeCloseTo(expected, 5);
  });

  it('totalRequests is the sum of all endpoint request_counts', async () => {
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { endpoints, totalRequests } = result.current.data!;
    const expected = endpoints.reduce((sum, e) => sum + e.request_count, 0);
    expect(totalRequests).toBe(expected);
  });

  it('avgErrorRate is computed as the mean of endpoint error_rate values', async () => {
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { endpoints, avgErrorRate } = result.current.data!;
    const expected =
      endpoints.reduce((sum, e) => sum + e.error_rate, 0) / endpoints.length;
    expect(avgErrorRate).toBeCloseTo(expected, 5);
  });

  it('uptime is 99.95', async () => {
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data!.uptime).toBe(99.95);
  });

  it('uses the query key ["platform-performance"]', async () => {
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const cached = queryClient.getQueryData(['platform-performance']);
    expect(cached).toBeDefined();
  });
});
