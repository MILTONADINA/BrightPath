import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/analytics', () => ({
  fetchDashboardOverview: vi.fn().mockResolvedValue({ totalStudents: 100, totalStaff: 20 }),
  fetchRecentAlerts: vi.fn().mockResolvedValue([]),
  fetchDashboardStats: vi.fn().mockResolvedValue({}),
  fetchRecentNotifications: vi.fn().mockResolvedValue([]),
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

vi.mock('@/lib/config', () => ({
  getConfig: () => ({
    polling: { dashboardRefetchMs: 30000 },
    database: { queryLimit: 10 },
  }),
}));

import { useDashboardOverview, useRecentAlerts } from '@/hooks/useDashboardData';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useDashboardData', () => {
  it('useDashboardOverview returns defined result', () => {
    const { result } = renderHook(() => useDashboardOverview(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useDashboardOverview has isLoading state', () => {
    const { result } = renderHook(() => useDashboardOverview(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('useRecentAlerts returns defined result', () => {
    const { result } = renderHook(() => useRecentAlerts(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useRecentAlerts resolves to array', async () => {
    const { result } = renderHook(() => useRecentAlerts(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.data)).toBe(true);
  });
});
