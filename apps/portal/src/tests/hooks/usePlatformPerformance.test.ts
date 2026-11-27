/**
 * Tests for usePlatformPerformance hook.
 *
 * The hook now consumes the REAL backend endpoint GET /platform/performance
 * (via backendApi). It no longer fabricates latency/request numbers — when the
 * telemetry endpoint is absent (404/501) it degrades to an honest empty state
 * (empty series, uptime null) rather than inventing metrics. These tests mock
 * the API module and assert the hook faithfully consumes both real data and the
 * degraded empty case, and that it preserves the ["platform-performance"] key.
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

// The hook fetches GET /platform/performance through backendApi.
const mockGet = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import { usePlatformPerformance } from '@/hooks/usePlatformPerformance';

// Representative payload as the backend telemetry endpoint would return it.
const realPayload = {
  hourlyData: Array.from({ length: 24 }, (_, i) => ({
    time: `${i}:00`,
    latency: 100 + i,
    requests: 1000 + i,
    errors: i,
  })),
  endpoints: [
    {
      endpoint: '/api/auth/login',
      avg_latency_ms: 80,
      p95_latency_ms: 120,
      p99_latency_ms: 200,
      request_count: 5000,
      error_rate: 0.5,
    },
    {
      endpoint: '/api/students',
      avg_latency_ms: 60,
      p95_latency_ms: 90,
      p99_latency_ms: 150,
      request_count: 3000,
      error_rate: 0.2,
    },
  ],
  pageLoads: [
    {
      page: '/dashboard',
      avg_load_ms: 800,
      first_contentful_paint: 400,
      time_to_interactive: 1200,
    },
  ],
  avgLatency: 70,
  totalRequests: 8000,
  avgErrorRate: 0.35,
  uptime: 99.95,
};

const httpError = (status: number) =>
  Object.assign(new Error('http'), {
    response: { status },
  });

describe('usePlatformPerformance', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: realPayload });
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  it('calls the real GET /platform/performance endpoint and resolves', async () => {
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockGet).toHaveBeenCalledWith('/platform/performance');
    expect(result.current.isSuccess).toBe(true);
    expect(result.current.data).toBeDefined();
  });

  it('surfaces the backend hourlyData series', async () => {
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

  it('surfaces the backend endpoints array with the expected shape', async () => {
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

  it('preserves the endpoint names the backend reports', async () => {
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

  it('surfaces the backend pageLoads array with the expected shape', async () => {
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

  it('surfaces the aggregate metrics the backend reports', async () => {
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const { avgLatency, totalRequests, avgErrorRate, uptime } = result.current.data!;
    expect(avgLatency).toBe(realPayload.avgLatency);
    expect(totalRequests).toBe(realPayload.totalRequests);
    expect(avgErrorRate).toBe(realPayload.avgErrorRate);
    expect(uptime).toBe(realPayload.uptime);
  });

  it('degrades to an honest empty state (uptime null) when telemetry is absent (404)', async () => {
    mockGet.mockRejectedValueOnce(httpError(404));
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const data = result.current.data!;
    // No fabricated metrics: empty series and null uptime, not 99.95.
    expect(data.hourlyData).toHaveLength(0);
    expect(data.endpoints).toHaveLength(0);
    expect(data.pageLoads).toHaveLength(0);
    expect(data.telemetryAvailable).toBe(false);
    expect(data.totalRequests).toBeNull();
    expect(data.avgLatency).toBeNull();
    expect(data.avgErrorRate).toBeNull();
    expect(data.uptime).toBeNull();
  });

  it('degrades to an honest empty state when telemetry is not implemented (501)', async () => {
    mockGet.mockRejectedValueOnce(httpError(501));
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.isSuccess).toBe(true);
    expect(result.current.data!.endpoints).toHaveLength(0);
  });

  it('uses the query key ["platform-performance"]', async () => {
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const cached = queryClient.getQueryData(['platform-performance']);
    expect(cached).toBeDefined();
  });
});
