/**
 * Tests for usePlatformPerformance (J056, AC-J056-4): it reads the published
 * GET /platform/performance. A failed read is a failed query, never zeros, and
 * a figure the server did not measure stays null.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockGet = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import { usePlatformPerformance } from '@/hooks/usePlatformPerformance';

const body = {
  window_hours: 24,
  request_count: 4,
  error_count: 1,
  average_latency_ms: 25,
  hourly: [{ hour: '2026-12-31T12:00:00.000Z', request_count: 4, error_count: 1, average_latency_ms: 25 }],
  endpoints: [{ method: 'GET', route: '/api/v1/students/:id', request_count: 4, error_count: 1, average_latency_ms: 25, max_latency_ms: 50 }],
  endpoints_truncated: false,
};

describe('usePlatformPerformance', () => {
  let queryClient: QueryClient;
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  async function resolved() {
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    return result.current;
  }

  it('reads the published route and maps the stored figures', async () => {
    mockGet.mockResolvedValue({ data: body });
    const { data } = await resolved();
    expect(mockGet).toHaveBeenCalledExactlyOnceWith('/platform/performance');
    expect(data).toMatchObject({
      telemetryAvailable: true, totalRequests: 4, avgLatency: 25, avgErrorRate: 25, uptime: null, pageLoads: [],
    });
    expect(data!.endpoints).toEqual([
      { endpoint: 'GET /api/v1/students/:id', avg_latency_ms: 25, p95_latency_ms: null, p99_latency_ms: null, request_count: 4, error_rate: 25 },
    ]);
    expect(data!.hourlyData).toEqual([expect.objectContaining({ latency: 25, requests: 4, errors: 1 })]);
  });

  it('keeps an unmeasured figure null, not zero', async () => {
    mockGet.mockResolvedValue({ data: { ...body, request_count: 0, error_count: 0, average_latency_ms: null, hourly: [], endpoints: [] } });
    const { data } = await resolved();
    expect(data!.avgLatency).toBeNull();
    expect(data!.avgErrorRate).toBeNull();
    expect(data!.uptime).toBeNull();
  });

  it('keeps an unmeasured route figure null, not zero milliseconds or zero percent', async () => {
    mockGet.mockResolvedValue({ data: { ...body, endpoints: [{ ...body.endpoints[0], request_count: 0, error_count: 0, average_latency_ms: null }] } });
    const { data } = await resolved();
    expect(data!.endpoints[0]).toMatchObject({ avg_latency_ms: null, error_rate: null });
  });

  it('a failed or unrecognised read is a failure', async () => {
    mockGet.mockRejectedValue(new Error('down'));
    expect((await resolved()).isError).toBe(true);
    queryClient.clear();
    mockGet.mockResolvedValue({ data: null });
    expect((await resolved()).isError).toBe(true);
  });
});
