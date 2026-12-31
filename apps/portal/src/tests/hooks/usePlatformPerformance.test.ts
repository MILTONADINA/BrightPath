/**
 * Tests for usePlatformPerformance hook.
 *
 * No approved platform telemetry producer exists, so the hook sends no request
 * and degrades to an honest empty state (empty series, null aggregates): it
 * never invents metrics and never shows unavailable as a measured zero. It
 * keeps the ["platform-performance"] key.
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

  async function resolved() {
    const { result } = renderHook(() => usePlatformPerformance(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    return result.current;
  }

  it('resolves without calling any backend route', async () => {
    const query = await resolved();
    expect(query.isSuccess).toBe(true);
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('degrades to an honest empty state: telemetry unavailable, with a reason', async () => {
    const { data } = await resolved();
    expect(data!.telemetryAvailable).toBe(false);
    expect(data!.unavailableReason).toMatch(/not available/i);
  });

  it('fabricates no hourly, endpoint or page-load series', async () => {
    const { data } = await resolved();
    expect(data!.hourlyData).toHaveLength(0);
    expect(data!.endpoints).toHaveLength(0);
    expect(data!.pageLoads).toHaveLength(0);
  });

  it('reports no aggregate as measured: each is null, not zero or 99.95', async () => {
    const { data } = await resolved();
    expect(data!.totalRequests).toBeNull();
    expect(data!.avgLatency).toBeNull();
    expect(data!.avgErrorRate).toBeNull();
    expect(data!.uptime).toBeNull();
  });

  it('uses the query key ["platform-performance"]', async () => {
    await resolved();
    expect(queryClient.getQueryData(['platform-performance'])).toBeDefined();
  });
});
