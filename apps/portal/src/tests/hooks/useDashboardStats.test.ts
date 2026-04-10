import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/analytics', () => ({
  fetchDashboardStats: vi.fn().mockResolvedValue({ totalStudents: 50, totalStaff: 10 }),
  fetchRecentNotifications: vi.fn().mockResolvedValue([{ id: '1', message: 'Test' }]),
  fetchDashboardOverview: vi.fn().mockResolvedValue({}),
  fetchRecentAlerts: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

import { useDashboardStats, useRecentActivities } from '@/hooks/useDashboardStats';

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
