/**
 * INV-SEC-076: the platform operator's dashboard is built only from
 * control-plane reads. GET /platform/dashboard/metrics is closed to every role
 * (feature 37 FR-002: its revenue sums schools' fee payments), so requesting it
 * turned the whole dashboard into "Failed to load dashboard" on staging.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const api = vi.hoisted(() => ({
  fetchPlatformDashboardMetrics: vi.fn(),
  fetchPlatformDashboardTenants: vi.fn(),
  fetchPlatformPaymentIssues: vi.fn(),
  fetchQuotaBreaches: vi.fn(),
  fetchSystemHealth: vi.fn(),
}));
vi.mock('@/lib/api/platform', () => api);

import { usePlatformDashboardData } from '@/hooks/usePlatformDashboardData';

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('INV-SEC-076 operator dashboard reads control-plane data only', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.fetchPlatformDashboardMetrics.mockRejectedValue(Object.assign(new Error('Forbidden'), { status: 403 }));
    api.fetchPlatformDashboardTenants.mockResolvedValue([
      { id: 't1', name: 'Synthetic School', type: 'school', subscription_plan: null, student_count: 0, status: 'active', created_date: '2026-11-19' },
    ]);
    api.fetchPlatformPaymentIssues.mockResolvedValue({ count: 0, tenants: [] });
    api.fetchQuotaBreaches.mockResolvedValue([]);
    api.fetchSystemHealth.mockResolvedValue({ database: 'healthy', storage: 'healthy', functions: 'healthy', lastChecked: '2026-11-19T00:00:00Z' });
  });

  it('never requests the closed metrics route', async () => {
    const { result } = renderHook(() => usePlatformDashboardData(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await waitFor(() => expect(api.fetchSystemHealth).toHaveBeenCalled());
    expect(api.fetchPlatformDashboardMetrics).not.toHaveBeenCalled();
  });

  it('loads from the tenant registry with no critical error', async () => {
    const { result } = renderHook(() => usePlatformDashboardData(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.criticalError).toBeNull();
    expect(result.current.tenantsList).toHaveLength(1);
    expect(result.current).not.toHaveProperty('platformMetrics');
  });
});
