import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn().mockResolvedValue({ data: {} }),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/lib/api/analytics', () => ({
  fetchAdvancedAnalytics: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useAdvancedDashboardStats,
  useAttendancePatterns,
  usePerformanceTrends,
  useFeeCollectionAnalytics,
  useFeeCollection,
  useClassComparison,
  useStudentsAtRisk,
  useStudentEngagement,
  useAdvancedAnalytics,
  useClassPerformanceComparison,
} from '@/hooks/useAdvancedAnalytics';
import { backendApi } from '@/lib/backend-api';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAdvancedDashboardStats', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useAdvancedDashboardStats(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useAttendancePatterns', () => {
  it('returns query result without params', () => {
    const { result } = renderHook(() => useAttendancePatterns(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('accepts class, start, and end date params', () => {
    const { result } = renderHook(
      () => useAttendancePatterns('class1', '2026-01-01', '2026-03-31'),
      { wrapper }
    );
    expect(result.current).toBeDefined();
  });
});

describe('usePerformanceTrends', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => usePerformanceTrends('stu1', 'term1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useFeeCollectionAnalytics', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useFeeCollectionAnalytics(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('keeps unsafe-cent totals exact while deriving collection buckets', async () => {
    vi.mocked(backendApi.get)
      .mockResolvedValueOnce({
        data: {
          currency: 'KES',
          collection_rate: 100,
          total_invoiced: '90071992547409.91',
          total_collected: '90071992547409.81',
        },
      });

    const { result } = renderHook(() => useFeeCollectionAnalytics(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({
      totalInvoiced: '90071992547409.91',
      statusBreakdown: {
        paid: '90071992547409.81',
        pending: '0.10',
        overdue: null,
      },
    });
  });

  it('rejects malformed authoritative collection totals and rates instead of inventing zeros', async () => {
    vi.mocked(backendApi.get)
      .mockResolvedValueOnce({
        data: {
          currency: 'KES',
          collection_rate: 'bad',
          total_invoiced: 'bad',
          total_collected: '10.00',
        },
      });

    const { result } = renderHook(() => useFeeCollectionAnalytics(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toMatchObject({
      message: 'Fee collection response is incomplete or invalid',
    });
  });

  it.each([
    {
      label: 'collected exceeds invoiced',
      payload: {
        currency: 'KES',
        collection_rate: 100,
        total_invoiced: '100.00',
        total_collected: '150.00',
      },
    },
    {
      label: 'rate contradicts the exact totals',
      payload: {
        currency: 'KES',
        collection_rate: 90,
        total_invoiced: '100.00',
        total_collected: '80.00',
      },
    },
  ])('rejects an impossible authoritative snapshot: $label', async ({ payload }) => {
    vi.mocked(backendApi.get).mockResolvedValueOnce({ data: payload });

    const { result } = renderHook(() => useFeeCollectionAnalytics(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toMatchObject({
      message: 'Fee collection response is incomplete or invalid',
    });
  });

  it('does not combine a separately timed overdue cohort into the collection snapshot', async () => {
    vi.mocked(backendApi.get)
      .mockResolvedValueOnce({
        data: {
          currency: 'KES',
          collection_rate: 100,
          total_invoiced: '100.00',
          total_collected: '100.00',
        },
      })
      // This stale but individually valid response must remain unused until
      // the backend publishes a shared generation/cutoff contract.
      .mockResolvedValueOnce({ data: { currency: 'KES', total: '100.00' } });

    const callsBefore = vi.mocked(backendApi.get).mock.calls.length;
    const { result } = renderHook(() => useFeeCollectionAnalytics(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.statusBreakdown).toEqual({
      paid: '100.00',
      pending: '0.00',
      overdue: null,
    });
    expect(vi.mocked(backendApi.get).mock.calls.length - callsBefore).toBe(1);
  });
});

describe('useFeeCollection (alias)', () => {
  it('is the same as useFeeCollectionAnalytics', () => {
    expect(useFeeCollection).toBe(useFeeCollectionAnalytics);
  });
});

describe('useClassComparison', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useClassComparison(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useStudentsAtRisk', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useStudentsAtRisk(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useStudentEngagement', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useStudentEngagement(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useAdvancedAnalytics', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useAdvancedAnalytics(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useClassPerformanceComparison', () => {
  it('returns query result for a given academic year', () => {
    const { result } = renderHook(() => useClassPerformanceComparison('ay1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('omits the academic-year query parameter instead of substituting a school id', async () => {
    vi.mocked(backendApi.get).mockClear();
    const { result } = renderHook(() => useClassPerformanceComparison(''), { wrapper });
    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'));
    expect(backendApi.get).toHaveBeenCalledWith(
      '/analytics/advanced/class-performance',
    );
  });
});
