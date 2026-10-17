import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// R25-SWEEP: the hook now uses the REAL api-client function getDashboardStats()
// (GET /analytics/dashboard/stats). The previous mock fabricated a non-existent
// `fetchDashboardStats`, masking a runtime "is not a function" crash in production.
vi.mock('@/lib/api/analytics', () => ({
  getDashboardStats: vi.fn().mockResolvedValue({ totalStudents: 50, totalStaff: 10 }),
  fetchDashboardOverview: vi.fn().mockResolvedValue({}),
  fetchRecentAlerts: vi.fn().mockResolvedValue([]),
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

import { useDashboardStats, useRecentActivities } from '@/hooks/useDashboardStats';
import * as analyticsApi from '@/lib/api/analytics';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useDashboardStats', () => {
  it('useDashboardStats returns defined result', () => {
    const { result } = renderHook(() => useDashboardStats(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useDashboardStats has isLoading boolean', () => {
    const { result } = renderHook(() => useDashboardStats(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('useDashboardStats resolves data', async () => {
    const { result } = renderHook(() => useDashboardStats(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toBeDefined();
  });

  // R25-SWEEP regression: must call the REAL getDashboardStats() (no args — tenant
  // and school come from the JWT), not a phantom fetchDashboardStats(tenant, school).
  it('calls the real getDashboardStats() with no positional args', async () => {
    vi.mocked(analyticsApi.getDashboardStats).mockClear();
    const { result } = renderHook(() => useDashboardStats(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(analyticsApi.getDashboardStats).toHaveBeenCalledWith();
    expect(analyticsApi.getDashboardStats).not.toHaveBeenCalledWith('t1', 's1');
  });

  it('useRecentActivities returns defined result', () => {
    const { result } = renderHook(() => useRecentActivities(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useRecentActivities resolves to array', async () => {
    const { result } = renderHook(() => useRecentActivities(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.data)).toBe(true);
  });
});
