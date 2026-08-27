/**
 * Tests for usePlatform hook (platform dashboard hooks)
 * Exports: usePlatformStats, useTenants, useTenantById,
 *          useTenantAnalytics, useSubscriptionPlans, useSupportTickets,
 *          usePlatformAuditLogs, useSecurityAuditLogs, useScheduledJobs,
 *          useSystemHealth, useLiveActivityFeed, useBulkTenants,
 *          useRateLimitConfigs, usePlatformAuditLogsFiltered,
 *          useAuditLogActions, useAuditLogEntityTypes,
 *          useCustomReports, useCustomReportMutations
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchPlatformStats = vi.fn();
const mockFetchTenants = vi.fn();
const mockFetchTenantById = vi.fn();
const mockFetchTenantAnalytics = vi.fn();
const mockFetchSubscriptionPlans = vi.fn();
const mockFetchSupportTickets = vi.fn();
const mockFetchPlatformAuditLogs = vi.fn();
const mockFetchSecurityAuditLogs = vi.fn();
const mockFetchScheduledJobs = vi.fn();
const mockFetchSystemHealth = vi.fn();
const mockFetchLiveActivityFeed = vi.fn();
const mockFetchTenantsWithPlans = vi.fn();
const mockFetchRateLimitConfigs = vi.fn();
const mockFetchFilteredAuditLogs = vi.fn();
const mockFetchAuditLogActions = vi.fn();
const mockFetchAuditLogEntityTypes = vi.fn();
const mockFetchCustomReports = vi.fn();
const mockSaveCustomReport = vi.fn();
const mockDeleteCustomReport = vi.fn();

vi.mock('@/lib/api/platform', () => ({
  fetchPlatformStats: (...args: unknown[]) => mockFetchPlatformStats(...args),
  fetchTenants: (...args: unknown[]) => mockFetchTenants(...args),
  fetchTenantById: (...args: unknown[]) => mockFetchTenantById(...args),
  fetchTenantAnalytics: (...args: unknown[]) => mockFetchTenantAnalytics(...args),
  fetchSubscriptionPlans: (...args: unknown[]) => mockFetchSubscriptionPlans(...args),
  fetchSupportTickets: (...args: unknown[]) => mockFetchSupportTickets(...args),
  fetchPlatformAuditLogs: (...args: unknown[]) => mockFetchPlatformAuditLogs(...args),
  fetchSecurityAuditLogs: (...args: unknown[]) => mockFetchSecurityAuditLogs(...args),
  fetchScheduledJobs: (...args: unknown[]) => mockFetchScheduledJobs(...args),
  fetchSystemHealth: (...args: unknown[]) => mockFetchSystemHealth(...args),
  fetchLiveActivityFeed: (...args: unknown[]) => mockFetchLiveActivityFeed(...args),
  fetchTenantsWithPlans: (...args: unknown[]) => mockFetchTenantsWithPlans(...args),
  fetchRateLimitConfigs: (...args: unknown[]) => mockFetchRateLimitConfigs(...args),
  fetchFilteredAuditLogs: (...args: unknown[]) => mockFetchFilteredAuditLogs(...args),
  fetchAuditLogActions: (...args: unknown[]) => mockFetchAuditLogActions(...args),
  fetchAuditLogEntityTypes: (...args: unknown[]) => mockFetchAuditLogEntityTypes(...args),
  fetchCustomReports: (...args: unknown[]) => mockFetchCustomReports(...args),
  saveCustomReport: (...args: unknown[]) => mockSaveCustomReport(...args),
  deleteCustomReport: (...args: unknown[]) => mockDeleteCustomReport(...args),
}));

vi.mock('@/lib/production-logger', () => ({
  default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  usePlatformStats,
  useTenants,
  useTenantById,
  useTenantAnalytics,
  useSubscriptionPlans,
  useSupportTickets,
  usePlatformAuditLogs,
  useSecurityAuditLogs,
  useScheduledJobs,
  useSystemHealth,
  useLiveActivityFeed,
  useBulkTenants,
  useRateLimitConfigs,
  useAuditLogActions,
  useAuditLogEntityTypes,
  useCustomReports,
  useCustomReportMutations,
} from '@/hooks/usePlatform';

describe('usePlatform hooks', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  it('usePlatformStats fetches platform statistics', async () => {
    const stats = {
      totalTenants: 120,
      activeTenants: 110,
      totalUsers: 2_000,
      monthlyRevenue: '50000.00',
    };
    mockFetchPlatformStats.mockResolvedValue(stats);

    const { result } = renderHook(() => usePlatformStats(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(stats);
  });

  it('useTenants fetches all tenants', async () => {
    const tenants = [
      { id: 't-1', name: 'School A' },
      { id: 't-2', name: 'School B' },
    ];
    mockFetchTenants.mockResolvedValue(tenants);

    const { result } = renderHook(() => useTenants(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(tenants);
  });

  it('useTenantById fetches a tenant when id is provided', async () => {
    const tenant = { id: 't-1', name: 'School A', status: 'active' };
    mockFetchTenantById.mockResolvedValue(tenant);

    const { result } = renderHook(() => useTenantById('t-1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(tenant);
    expect(mockFetchTenantById).toHaveBeenCalledWith('t-1');
  });

  it('useTenantById is disabled when id is undefined', () => {
    const { result } = renderHook(() => useTenantById(undefined), { wrapper });

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockFetchTenantById).not.toHaveBeenCalled();
  });

  it('useTenantAnalytics fetches analytics for a tenant', async () => {
    const analytics = { studentCount: 500, staffCount: 45, classCount: 18 };
    mockFetchTenantAnalytics.mockResolvedValue(analytics);

    const { result } = renderHook(() => useTenantAnalytics('t-1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(analytics);
    expect(mockFetchTenantAnalytics).toHaveBeenCalledWith('t-1');
  });

  it('useTenantAnalytics is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useTenantAnalytics(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('useSubscriptionPlans fetches subscription plans', async () => {
    const plans = [{ id: 'p-1', name: 'Starter' }];
    mockFetchSubscriptionPlans.mockResolvedValue(plans);

    const { result } = renderHook(() => useSubscriptionPlans(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(plans);
  });

  it('useSupportTickets fetches tickets (without status filter)', async () => {
    const tickets = [{ id: 'tick-1', status: 'open' }];
    mockFetchSupportTickets.mockResolvedValue({
      data: tickets,
      meta: { total: 1, limit: 50, hasMore: false, nextCursor: null },
      aggregates: { total: 1, open: 1, inProgress: 0, resolved: 0, closed: 0 },
    });

    const { result } = renderHook(() => useSupportTickets(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(tickets);
    expect(mockFetchSupportTickets).toHaveBeenCalledWith({
      status: undefined,
      search: undefined,
      after: undefined,
      limit: 50,
    });
  });

  it('useSupportTickets passes status filter to API', async () => {
    mockFetchSupportTickets.mockResolvedValue({
      data: [],
      meta: { total: 0, limit: 50, hasMore: false, nextCursor: null },
      aggregates: { total: 0, open: 0, inProgress: 0, resolved: 0, closed: 0 },
    });

    const { result } = renderHook(() => useSupportTickets('open'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockFetchSupportTickets).toHaveBeenCalledWith({
      status: 'open',
      search: undefined,
      after: undefined,
      limit: 50,
    });
  });

  it('usePlatformAuditLogs fetches audit logs with default limit', async () => {
    const logs = [{ id: 'log-1', action: 'login' }];
    mockFetchPlatformAuditLogs.mockResolvedValue(logs);

    const { result } = renderHook(() => usePlatformAuditLogs(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(logs);
    expect(mockFetchPlatformAuditLogs).toHaveBeenCalledWith(100);
  });

  it('usePlatformAuditLogs passes custom limit', async () => {
    mockFetchPlatformAuditLogs.mockResolvedValue([]);

    const { result } = renderHook(() => usePlatformAuditLogs(50), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockFetchPlatformAuditLogs).toHaveBeenCalledWith(50);
  });

  it('useSecurityAuditLogs fetches security audit logs', async () => {
    const logs = [{ id: 'log-2', action: 'failed_login' }];
    mockFetchSecurityAuditLogs.mockResolvedValue(logs);

    const { result } = renderHook(() => useSecurityAuditLogs(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(logs);
  });

  it('useScheduledJobs fetches scheduled jobs', async () => {
    const jobs = [{ id: 'job-1', name: 'daily_backup', status: 'active' }];
    mockFetchScheduledJobs.mockResolvedValue(jobs);

    const { result } = renderHook(() => useScheduledJobs(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(jobs);
  });

  it('useSystemHealth fetches system health status', async () => {
    const health = { status: 'healthy', uptime: 99.99 };
    mockFetchSystemHealth.mockResolvedValue(health);

    const { result } = renderHook(() => useSystemHealth(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(health);
  });

  it('useLiveActivityFeed fetches live activity with default limit', async () => {
    const feed = [{ id: 'evt-1', type: 'login' }];
    mockFetchLiveActivityFeed.mockResolvedValue(feed);

    const { result } = renderHook(() => useLiveActivityFeed(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(feed);
    expect(mockFetchLiveActivityFeed).toHaveBeenCalledWith(50);
  });

  it('useBulkTenants fetches tenants with plans via dynamic import', async () => {
    const tenants = [{ id: 't-1', plan: 'pro' }];
    mockFetchTenantsWithPlans.mockResolvedValue(tenants);

    const { result } = renderHook(() => useBulkTenants(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(tenants);
  });

  it('useRateLimitConfigs fetches rate limit configurations', async () => {
    const configs = [{ id: 'cfg-1', endpoint: '/api/auth', limit: 100 }];
    mockFetchRateLimitConfigs.mockResolvedValue(configs);

    const { result } = renderHook(() => useRateLimitConfigs(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(configs);
  });

  it('useAuditLogActions fetches unique audit log actions', async () => {
    const actions = ['login', 'logout', 'create_tenant'];
    mockFetchAuditLogActions.mockResolvedValue(actions);

    const { result } = renderHook(() => useAuditLogActions(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(actions);
  });

  it('useAuditLogEntityTypes fetches unique entity types', async () => {
    const types = ['tenant', 'user', 'invoice'];
    mockFetchAuditLogEntityTypes.mockResolvedValue(types);

    const { result } = renderHook(() => useAuditLogEntityTypes(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(types);
  });

  it('useCustomReports fetches saved reports', async () => {
    const reports = [{ id: 'rpt-1', name: 'Monthly Revenue' }];
    mockFetchCustomReports.mockResolvedValue(reports);

    const { result } = renderHook(() => useCustomReports(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(reports);
  });

  describe('useCustomReportMutations', () => {
    it('saveReport calls saveCustomReport and invalidates cache', async () => {
      const report = { id: 'rpt-1', name: 'Test Report' };
      mockSaveCustomReport.mockResolvedValue(report);
      mockFetchCustomReports.mockResolvedValue([]);
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

      const { result } = renderHook(() => useCustomReportMutations(), { wrapper });

      await act(async () => {
        result.current.saveReport.mutate(report as never);
      });

      await waitFor(() => expect(result.current.saveReport.isSuccess).toBe(true));

      expect(mockSaveCustomReport).toHaveBeenCalledWith(report);
      expect(invalidateSpy).toHaveBeenCalledWith(
        expect.objectContaining({ queryKey: ['platform-custom-reports'] })
      );
    });

    it('deleteReport calls deleteCustomReport and invalidates cache', async () => {
      mockDeleteCustomReport.mockResolvedValue(undefined);
      mockFetchCustomReports.mockResolvedValue([]);
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

      const { result } = renderHook(() => useCustomReportMutations(), { wrapper });

      await act(async () => {
        result.current.deleteReport.mutate('rpt-1');
      });

      await waitFor(() => expect(result.current.deleteReport.isSuccess).toBe(true));

      expect(mockDeleteCustomReport).toHaveBeenCalledWith('rpt-1');
      expect(invalidateSpy).toHaveBeenCalledWith(
        expect.objectContaining({ queryKey: ['platform-custom-reports'] })
      );
    });
  });
});
