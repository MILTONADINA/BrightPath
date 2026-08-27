/**
 * Tests for platform.ts API service layer
 *
 * Mocks backendApi and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('@/types/common', () => ({
  PlanTemplate: {},
}));

import { backendApi } from '@/lib/api/backend-api-client';
import {
  fetchPlatformStats,
  fetchTenants,
  fetchTenantById,
  updateTenant,
  fetchTenantAnalytics,
  fetchSubscriptionPlans,
  upsertSubscriptionPlan,
  fetchPlatformRevenue,
  fetchSupportTickets,
  updateSupportTicket,
  fetchPlatformAuditLogs,
  fetchSecurityAuditLogs,
  fetchScheduledJobs,
  updateScheduledJob,
  fetchSystemHealth,
  fetchLiveActivityFeed,
  fetchTransferRequests,
  reviewTransferRequest,
  fetchTenantSubscription,
  upsertTenantSubscription,
  fetchAllPlans,
  fetchApiKeys,
  saveApiKeys,
  fetchChangelogEntries,
  saveChangelogEntries,
  fetchMaintenanceConfig,
  saveMaintenanceConfig,
  fetchOrphanedHODs,
  fetchDepartmentsForAudit,
  assignHodToDepartment,
  fetchPlatformMetrics,
  fetchPlatformTenantsList,
  fetchPaymentIssues,
  fetchQuotaBreaches,
  fetchUsageQuotasData,
  fetchTenantsForDirectory,
  fetchTenantRegistry,
  suspendTenant,
  activateTenant,
  fetchTenantPrincipal,
  fetchTenantsWithPlans,
  fetchFilteredAuditLogs,
  fetchAuditLogActions,
  fetchAuditLogEntityTypes,
  fetchRateLimitConfigs,
  updateRateLimitConfig,
  fetchCustomReports,
  saveCustomReport,
  deleteCustomReport,
  fetchMrrData,
  fetchMonthlyRevenue,
  fetchRevenueByPlan,
  fetchRevenueByCountry,
  fetchTopPayingTenants,
  fetchOutstandingInvoices,
  runCustomReport,
  fetchPlatformDashboardMetrics,
  fetchPlatformDashboardTenants,
  fetchPlatformPaymentIssues,
  fetchTenantDirectoryList,
  fetchTenantRegistryList,
  platformSuspendTenant,
  platformActivateTenant,
  fetchTenantPrincipalUser,
  fetchPlatformAuditLogsFiltered,
  fetchAuditLogUniqueActions,
  fetchAuditLogUniqueEntityTypes,
  fetchPlanCatalog,
  fetchPlanFeatures,
  deletePlanCatalogItem,
  createNetwork,
  fetchNetworks,
  fetchPlatformMaintenanceMode,
  updatePlatformMaintenanceMode,
  checkPlatformAdminRole,
  fetchRateLimitConfigsList,
  updateRateLimitConfigById,
} from '@/lib/api/platform';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);
const mockPatch = vi.mocked(backendApi.patch);
const mockPut = vi.mocked(backendApi.put);
const mockDelete = vi.mocked(backendApi.delete);

describe('Platform API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // PLATFORM DASHBOARD
  // ============================================================================

  describe('fetchPlatformStats', () => {
    it('should get platform stats', async () => {
      const stats = { totalTenants: 10, activeTenants: 8, totalUsers: 500, monthlyRevenue: '50000.00' };
      mockGet.mockResolvedValue({ data: stats });
      const res = await fetchPlatformStats();
      expect(mockGet).toHaveBeenCalledWith('/platform/stats');
      expect(res).toEqual(stats);
    });
  });

  // ============================================================================
  // TENANT MANAGEMENT
  // ============================================================================

  describe('fetchTenants', () => {
    it('preserves a single tenant page', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 't1' }],
          meta: { total: 1, page: 1, limit: 100, hasMore: false },
        },
      });
      const res = await fetchTenants();
      expect(mockGet).toHaveBeenCalledWith('/platform/tenants', {
        params: { limit: 100 },
      });
      expect(res).toEqual([{ id: 't1' }]);
    });

    it('returns all 250 tenants across three distinct backend pages', async () => {
      const tenants = Array.from({ length: 250 }, (_, index) => ({ id: `t${index + 1}` }));
      mockGet.mockImplementation(async (
        _url: string,
        config: { params: { after?: string } },
      ) => {
        const start = config.params.after
          ? tenants.findIndex((tenant) => tenant.id === config.params.after) + 1
          : 0;
        const data = tenants.slice(start, start + 100);
        const hasMore = start + data.length < tenants.length;
        return {
          data: {
            data,
            meta: {
              hasMore,
              nextCursor: hasMore ? data.at(-1)?.id : null,
            },
          },
        };
      });

      const result = await fetchTenants();

      expect(result).toHaveLength(250);
      expect(result.length).toBeGreaterThan(100);
      expect(result.at(-1)?.id).toBe('t250');
      expect(mockGet).toHaveBeenCalledTimes(3);
    });
  });

  describe('fetchTenantById', () => {
    it('should get tenant by ID', async () => {
      mockGet.mockResolvedValue({ data: { id: 't1', name: 'Tenant 1' } });
      const res = await fetchTenantById('t1');
      expect(mockGet).toHaveBeenCalledWith('/platform/tenants/t1');
      expect(res?.name).toBe('Tenant 1');
    });
  });

  describe('updateTenant', () => {
    it('should patch tenant', async () => {
      mockPatch.mockResolvedValue({ data: undefined });
      await updateTenant('t1', { name: 'Updated' });
      expect(mockPatch).toHaveBeenCalledWith('/platform/tenants/t1', { name: 'Updated' });
    });
  });

  describe('fetchTenantAnalytics', () => {
    it('should get tenant analytics', async () => {
      mockGet.mockResolvedValue({ data: { studentCount: 100, staffCount: 20, classCount: 10 } });
      const res = await fetchTenantAnalytics('t1');
      expect(mockGet).toHaveBeenCalledWith('/platform/tenants/t1/analytics');
      expect(res.studentCount).toBe(100);
    });
  });

  // ============================================================================
  // SUBSCRIPTION & BILLING
  // ============================================================================

  describe('fetchSubscriptionPlans', () => {
    it('should get subscription plans', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'p1', price: '25.00' }] });
      const res = await fetchSubscriptionPlans();
      expect(mockGet).toHaveBeenCalledWith('/platform/subscription-plans');
      expect(res).toEqual([{ id: 'p1', price: '25.00' }]);
    });
  });

  describe('upsertSubscriptionPlan', () => {
    it('should post plan', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      // UpsertSubscriptionPlanDto shape: monthly_price is an @IsExactMoney
      // decimal string, and `price` is not a whitelisted property at all.
      await upsertSubscriptionPlan({ name: 'Basic', tier: 'basic', monthly_price: '100.00' });
      expect(mockPost).toHaveBeenCalledWith('/platform/subscription-plans', {
        name: 'Basic',
        tier: 'basic',
        monthly_price: '100.00',
      });
    });
  });

  describe('fetchPlatformRevenue', () => {
    it('should get revenue for date range', async () => {
      mockGet.mockResolvedValue({
        data: {
          revenue: '50000.00', currency: 'KES',
          byCurrency: [{ currency: 'KES', revenue: '50000.00' }],
          mixedCurrency: false, unconvertedCurrencies: [],
        },
      });
      const res = await fetchPlatformRevenue('2026-01-01', '2026-03-31');
      expect(mockGet).toHaveBeenCalledWith('/platform/revenue', {
        params: { startDate: '2026-01-01', endDate: '2026-03-31' },
      });
      expect(res.revenue).toBe('50000.00');
    });
  });

  // ============================================================================
  // SUPPORT TICKETS
  // ============================================================================

  describe('fetchSupportTickets', () => {
    it('should get tickets with status filter', async () => {
      const page = {
        data: [{ id: 'tk1' }],
        meta: { total: 1, limit: 50, hasMore: false, nextCursor: null },
        aggregates: { total: 1, open: 1, inProgress: 0, resolved: 0 },
      };
      mockGet.mockResolvedValue({ data: page });
      const res = await fetchSupportTickets({ status: 'open' });
      expect(mockGet).toHaveBeenCalledWith('/platform/support-tickets', {
        params: { status: 'open' },
      });
      expect(res).toEqual(page);
    });
  });

  describe('updateSupportTicket', () => {
    it('should patch ticket', async () => {
      mockPatch.mockResolvedValue({ data: undefined });
      await updateSupportTicket('tk1', { status: 'closed' });
      expect(mockPatch).toHaveBeenCalledWith('/platform/support-tickets/tk1', { status: 'closed' });
    });
  });

  // ============================================================================
  // AUDIT LOGS
  // ============================================================================

  describe('fetchPlatformAuditLogs', () => {
    it('should get audit logs with default limit', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'al1' }] });
      const res = await fetchPlatformAuditLogs();
      expect(mockGet).toHaveBeenCalledWith('/platform/audit-logs', { params: { limit: 100 } });
      expect(res).toEqual([{ id: 'al1' }]);
    });
  });

  describe('fetchSecurityAuditLogs', () => {
    it('should get security audit logs', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [],
          meta: { total: 0, page: 1, limit: 50, hasMore: false },
        },
      });
      await fetchSecurityAuditLogs(50);
      expect(mockGet).toHaveBeenCalledWith('/platform/audit-logs/security', {
        params: { limit: 50 },
      });
    });

    it('loads all audit rows used by client-side search and export', async () => {
      const logs = Array.from({ length: 250 }, (_, index) => ({
        id: `audit-${index + 1}`,
      }));
      mockGet
        .mockResolvedValueOnce({
          data: {
            data: logs.slice(0, 100),
            meta: { limit: 100, hasMore: true, nextCursor: 'audit-100' },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: logs.slice(100, 200),
            meta: { limit: 100, hasMore: true, nextCursor: 'audit-200' },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: logs.slice(200),
            meta: { limit: 100, hasMore: false, nextCursor: null },
          },
        });

      const result = await fetchSecurityAuditLogs();

      expect(result).toHaveLength(250);
      expect(result.length).toBeGreaterThan(100);
      expect(result.at(-1)).toEqual({ id: 'audit-250' });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/platform/audit-logs/security', {
        params: { limit: 100, after: 'audit-100' },
      });
      expect(mockGet).toHaveBeenNthCalledWith(3, '/platform/audit-logs/security', {
        params: { limit: 100, after: 'audit-200' },
      });
    });
  });

  // ============================================================================
  // SCHEDULED JOBS
  // ============================================================================

  describe('fetchScheduledJobs', () => {
    it('should get scheduled jobs', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'j1' }] });
      const res = await fetchScheduledJobs();
      expect(mockGet).toHaveBeenCalledWith('/platform/scheduled-jobs');
      expect(res).toEqual([{ id: 'j1' }]);
    });
  });

  describe('updateScheduledJob', () => {
    it('should patch job', async () => {
      mockPatch.mockResolvedValue({ data: undefined });
      await updateScheduledJob('j1', { status: 'active' });
      expect(mockPatch).toHaveBeenCalledWith('/platform/scheduled-jobs/j1', { status: 'active' });
    });
  });

  // ============================================================================
  // SYSTEM HEALTH
  // ============================================================================

  describe('fetchSystemHealth', () => {
    it('should get system health', async () => {
      const health = { database: 'ok', storage: 'ok', functions: 'ok', lastChecked: '2026-04-07' };
      mockGet.mockResolvedValue({ data: health });
      const res = await fetchSystemHealth();
      expect(mockGet).toHaveBeenCalledWith('/platform/system/health');
      expect(res).toEqual(health);
    });
  });

  describe('fetchLiveActivityFeed', () => {
    it('should get activity feed', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'act1' }] });
      const res = await fetchLiveActivityFeed(25);
      expect(mockGet).toHaveBeenCalledWith('/platform/system/activity', { params: { limit: 25 } });
      expect(res).toEqual([{ id: 'act1' }]);
    });
  });

  // ============================================================================
  // TRANSFER REQUESTS
  // ============================================================================

  describe('fetchTransferRequests', () => {
    it('exhausts pending and reviewed keyset pages without mixing their filters', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'pending-page-1-tag' }],
            meta: { hasMore: true, nextCursor: 'pending-cursor-tag' },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'reviewed-history-tag' }],
            meta: { hasMore: false, nextCursor: null },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'pending-page-2-tag' }],
            meta: { hasMore: false, nextCursor: null },
          },
        });

      const res = await fetchTransferRequests();

      expect(res).not.toHaveLength(0);
      expect(res).toEqual([
        { id: 'pending-page-1-tag' },
        { id: 'pending-page-2-tag' },
        { id: 'reviewed-history-tag' },
      ]);
      expect(mockGet).toHaveBeenNthCalledWith(1, '/platform/transfer-requests', {
        params: { limit: 100, status: 'pending' },
      });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/platform/transfer-requests', {
        params: { limit: 100, status: 'reviewed' },
      });
      expect(mockGet).toHaveBeenNthCalledWith(3, '/platform/transfer-requests', {
        params: {
          limit: 100,
          status: 'pending',
          after: 'pending-cursor-tag',
        },
      });
    });
  });

  describe('reviewTransferRequest', () => {
    it('should review transfer request', async () => {
      mockPost.mockResolvedValue({ data: { success: true, status: 'approved', message: 'OK' } });
      const res = await reviewTransferRequest('tr1', { action: 'approve' });
      expect(mockPost).toHaveBeenCalledWith('/platform/transfer-requests/tr1/review', { action: 'approve' });
      expect(res.success).toBe(true);
    });
  });

  // ============================================================================
  // TENANT SUBSCRIPTIONS
  // ============================================================================

  describe('fetchTenantSubscription', () => {
    it('should get tenant subscription', async () => {
      mockGet.mockResolvedValue({ data: { id: 'sub1' } });
      const res = await fetchTenantSubscription('t1');
      expect(mockGet).toHaveBeenCalledWith('/platform/tenants/t1/subscription');
      expect(res?.id).toBe('sub1');
    });
  });

  describe('upsertTenantSubscription', () => {
    it('should create/update subscription', async () => {
      mockPost.mockResolvedValue({ data: { id: 'sub1' } });
      const res = await upsertTenantSubscription('t1', { plan_id: 'p1' });
      expect(mockPost).toHaveBeenCalledWith('/platform/tenants/t1/subscription', { plan_id: 'p1' });
      expect(res.id).toBe('sub1');
    });
  });

  // ============================================================================
  // API KEYS & CHANGELOG
  // ============================================================================

  describe('fetchApiKeys', () => {
    it('should get API keys', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'k1' }] });
      const res = await fetchApiKeys();
      expect(mockGet).toHaveBeenCalledWith('/platform/api-keys');
      expect(res).toEqual([{ id: 'k1' }]);
    });
  });

  describe('saveApiKeys', () => {
    it('fails closed while API keys cannot authenticate server requests', async () => {
      await expect(saveApiKeys([])).rejects.toThrow(
        'Platform API-key changes are unavailable until server-side credential authentication is implemented',
      );
      expect(mockPut).not.toHaveBeenCalled();
    });
  });

  describe('fetchChangelogEntries', () => {
    it('should get changelog', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'ch1' }] });
      const res = await fetchChangelogEntries();
      expect(mockGet).toHaveBeenCalledWith('/platform/changelog');
      expect(res).toEqual([{ id: 'ch1' }]);
    });
  });

  describe('saveChangelogEntries', () => {
    it('fails explicitly when no durable changelog write route exists', async () => {
      await expect(saveChangelogEntries([])).rejects.toThrow(
        'Changelog publishing is unavailable until durable CRUD endpoints are implemented',
      );
      expect(mockPut).not.toHaveBeenCalled();
      expect(mockPost).not.toHaveBeenCalled();
      expect(mockPatch).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // MAINTENANCE
  // ============================================================================

  describe('fetchMaintenanceConfig', () => {
    it('should get maintenance config', async () => {
      mockGet.mockResolvedValue({ data: { enabled: false } });
      const res = await fetchMaintenanceConfig();
      expect(mockGet).toHaveBeenCalledWith('/platform/maintenance');
      expect(res.enabled).toBe(false);
    });
  });

  describe('saveMaintenanceConfig', () => {
    it('should save maintenance config', async () => {
      mockPut.mockResolvedValue({ data: undefined });
      await saveMaintenanceConfig({ enabled: true, message: 'Down for maintenance' });
      expect(mockPut).toHaveBeenCalledWith('/platform/maintenance', { enabled: true, message: 'Down for maintenance' });
    });
  });

  // ============================================================================
  // HOD AUDIT
  // ============================================================================

  describe('fetchOrphanedHODs', () => {
    it('should get orphaned HODs', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'h1' }] });
      const res = await fetchOrphanedHODs('t1');
      expect(mockGet).toHaveBeenCalledWith('/platform/hod-audit/orphaned');
      expect(res).toEqual([{ id: 'h1' }]);
    });
  });

  describe('fetchDepartmentsForAudit', () => {
    it('should get departments', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'd1' }] });
      const res = await fetchDepartmentsForAudit('t1');
      expect(mockGet).toHaveBeenCalledWith('/platform/departments');
      expect(res).toEqual([{ id: 'd1' }]);
    });
  });

  describe('assignHodToDepartment', () => {
    it('should assign HOD', async () => {
      mockPost.mockResolvedValue({ data: { success: true } });
      const res = await assignHodToDepartment('h1', 'd1');
      expect(mockPost).toHaveBeenCalledWith('/platform/hod-audit/assign', {
        hodId: 'h1', departmentId: 'd1',
      });
      expect(res.success).toBe(true);
    });
  });

  // ============================================================================
  // PLATFORM METRICS & TENANTS LIST
  // ============================================================================

  describe('fetchPlatformMetrics', () => {
    it('should get metrics', async () => {
      mockGet.mockResolvedValue({ data: {
        total_tenants: 20, total_revenue: '1000.00',
        total_revenue_by_currency: [{ currency: 'KES', revenue: '1000.00' }],
        mrr: '100.00', arr: '1200.00',
      } });
      const res = await fetchPlatformMetrics();
      expect(mockGet).toHaveBeenCalledWith('/platform/metrics');
      expect(res.total_tenants).toBe(20);
    });
  });

  describe('fetchPlatformTenantsList', () => {
    it('should get tenants with search', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 't1' }],
          meta: { total: 1, page: 1, limit: 100, hasMore: false },
        },
      });
      const res = await fetchPlatformTenantsList('test');
      expect(mockGet).toHaveBeenCalledWith('/platform/tenants', {
        params: { limit: 100, search: 'test' },
      });
      expect(res).toEqual([{ id: 't1' }]);
    });

    it('should get tenants without search', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [],
          meta: { total: 0, page: 1, limit: 100, hasMore: false },
        },
      });
      await fetchPlatformTenantsList();
      expect(mockGet).toHaveBeenCalledWith('/platform/tenants', {
        params: { limit: 100 },
      });
    });
  });

  describe('fetchPaymentIssues', () => {
    it('should get payment issues', async () => {
      mockGet.mockResolvedValue({ data: [{ tenant_id: 't1', amount: '25.00', currency: 'KES' }] });
      const res = await fetchPaymentIssues();
      expect(mockGet).toHaveBeenCalledWith('/platform/payment-issues');
      expect(res).toEqual([{ tenant_id: 't1', amount: '25.00', currency: 'KES' }]);
    });
  });

  describe('fetchQuotaBreaches', () => {
    it('should get quota breaches', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const res = await fetchQuotaBreaches();
      expect(mockGet).toHaveBeenCalledWith('/platform/quota-breaches');
      expect(res).toEqual([]);
    });
  });

  describe('fetchUsageQuotasData', () => {
    it('preserves a filled source cap when 50 counter breaches collapse to one tenant', async () => {
      mockGet
        .mockResolvedValueOnce({ data: [] })
        .mockResolvedValueOnce({
          data: Array.from({ length: 50 }, (_, index) => ({
            tenant_id: 'tenant-1',
            tenant_name: 'One School',
            counter_key: index % 2 ? 'students' : 'staff',
            current_value: 101 + index,
            limit_value: 100,
          })),
        });

      const result = await fetchUsageQuotasData();

      expect(result.usage).toHaveLength(1);
      expect(result.breachFeedCapped).toBe(true);
    });

    it('marks a source window below the cap as complete', async () => {
      mockGet
        .mockResolvedValueOnce({ data: [] })
        .mockResolvedValueOnce({ data: [] });

      const result = await fetchUsageQuotasData();

      expect(result).toEqual({ quotas: [], usage: [], breachFeedCapped: false });
    });
  });

  // ============================================================================
  // TENANT DIRECTORY
  // ============================================================================

  describe('fetchTenantsForDirectory', () => {
    it('loads directory tenants from the canonical paginated tenant route', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 't1' }] });
      const res = await fetchTenantsForDirectory();
      expect(mockGet).toHaveBeenCalledWith('/platform/tenants', {
        params: { limit: 100 },
      });
      expect(res).toEqual([{ id: 't1' }]);
    });
  });

  describe('fetchTenantRegistry', () => {
    it('loads the registry projection from the canonical tenant route', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 't1' }] });
      const res = await fetchTenantRegistry();
      expect(mockGet).toHaveBeenCalledWith('/platform/tenants', {
        params: { limit: 100 },
      });
      expect(res).toEqual([{ id: 't1' }]);
    });
  });

  describe('suspendTenant', () => {
    it('should suspend tenant', async () => {
      mockPatch.mockResolvedValue({ data: { success: true } });
      const res = await suspendTenant('t1');
      expect(mockPatch).toHaveBeenCalledWith('/platform/tenants/t1', { status: 'suspended' });
      expect(res.success).toBe(true);
    });
  });

  describe('activateTenant', () => {
    it('should activate tenant', async () => {
      mockPatch.mockResolvedValue({ data: { success: true } });
      const res = await activateTenant('t1');
      expect(mockPatch).toHaveBeenCalledWith('/platform/tenants/t1', { status: 'active' });
      expect(res.success).toBe(true);
    });
  });

  describe('fetchTenantPrincipal', () => {
    it('should get tenant principal', async () => {
      mockGet.mockResolvedValue({ data: { id: 'p1', name: 'Principal' } });
      const res = await fetchTenantPrincipal('t1');
      expect(mockGet).toHaveBeenCalledWith('/platform/tenants/t1/principal-user');
      expect(res?.name).toBe('Principal');
    });
  });

  // ============================================================================
  // FILTERED AUDIT LOGS
  // ============================================================================

  describe('fetchFilteredAuditLogs', () => {
    it('should get filtered logs', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'al1' }] });
      const filters = { action: 'login', tenant_id: 't1' };
      const res = await fetchFilteredAuditLogs(filters);
      expect(mockGet).toHaveBeenCalledWith('/platform/audit-logs/search', {
        params: { ...filters, limit: 100 },
      });
      expect(res).toEqual([{ id: 'al1' }]);
    });
  });

  describe('fetchAuditLogActions', () => {
    it('should get unique actions', async () => {
      mockGet.mockResolvedValue({ data: ['login', 'logout'] });
      const res = await fetchAuditLogActions();
      expect(mockGet).toHaveBeenCalledWith('/platform/audit-logs/actions');
      expect(res).toEqual(['login', 'logout']);
    });
  });

  describe('fetchAuditLogEntityTypes', () => {
    it('should get entity types', async () => {
      mockGet.mockResolvedValue({ data: ['user', 'tenant'] });
      const res = await fetchAuditLogEntityTypes();
      expect(mockGet).toHaveBeenCalledWith('/platform/audit-logs/entity-types');
      expect(res).toEqual(['user', 'tenant']);
    });
  });

  // ============================================================================
  // RATE LIMITS
  // ============================================================================

  describe('fetchRateLimitConfigs', () => {
    it('should get rate limit configs', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'rl1' }] });
      const res = await fetchRateLimitConfigs();
      expect(mockGet).toHaveBeenCalledWith('/platform/rate-limits');
      expect(res).toEqual([{ id: 'rl1' }]);
    });
  });

  describe('updateRateLimitConfig', () => {
    it('should patch rate limit config', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'rl1', max_requests: 200 } });
      const res = await updateRateLimitConfig('rl1', { max_requests: 200 });
      expect(mockPatch).toHaveBeenCalledWith('/platform/rate-limits/rl1', { max_requests: 200 });
      expect(res.max_requests).toBe(200);
    });
  });

  // ============================================================================
  // ONBOARDING, REPORTS, REVENUE
  // ============================================================================

  describe('fetchCustomReports', () => {
    it('should get custom reports', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const res = await fetchCustomReports();
      expect(mockGet).toHaveBeenCalledWith('/platform/custom-reports');
      expect(res).toEqual([]);
    });
  });

  describe('saveCustomReport', () => {
    it('should save report', async () => {
      const report = { id: 'r1', name: 'Test', query_type: 'sql', parameters: {}, created_at: '', updated_at: '' };
      mockPost.mockResolvedValue({ data: report });
      const res = await saveCustomReport(report);
      expect(mockPost).toHaveBeenCalledWith('/platform/custom-reports', report);
      expect(res.id).toBe('r1');
    });
  });

  describe('deleteCustomReport', () => {
    it('should be a no-op (no custom_reports table / DELETE route exists)', async () => {
      // GET /platform/custom-reports intentionally returns []; there is no
      // custom_reports table or DELETE endpoint, so deleteCustomReport is a
      // documented no-op that must NOT issue any HTTP call.
      await deleteCustomReport('r1');
      expect(mockDelete).not.toHaveBeenCalled();
    });
  });

  describe('fetchMrrData', () => {
    it('should get MRR data', async () => {
      mockGet.mockResolvedValue({ data: {
        current_mrr: '50000.00', previous_mrr: '45000.00',
        growth_rate: 11.11, projected_arr: '600000.00',
      } });
      const res = await fetchMrrData();
      expect(mockGet).toHaveBeenCalledWith('/platform/revenue/mrr');
      expect(res.current_mrr).toBe('50000.00');
    });
  });

  describe('fetchMonthlyRevenue', () => {
    it('should get monthly revenue', async () => {
      mockGet.mockResolvedValue({ data: [{
        month: '2026-01', revenue: '10000.00', new_revenue: '10000.00',
        churned_revenue: '0.00', currency: 'KES',
        byCurrency: [{ currency: 'KES', revenue: '10000.00' }],
        mixedCurrency: false, unconvertedCurrencies: [],
      }] });
      const res = await fetchMonthlyRevenue();
      expect(mockGet).toHaveBeenCalledWith('/platform/revenue/monthly');
      expect(res[0].revenue).toBe('10000.00');
    });
  });

  describe('fetchRevenueByPlan', () => {
    it('should get revenue by plan', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchRevenueByPlan();
      expect(mockGet).toHaveBeenCalledWith('/platform/revenue/by-plan');
    });
  });

  describe('fetchRevenueByCountry', () => {
    it('should get revenue by country', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchRevenueByCountry();
      expect(mockGet).toHaveBeenCalledWith('/platform/revenue/by-country');
    });
  });

  describe('fetchTopPayingTenants', () => {
    it('should get top tenants', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchTopPayingTenants();
      expect(mockGet).toHaveBeenCalledWith('/platform/revenue/top-tenants');
    });
  });

  describe('fetchOutstandingInvoices', () => {
    it('should get outstanding invoices', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchOutstandingInvoices();
      expect(mockGet).toHaveBeenCalledWith('/platform/revenue/outstanding');
    });
  });

  describe('runCustomReport', () => {
    it('should run report', async () => {
      const result = { columns: ['id'], rows: [], total_rows: 0, execution_time_ms: 50 };
      mockPost.mockResolvedValue({ data: result });
      const res = await runCustomReport('r1', { filter: 'active' });
      expect(mockPost).toHaveBeenCalledWith('/platform/custom-reports/r1/run', { parameters: { filter: 'active' } });
      expect(res).toEqual(result);
    });
  });

  // ============================================================================
  // PLATFORM DASHBOARD HELPERS
  // ============================================================================

  describe('fetchPlatformDashboardMetrics', () => {
    it('should get dashboard metrics', async () => {
      mockGet.mockResolvedValue({ data: {
        totalTenants: 10, revenueThisMonth: '5000.00',
        revenueByCurrency: [{ currency: 'KES', revenue: '5000.00' }],
      } });
      const res = await fetchPlatformDashboardMetrics();
      expect(mockGet).toHaveBeenCalledWith('/platform/dashboard/metrics');
      expect(res.totalTenants).toBe(10);
    });
  });

  describe('fetchPlatformDashboardTenants', () => {
    it('should get dashboard tenants with search', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchPlatformDashboardTenants('query');
      expect(mockGet).toHaveBeenCalledWith('/platform/dashboard/tenants', {
        params: { search: 'query' },
      });
    });
  });

  describe('fetchPlatformPaymentIssues', () => {
    it('should get payment issues', async () => {
      mockGet.mockResolvedValue({ data: { count: 2, tenants: [] } });
      const res = await fetchPlatformPaymentIssues();
      expect(mockGet).toHaveBeenCalledWith('/platform/dashboard/payment-issues');
      expect(res.count).toBe(2);
    });
  });

  // ============================================================================
  // TENANT DIRECTORY HELPERS
  // ============================================================================

  describe('fetchTenantDirectoryList', () => {
    it('should get directory list', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [],
          meta: { total: 0, page: 1, limit: 100, hasMore: false },
        },
      });
      await fetchTenantDirectoryList();
      expect(mockGet).toHaveBeenCalledWith('/platform/tenants', {
        params: { limit: 100 },
      });
    });
  });

  describe('fetchTenantRegistryList', () => {
    it('should get registry list', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [],
          meta: { total: 0, page: 1, limit: 100, hasMore: false },
        },
      });
      await fetchTenantRegistryList();
      expect(mockGet).toHaveBeenCalledWith('/platform/tenants', {
        params: { limit: 100 },
      });
    });
  });

  describe('platformSuspendTenant', () => {
    it('should suspend tenant via PATCH /platform/tenants/:id', async () => {
      // Realigned to the canonical PATCH /platform/tenants/:id (UpdateTenantDto
      // accepts status: 'suspended'); there is no dedicated /suspend sub-route.
      mockPatch.mockResolvedValue({ data: undefined });
      await platformSuspendTenant('t1');
      expect(mockPatch).toHaveBeenCalledWith('/platform/tenants/t1', { status: 'suspended' });
    });
  });

  describe('platformActivateTenant', () => {
    it('should activate tenant via PATCH /platform/tenants/:id', async () => {
      mockPatch.mockResolvedValue({ data: undefined });
      await platformActivateTenant('t1');
      expect(mockPatch).toHaveBeenCalledWith('/platform/tenants/t1', { status: 'active' });
    });
  });

  describe('fetchTenantPrincipalUser', () => {
    it('should get principal user', async () => {
      mockGet.mockResolvedValue({ data: { id: 'u1', full_name: 'John' } });
      const res = await fetchTenantPrincipalUser('t1');
      expect(mockGet).toHaveBeenCalledWith('/platform/tenants/t1/principal-user');
      expect(res?.full_name).toBe('John');
    });
  });

  // ============================================================================
  // AUDIT LOG HELPERS
  // ============================================================================

  describe('fetchPlatformAuditLogsFiltered', () => {
    it('should get filtered audit logs', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchPlatformAuditLogsFiltered({ action: 'login' });
      expect(mockGet).toHaveBeenCalledWith('/platform/audit-logs/search', {
        params: { action: 'login', limit: 100 },
      });
    });
  });

  describe('fetchAuditLogUniqueActions', () => {
    it('should get unique actions', async () => {
      mockGet.mockResolvedValue({ data: ['create'] });
      const res = await fetchAuditLogUniqueActions();
      expect(mockGet).toHaveBeenCalledWith('/platform/audit-logs/actions');
      expect(res).toEqual(['create']);
    });
  });

  describe('fetchAuditLogUniqueEntityTypes', () => {
    it('should get unique entity types', async () => {
      mockGet.mockResolvedValue({ data: ['user'] });
      const res = await fetchAuditLogUniqueEntityTypes();
      expect(mockGet).toHaveBeenCalledWith('/platform/audit-logs/entity-types');
      expect(res).toEqual(['user']);
    });
  });

  // ============================================================================
  // PLAN CATALOG
  // ============================================================================

  describe('fetchPlanCatalog', () => {
    it('should get plan catalog', async () => {
      mockGet.mockResolvedValue({
        data: [
          {
            id: 'p1',
            name: 'Starter',
            description: 'Entry tier',
            tier: 'starter',
            status: 'active',
            pricing: { monthly: '10.00', annual: '100.00' },
            created_at: '2026-01-01',
            updated_at: '2026-01-02',
          },
        ],
      });
      const res = await fetchPlanCatalog();
      expect(mockGet).toHaveBeenCalledWith('/platform/plans');
      expect(res).toEqual([
        {
          id: 'p1',
          tier_name: 'starter',
          display_name: 'Starter',
          description: 'Entry tier',
          monthly_price: '10.00',
          annual_price: '100.00',
          trial_days: 0,
          is_active: true,
          sort_order: 0,
          metadata: null,
          created_at: '2026-01-01',
          updated_at: '2026-01-02',
        },
      ]);
    });
  });

  describe('fetchPlanFeatures', () => {
    it('should get plan features', async () => {
      mockGet.mockResolvedValue({
        data: [
          {
            id: 'p1',
            features: { messaging: true, exports: false },
            parameters: { messaging: 50 },
            created_at: '2026-01-01',
            updated_at: '2026-01-02',
          },
        ],
      });
      const res = await fetchPlanFeatures();
      expect(mockGet).toHaveBeenCalledWith('/platform/plans');
      expect(res).toEqual([
        {
          id: 'p1:messaging',
          plan_id: 'p1',
          feature_key: 'messaging',
          is_enabled: true,
          limit_value: 50,
          metadata: null,
          created_at: '2026-01-01',
          updated_at: '2026-01-02',
        },
        {
          id: 'p1:exports',
          plan_id: 'p1',
          feature_key: 'exports',
          is_enabled: false,
          limit_value: null,
          metadata: null,
          created_at: '2026-01-01',
          updated_at: '2026-01-02',
        },
      ]);
    });
  });

  describe('deletePlanCatalogItem', () => {
    it('should delete plan', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      await deletePlanCatalogItem('p1');
      expect(mockDelete).toHaveBeenCalledWith('/finance/subscription-plans/p1');
    });
  });

  // ============================================================================
  // NETWORKS
  // ============================================================================

  // R8-05: there is no `/platform/networks` backend route. The previous
  // implementation called it and 404'd (error card on the list page, a create
  // wizard that always failed with a raw 404). The API now degrades gracefully:
  // reads return an empty set and creates throw an explicit "not available" error
  // — never touching the network so no misleading 404 reaches the user.
  describe('createNetwork', () => {
    it('throws a clear "not available" error and does NOT hit the backend', async () => {
      await expect(createNetwork({ name: 'Network 1' })).rejects.toThrow(/not available/i);
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  describe('fetchNetworks', () => {
    it('returns an empty list without calling the (non-existent) backend route', async () => {
      const res = await fetchNetworks();
      expect(res).toEqual([]);
      expect(mockGet).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // MAINTENANCE MODE HELPERS
  // ============================================================================

  describe('fetchPlatformMaintenanceMode', () => {
    it('should get maintenance mode', async () => {
      mockGet.mockResolvedValue({ data: { enabled: false, message: '' } });
      const res = await fetchPlatformMaintenanceMode();
      // Canonical route is /platform/maintenance (not /maintenance-mode).
      expect(mockGet).toHaveBeenCalledWith('/platform/maintenance');
      expect(res.enabled).toBe(false);
    });
  });

  describe('updatePlatformMaintenanceMode', () => {
    it('should update maintenance mode', async () => {
      mockPut.mockResolvedValue({ data: undefined });
      await updatePlatformMaintenanceMode({ enabled: true });
      expect(mockPut).toHaveBeenCalledWith('/platform/maintenance', { enabled: true });
    });
  });

  // ============================================================================
  // PLATFORM ADMIN CHECK
  // ============================================================================

  describe('checkPlatformAdminRole', () => {
    it('should return true for admin', async () => {
      mockGet.mockResolvedValue({ data: { isPlatformAdmin: true } });
      const res = await checkPlatformAdminRole('u1');
      expect(mockGet).toHaveBeenCalledWith('/platform/check-admin/u1');
      expect(res).toBe(true);
    });

    it('should return false on error', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      const res = await checkPlatformAdminRole('u1');
      expect(res).toBe(false);
    });
  });

  // ============================================================================
  // RATE LIMIT CONFIG HELPERS
  // ============================================================================

  describe('fetchRateLimitConfigsList', () => {
    it('should get rate limit configs list', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchRateLimitConfigsList();
      expect(mockGet).toHaveBeenCalledWith('/platform/rate-limits');
    });
  });

  describe('updateRateLimitConfigById', () => {
    it('should update rate limit by ID', async () => {
      mockPatch.mockResolvedValue({ data: undefined });
      await updateRateLimitConfigById('rl1', { max_requests: 300 });
      expect(mockPatch).toHaveBeenCalledWith('/platform/rate-limits/rl1', { max_requests: 300 });
    });
  });

  // ============================================================================
  // MISC
  // ============================================================================

  describe('fetchAllPlans', () => {
    it('should get all plans', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchAllPlans();
      expect(mockGet).toHaveBeenCalledWith('/platform/plans');
    });
  });

  describe('fetchTenantsWithPlans', () => {
    it('should get tenants with plans', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [],
          meta: { total: 0, page: 1, limit: 100, hasMore: false },
        },
      });
      await fetchTenantsWithPlans();
      expect(mockGet).toHaveBeenCalledWith('/platform/tenants', {
        params: { limit: 100 },
      });
    });

    it('maps canonical subscription_tier onto the bulk-operations plan field', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 't1', name: 'Tenant One', subscription_tier: 'professional' }],
          meta: { total: 1, page: 1, limit: 100, hasMore: false },
        },
      });

      const tenants = await fetchTenantsWithPlans();

      expect(tenants[0].plan).toBe('professional');
    });
  });
});
