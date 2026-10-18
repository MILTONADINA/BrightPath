/**
 * Tests for usePerformanceMetrics hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchPerformanceMetrics = vi.fn();
const mockRecordPerformanceMetric = vi.fn();

vi.mock('@/lib/api/analytics', () => ({
  fetchPerformanceMetrics: (...args: unknown[]) => mockFetchPerformanceMetrics(...args),
  recordPerformanceMetric: (...args: unknown[]) => mockRecordPerformanceMetric(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user-1', tenant_id: 'tenant-1' },
    user: { id: 'user-1' },
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/production-logger', () => ({
  default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { usePerformanceMetrics } from '@/hooks/usePerformanceMetrics';

describe('usePerformanceMetrics', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  it('fetches performance metrics without a tenantId filter', async () => {
    const metrics = [
      { id: 'm-1', metric_name: 'page_load', value: 850, created_at: '2026-01-01' },
    ];
    mockFetchPerformanceMetrics.mockResolvedValue(metrics);

    const { result } = renderHook(() => usePerformanceMetrics(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.metrics).toEqual(metrics);
    expect(mockFetchPerformanceMetrics).toHaveBeenCalledWith(undefined);
  });

  it('fetches performance metrics with a tenantId filter', async () => {
    mockFetchPerformanceMetrics.mockResolvedValue([]);

    const { result } = renderHook(() => usePerformanceMetrics('tenant-1'), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockFetchPerformanceMetrics).toHaveBeenCalledWith('tenant-1');
  });

  it('exposes isLoading=true while the query is in flight', () => {
    mockFetchPerformanceMetrics.mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => usePerformanceMetrics(), { wrapper });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.metrics).toBeUndefined();
  });

  it('exposes recordMetric function', () => {
    mockFetchPerformanceMetrics.mockResolvedValue([]);

    const { result } = renderHook(() => usePerformanceMetrics(), { wrapper });

    expect(typeof result.current.recordMetric).toBe('function');
  });

  it('recordMetric calls the API and invalidates the query on success', async () => {
    mockFetchPerformanceMetrics.mockResolvedValue([]);
    mockRecordPerformanceMetric.mockResolvedValue({ id: 'm-new' });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    const { result } = renderHook(() => usePerformanceMetrics(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      result.current.recordMetric({
        page_route: '/teacher/dashboard',
        metric_name: 'api_latency',
        value: 120,
        tenant_id: 'tenant-1',
      });
    });

    await waitFor(() => expect(mockRecordPerformanceMetric).toHaveBeenCalled());

    expect(mockRecordPerformanceMetric).toHaveBeenCalledWith(
      expect.objectContaining({ metric_name: 'api_latency', value: 120 })
    );
    expect(invalidateSpy).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: ['performance-metrics'] })
    );
  });

  it('recordMetric checks permissions before writing', async () => {
    mockFetchPerformanceMetrics.mockResolvedValue([]);
    mockRecordPerformanceMetric.mockResolvedValue({ id: 'm-new' });
    const { requirePermission } = await import('@/lib/authorization/checkPermissions');

    const { result } = renderHook(() => usePerformanceMetrics(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      result.current.recordMetric({
        page_route: '/teacher/dashboard',
        metric_name: 'test_metric',
        value: 1,
        tenant_id: 'tenant-1',
      });
    });

    await waitFor(() => expect(requirePermission).toHaveBeenCalled());

    expect(requirePermission).toHaveBeenCalledWith(
      'user-1',
      'create',
      'performance_metrics'
    );
  });

  it('logs an audit event after recording a metric', async () => {
    mockFetchPerformanceMetrics.mockResolvedValue([]);
    mockRecordPerformanceMetric.mockResolvedValue({ id: 'm-new' });
    const { logAuditEvent } = await import('@/lib/audit/auditLogger');

    const { result } = renderHook(() => usePerformanceMetrics(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      result.current.recordMetric({
        page_route: '/teacher/dashboard',
        metric_name: 'error_rate',
        value: 0.5,
        tenant_id: 'tenant-1',
      });
    });

    await waitFor(() => expect(logAuditEvent).toHaveBeenCalled());

    expect(logAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'performance_metric.recorded',
        entityType: 'performance_metric',
      })
    );
  });
});
