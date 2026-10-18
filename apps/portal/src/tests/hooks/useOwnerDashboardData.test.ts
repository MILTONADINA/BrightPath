/**
 * Tests for useOwnerDashboardData hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchOwnerContext = vi.fn();
const mockFetchNetworkStats = vi.fn();
const mockFetchNetworkSubscription = vi.fn();
const mockFetchDashboardSchools = vi.fn();
const mockFetchDashboardMetrics = vi.fn();

vi.mock('@/lib/api/owner', () => ({
  fetchOwnerContext: (...args: unknown[]) => mockFetchOwnerContext(...args),
  fetchNetworkStats: (...args: unknown[]) => mockFetchNetworkStats(...args),
  fetchNetworkSubscription: (...args: unknown[]) => mockFetchNetworkSubscription(...args),
  fetchDashboardSchools: (...args: unknown[]) => mockFetchDashboardSchools(...args),
  fetchDashboardMetrics: (...args: unknown[]) => mockFetchDashboardMetrics(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user-1', tenant_id: 'tenant-1' },
    user: { id: 'user-1' },
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));

import { useOwnerDashboardData } from '@/hooks/useOwnerDashboardData';

describe('useOwnerDashboardData', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  it('returns loading state initially', () => {
    mockFetchOwnerContext.mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useOwnerDashboardData(''), { wrapper });

    // Before owner context resolves, dependent queries haven't started
    expect(result.current.ownerContext).toBeUndefined();
  });

  it('loads owner context then dependent data', async () => {
    const ownerCtx = { organization_id: 'org-1', user_id: 'user-1' };
    const stats = { totalSchools: 3, totalStudents: 300, totalStaff: 50 };
    const subscription = { plan: 'pro', status: 'active' };
    const schools = [{ id: 'school-1', name: 'School A' }];
    const metrics = { enrollmentGrowth: 10 };

    mockFetchOwnerContext.mockResolvedValue(ownerCtx);
    mockFetchNetworkStats.mockResolvedValue(stats);
    mockFetchNetworkSubscription.mockResolvedValue(subscription);
    mockFetchDashboardSchools.mockResolvedValue(schools);
    mockFetchDashboardMetrics.mockResolvedValue(metrics);

    const { result } = renderHook(() => useOwnerDashboardData(''), { wrapper });

    await waitFor(() => expect(result.current.ownerContext).toEqual(ownerCtx));
    await waitFor(() => expect(result.current.networkStats).toEqual(stats));
    await waitFor(() => expect(result.current.subscription).toEqual(subscription));
    await waitFor(() => expect(result.current.schoolsList).toEqual(schools));
    await waitFor(() => expect(result.current.networkMetrics).toEqual(metrics));
  });

  it('passes searchQuery to fetchDashboardSchools', async () => {
    const ownerCtx = { organization_id: 'org-1', user_id: 'user-1' };
    mockFetchOwnerContext.mockResolvedValue(ownerCtx);
    mockFetchNetworkStats.mockResolvedValue({ totalSchools: 0, totalStudents: 0, totalStaff: 0 });
    mockFetchNetworkSubscription.mockResolvedValue(null);
    mockFetchDashboardSchools.mockResolvedValue([]);
    mockFetchDashboardMetrics.mockResolvedValue(null);

    const { result } = renderHook(() => useOwnerDashboardData('nairobi'), { wrapper });

    await waitFor(() => expect(result.current.schoolsList).toBeDefined());

    expect(mockFetchDashboardSchools).toHaveBeenCalledWith('nairobi');
  });

  // INV-TRUTH-001: this scenario previously asserted the hook's fabricated
  // { totalSchools: 0, totalStudents: 0, totalStaff: 0 }. That value was the
  // defect — an outage rendered as a network with nothing in it. The scenario
  // is kept; the expected outcome is now the honest one.
  it('surfaces an error instead of fabricating zero stats on network stats failure', async () => {
    const ownerCtx = { organization_id: 'org-1', user_id: 'user-1' };
    mockFetchOwnerContext.mockResolvedValue(ownerCtx);
    mockFetchNetworkStats.mockRejectedValue(new Error('stats failed'));
    mockFetchNetworkSubscription.mockResolvedValue(null);
    mockFetchDashboardSchools.mockResolvedValue([]);
    mockFetchDashboardMetrics.mockResolvedValue(null);

    const { result } = renderHook(() => useOwnerDashboardData(''), { wrapper });

    await waitFor(() => expect(result.current.statsError).toBeTruthy());

    expect(result.current.networkStats).toBeUndefined();
    expect(result.current.networkStats).not.toEqual({
      totalSchools: 0,
      totalStudents: 0,
      totalStaff: 0,
    });
    expect(result.current.retryStats).toBeTypeOf('function');
  });

  it('surfaces an error instead of a null context when the context read fails', async () => {
    mockFetchOwnerContext.mockRejectedValue(new Error('context failed'));

    const { result } = renderHook(() => useOwnerDashboardData(''), { wrapper });

    await waitFor(() => expect(result.current.contextError).toBeTruthy());
    // The dependent queries never ran; their absent data must be reported as
    // a failure rather than left to render as zeros.
    expect(result.current.statsError).toBeTruthy();
    expect(result.current.schoolsError).toBeTruthy();
    expect(result.current.ownerContext).toBeUndefined();
  });

  it('surfaces an error instead of an empty list when the schools read fails', async () => {
    mockFetchOwnerContext.mockResolvedValue({ organization_id: 'org-1', user_id: 'user-1' });
    mockFetchNetworkStats.mockResolvedValue({ totalSchools: 3, totalStudents: 9, totalStaff: 2 });
    mockFetchNetworkSubscription.mockResolvedValue(null);
    mockFetchDashboardSchools.mockRejectedValue(new Error('schools failed'));
    mockFetchDashboardMetrics.mockResolvedValue(null);

    const { result } = renderHook(() => useOwnerDashboardData(''), { wrapper });

    await waitFor(() => expect(result.current.schoolsError).toBeTruthy());
    expect(result.current.schoolsList).toBeUndefined();
  });

  it('exposes isLoading combining stats and schools loading states', async () => {
    const ownerCtx = { organization_id: 'org-1', user_id: 'user-1' };
    mockFetchOwnerContext.mockResolvedValue(ownerCtx);
    mockFetchNetworkStats.mockResolvedValue({ totalSchools: 0, totalStudents: 0, totalStaff: 0 });
    mockFetchNetworkSubscription.mockResolvedValue(null);
    mockFetchDashboardSchools.mockResolvedValue([]);
    mockFetchDashboardMetrics.mockResolvedValue(null);

    const { result } = renderHook(() => useOwnerDashboardData(''), { wrapper });

    // Wait until fully loaded
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(typeof result.current.isLoading).toBe('boolean');
  });
});
