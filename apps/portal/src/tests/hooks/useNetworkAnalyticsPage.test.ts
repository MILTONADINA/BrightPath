import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 't1' },
  }),
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' } }),
}));

vi.mock('@/lib/api/owner', () => ({
  fetchOwnerContext: vi.fn().mockResolvedValue({
    organization_id: 'org1',
    organization_name: 'Test Network',
  }),
  fetchSchoolsDirectoryList: vi.fn().mockResolvedValue([
    { id: 's1', name: 'School A' },
    { id: 's2', name: 'School B' },
  ]),
  fetchSchoolComparison: vi.fn().mockResolvedValue([]),
  fetchAggregatedReport: vi.fn().mockResolvedValue({
    total_schools: 2,
    total_students: 300,
    total_staff: 40,
    total_revenue: '75000.00',
    avg_collection_rate: 85,
    avg_attendance_rate: 90,
    avg_gpa: 3.0,
    enrollment_trend: [],
    revenue_trend: [],
  }),
  fetchSharedResources: vi.fn().mockResolvedValue([]),
}));

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useNetworkAnalyticsPage } from '@/hooks/useNetworkAnalyticsPage';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useNetworkAnalyticsPage', () => {
  afterEach(() => vi.useRealTimers());

  it('returns expected shape', () => {
    const { result } = renderHook(() => useNetworkAnalyticsPage(), { wrapper });
    expect(result.current).toHaveProperty('dateRange');
    expect(result.current).toHaveProperty('setDateRange');
    expect(result.current).toHaveProperty('schools');
    expect(result.current).toHaveProperty('schoolComparison');
    expect(result.current).toHaveProperty('aggregatedReport');
    expect(result.current).toHaveProperty('sharedResources');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('dateRange has start and end', () => {
    vi.useFakeTimers();
    // Still Dec 31 in UTC, but already Jan 1 for the tenant.
    vi.setSystemTime(new Date('2025-12-31T12:30:00.000Z'));
    const { result } = renderHook(() => useNetworkAnalyticsPage(), { wrapper });
    expect(result.current.dateRange).toEqual({
      start: '2026-01-01',
      end: '2026-01-01',
    });
  });

  it('dateRange start is before end', () => {
    const { result } = renderHook(() => useNetworkAnalyticsPage(), { wrapper });
    const { start, end } = result.current.dateRange;
    expect(new Date(start).getTime()).toBeLessThanOrEqual(new Date(end).getTime());
  });

  it('setDateRange is a function', () => {
    const { result } = renderHook(() => useNetworkAnalyticsPage(), { wrapper });
    expect(typeof result.current.setDateRange).toBe('function');
  });

  it('loading flags are booleans', () => {
    const { result } = renderHook(() => useNetworkAnalyticsPage(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
    expect(typeof result.current.comparisonLoading).toBe('boolean');
    expect(typeof result.current.reportLoading).toBe('boolean');
    expect(typeof result.current.resourcesLoading).toBe('boolean');
  });
});
