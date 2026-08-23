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
