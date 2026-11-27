/**
 * Tests for usePlatformDashboardData hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchPlatformDashboardMetrics = vi.fn();
const mockFetchPlatformDashboardTenants = vi.fn();
const mockFetchPlatformPaymentIssues = vi.fn();
const mockFetchQuotaBreaches = vi.fn();
const mockFetchSystemHealth = vi.fn();

vi.mock('@/lib/api/platform', () => ({
  fetchPlatformDashboardMetrics: (...args: unknown[]) => mockFetchPlatformDashboardMetrics(...args),
  fetchPlatformDashboardTenants: (...args: unknown[]) => mockFetchPlatformDashboardTenants(...args),
  fetchPlatformPaymentIssues: (...args: unknown[]) => mockFetchPlatformPaymentIssues(...args),
  fetchQuotaBreaches: (...args: unknown[]) => mockFetchQuotaBreaches(...args),
  fetchSystemHealth: (...args: unknown[]) => mockFetchSystemHealth(...args),
}));

vi.mock('@/lib/production-logger', () => ({
  default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { usePlatformDashboardData } from '@/hooks/usePlatformDashboardData';

const sampleMetrics = {
  totalTenants: 200,
  activeSubscriptions: 185,
  totalActiveUsers: 300,
  totalStudentsManaged: 4_000,
  revenueThisMonth: '120000.00',
  revenueCurrency: 'KES',
  revenueByCurrency: [{ currency: 'KES', revenue: '120000.00' }],
  revenueMixedCurrency: false,
  revenueUnconvertedCurrencies: [],
};

const sampleTenantsRaw = [
  {
    id: 't-1',
    name: 'Green Valley School',
    type: 'primary',
    subscription_plan: 'pro',
    student_count: 350,
    status: 'active',
    created_date: '2024-01-15',
  },
  {
    id: 't-2',
    name: 'Sunrise Academy',
    type: 'secondary',
    subscription_plan: 'starter',
    student_count: 180,
    status: 'active',
    created_date: '2024-03-20',
  },
];

const samplePaymentIssues = {
  count: 1,
  tenants: [{ tenant_id: 't-3', status: 'past_due', current_period_end: '2026-08-01' }],
};

const sampleQuotaBreaches = [{
  tenant_id: 'quota-tenant-91', tenant_name: 'Quota School', counter_key: 'students',
  current_value: 731, limit_value: 700,
}];

const sampleSystemHealth = {
  database: 'healthy', storage: 'healthy', functions: 'healthy',
  lastChecked: '2026-08-14T12:34:56.000Z',
};

describe('usePlatformDashboardData', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    mockFetchPlatformDashboardMetrics.mockResolvedValue(sampleMetrics);
    mockFetchPlatformDashboardTenants.mockResolvedValue(sampleTenantsRaw);
    mockFetchPlatformPaymentIssues.mockResolvedValue(samplePaymentIssues);
    mockFetchQuotaBreaches.mockResolvedValue(sampleQuotaBreaches);
    mockFetchSystemHealth.mockResolvedValue(sampleSystemHealth);
  });

  it('returns searchQuery and setSearchQuery', () => {
    const { result } = renderHook(() => usePlatformDashboardData(), { wrapper });

    expect(result.current.searchQuery).toBe('');
    expect(typeof result.current.setSearchQuery).toBe('function');
  });

  it('never requests the closed revenue-metrics endpoint (feature 37 FR-002)', async () => {
    const { result } = renderHook(() => usePlatformDashboardData(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockFetchPlatformDashboardMetrics).not.toHaveBeenCalled();
    expect(result.current).not.toHaveProperty('platformMetrics');
  });

  it('fetches and maps tenants list into TenantRow shape', async () => {
    const { result } = renderHook(() => usePlatformDashboardData(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.tenantsList).toHaveLength(2);
    expect(result.current.tenantsList![0]).toMatchObject({
      id: 't-1',
      name: 'Green Valley School',
      type: 'primary',
      subscription_plan: 'pro',
      student_count: 350,
      status: 'active',
      created_date: '2024-01-15',
    });
  });

  it('fetches payment issues on mount', async () => {
    const { result } = renderHook(() => usePlatformDashboardData(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.paymentIssues).toEqual(samplePaymentIssues);
  });

  it('fetches real quota breaches instead of manufacturing an empty array', async () => {
    const { result } = renderHook(() => usePlatformDashboardData(), { wrapper });

    await waitFor(() => expect(result.current.quotaBreachesLoading).toBe(false));

    expect(mockFetchQuotaBreaches).toHaveBeenCalledTimes(1);
    expect(result.current.quotaBreaches).toEqual(sampleQuotaBreaches);
  });

  it('fetches measured system health', async () => {
    const { result } = renderHook(() => usePlatformDashboardData(), { wrapper });

    await waitFor(() => expect(result.current.systemHealthLoading).toBe(false));

    expect(result.current.systemHealth).toEqual(sampleSystemHealth);
  });

  it('exposes payment and quota query failures to their panels', async () => {
    mockFetchPlatformPaymentIssues.mockRejectedValue(new Error('payments unavailable'));
    mockFetchQuotaBreaches.mockRejectedValue(new Error('quotas unavailable'));

    const { result } = renderHook(() => usePlatformDashboardData(), { wrapper });

    await waitFor(() => expect(result.current.paymentIssuesError).toBeTruthy());
    await waitFor(() => expect(result.current.quotaBreachesError).toBeTruthy());

    expect(result.current.paymentIssues).toBeUndefined();
    expect(result.current.quotaBreaches).toBeUndefined();
  });

  it('isLoading is true while any query is in flight', () => {
    mockFetchPlatformDashboardTenants.mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => usePlatformDashboardData(), { wrapper });

    expect(result.current.isLoading).toBe(true);
  });

  it('isLoading is false when all queries resolve', async () => {
    const { result } = renderHook(() => usePlatformDashboardData(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
  });

  it('a metrics-endpoint failure cannot raise criticalError because it is never requested', async () => {
    mockFetchPlatformDashboardMetrics.mockRejectedValue(new Error('Metrics error'));

    const { result } = renderHook(() => usePlatformDashboardData(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockFetchPlatformDashboardMetrics).not.toHaveBeenCalled();
    expect(result.current.criticalError).toBeNull();
  });

  it('criticalError is set when tenants query fails', async () => {
    mockFetchPlatformDashboardTenants.mockRejectedValue(new Error('Tenants error'));

    const { result } = renderHook(() => usePlatformDashboardData(), { wrapper });

    await waitFor(() => expect(result.current.criticalError).toBeTruthy());
  });

  it('updating searchQuery triggers a new tenant fetch', async () => {
    const { result } = renderHook(() => usePlatformDashboardData(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const callsBefore = mockFetchPlatformDashboardTenants.mock.calls.length;

    act(() => {
      result.current.setSearchQuery('Sunrise');
    });

    await waitFor(() =>
      expect(mockFetchPlatformDashboardTenants.mock.calls.length).toBeGreaterThan(callsBefore)
    );

    expect(mockFetchPlatformDashboardTenants).toHaveBeenCalledWith('Sunrise');
  });

  it('passes undefined to tenants fetch when searchQuery is empty string', async () => {
    const { result } = renderHook(() => usePlatformDashboardData(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    // Empty string '' is falsy → passed as undefined
    expect(mockFetchPlatformDashboardTenants).toHaveBeenCalledWith(undefined);
  });
});
