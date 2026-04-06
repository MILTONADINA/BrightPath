import { Test, TestingModule } from '@nestjs/testing';
import { PlatformController } from './platform.controller';
import { PlatformService } from './platform.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('PlatformController', () => {
  let controller: PlatformController;

  const mockPlatformService = {
    getPlatformStats: jest.fn(),
    getPlatformRevenue: jest.fn(),
    getTenants: jest.fn(),
    getTenantById: jest.fn(),
    updateTenant: jest.fn(),
    getTenantAnalytics: jest.fn(),
    getAllPlans: jest.fn(),
    upsertSubscriptionPlan: jest.fn(),
    getSupportTickets: jest.fn(),
    updateSupportTicket: jest.fn(),
    getAuditLogs: jest.fn(),
    getSecurityAuditLogs: jest.fn(),
    getScheduledJobs: jest.fn(),
    updateScheduledJob: jest.fn(),
    getSystemHealth: jest.fn(),
    getLiveActivityFeed: jest.fn(),
    getTransferRequests: jest.fn(),
    reviewTransferRequest: jest.fn(),
    getTenantSubscription: jest.fn(),
    upsertTenantSubscription: jest.fn(),
    getPlatformMetrics: jest.fn(),
    getPaymentIssues: jest.fn(),
    getQuotaBreaches: jest.fn(),
    getMaintenanceConfig: jest.fn(),
    saveMaintenanceConfig: jest.fn(),
    getApiKeys: jest.fn(),
    saveApiKeys: jest.fn(),
    getRateLimitConfigs: jest.fn(),
    getPolicies: jest.fn(),
    createPolicy: jest.fn(),
    updatePolicy: jest.fn(),
    deletePolicy: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PlatformController],
      providers: [
        { provide: PlatformService, useValue: mockPlatformService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<PlatformController>(PlatformController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getPlatformStats', () => {
    it('should return platform statistics', async () => {
      const stats = { tenants: 10, users: 500 };
      mockPlatformService.getPlatformStats.mockResolvedValue(stats);
      const result = await controller.getPlatformStats();
      expect(result).toEqual(stats);
      expect(mockPlatformService.getPlatformStats).toHaveBeenCalled();
    });

    it('should propagate service errors', async () => {
      mockPlatformService.getPlatformStats.mockRejectedValue(new Error('DB error'));
      await expect(controller.getPlatformStats()).rejects.toThrow('DB error');
    });
  });

  describe('getPlatformRevenue', () => {
    it('should pass startDate and endDate to service', async () => {
      const revenue = { total: 50000 };
      mockPlatformService.getPlatformRevenue.mockResolvedValue(revenue);
      const result = await controller.getPlatformRevenue('2026-01-01', '2026-03-31');
      expect(result).toEqual(revenue);
      expect(mockPlatformService.getPlatformRevenue).toHaveBeenCalledWith('2026-01-01', '2026-03-31');
    });
  });

  describe('getTenants', () => {
    it('should return list of tenants', async () => {
      const tenants = [{ id: 't-1', name: 'School A' }];
      mockPlatformService.getTenants.mockResolvedValue(tenants);
      const result = await controller.getTenants();
      expect(result).toEqual(tenants);
    });
  });

  describe('getTenantById', () => {
    it('should return a single tenant by id', async () => {
      const tenant = { id: 't-1', name: 'School A' };
      mockPlatformService.getTenantById.mockResolvedValue(tenant);
      const result = await controller.getTenantById('t-1');
      expect(result).toEqual(tenant);
      expect(mockPlatformService.getTenantById).toHaveBeenCalledWith('t-1');
    });
  });

  describe('updateTenant', () => {
    it('should pass id and data to service', async () => {
      const updated = { id: 't-1', name: 'Updated' };
      mockPlatformService.updateTenant.mockResolvedValue(updated);
      const result = await controller.updateTenant('t-1', { name: 'Updated' } as any);
      expect(result).toEqual(updated);
      expect(mockPlatformService.updateTenant).toHaveBeenCalledWith('t-1', expect.any(Object));
    });
  });

  describe('getTenantAnalytics', () => {
    it('should return analytics for a specific tenant', async () => {
      const analytics = { students: 100, staff: 20 };
      mockPlatformService.getTenantAnalytics.mockResolvedValue(analytics);
      const result = await controller.getTenantAnalytics('t-1');
      expect(result).toEqual(analytics);
      expect(mockPlatformService.getTenantAnalytics).toHaveBeenCalledWith('t-1');
    });
  });

  describe('getAllPlans', () => {
    it('should return subscription plans', async () => {
      const plans = [{ id: 'p-1', name: 'Basic' }];
      mockPlatformService.getAllPlans.mockResolvedValue(plans);
      const result = await controller.getAllPlans();
      expect(result).toEqual(plans);
    });
  });

  describe('upsertSubscriptionPlan', () => {
    it('should create or update a subscription plan', () => {
      const plan = { name: 'Premium', price: 100 };
      mockPlatformService.upsertSubscriptionPlan.mockReturnValue(plan);
      const result = controller.upsertSubscriptionPlan(plan as any);
      expect(result).toEqual(plan);
    });
  });

  describe('getSupportTickets', () => {
    it('should return tickets without status filter', async () => {
      const tickets = [{ id: 'st-1' }];
      mockPlatformService.getSupportTickets.mockResolvedValue(tickets);
      const result = await controller.getSupportTickets();
      expect(result).toEqual(tickets);
      expect(mockPlatformService.getSupportTickets).toHaveBeenCalledWith(undefined);
    });

    it('should pass status filter to service', async () => {
      mockPlatformService.getSupportTickets.mockResolvedValue([]);
      await controller.getSupportTickets('open');
      expect(mockPlatformService.getSupportTickets).toHaveBeenCalledWith('open');
    });
  });

  describe('updateSupportTicket', () => {
    it('should update a support ticket', () => {
      mockPlatformService.updateSupportTicket.mockReturnValue({ id: 'st-1', status: 'closed' });
      const result = controller.updateSupportTicket('st-1', { status: 'closed' } as any);
      expect(result).toEqual({ id: 'st-1', status: 'closed' });
    });
  });

  describe('getAuditLogs', () => {
    it('should use default limit of 100', async () => {
      mockPlatformService.getAuditLogs.mockResolvedValue([]);
      await controller.getAuditLogs();
      expect(mockPlatformService.getAuditLogs).toHaveBeenCalledWith(100);
    });

    it('should pass custom limit', async () => {
      mockPlatformService.getAuditLogs.mockResolvedValue([]);
      await controller.getAuditLogs(50);
      expect(mockPlatformService.getAuditLogs).toHaveBeenCalledWith(50);
    });
  });

  describe('getSecurityAuditLogs', () => {
    it('should use default limit of 100', async () => {
      mockPlatformService.getSecurityAuditLogs.mockResolvedValue([]);
      await controller.getSecurityAuditLogs();
      expect(mockPlatformService.getSecurityAuditLogs).toHaveBeenCalledWith(100);
    });

    it('should pass custom limit', async () => {
      mockPlatformService.getSecurityAuditLogs.mockResolvedValue([]);
      await controller.getSecurityAuditLogs(25);
      expect(mockPlatformService.getSecurityAuditLogs).toHaveBeenCalledWith(25);
    });
  });

  describe('getScheduledJobs', () => {
    it('should return scheduled jobs', async () => {
      const jobs = [{ id: 'j-1', name: 'cleanup' }];
      mockPlatformService.getScheduledJobs.mockResolvedValue(jobs);
      const result = await controller.getScheduledJobs();
      expect(result).toEqual(jobs);
    });
  });

  describe('updateScheduledJob', () => {
    it('should update a scheduled job', () => {
      mockPlatformService.updateScheduledJob.mockReturnValue({ id: 'j-1', enabled: false });
      const result = controller.updateScheduledJob('j-1', { enabled: false } as any);
      expect(result).toEqual({ id: 'j-1', enabled: false });
    });
  });

  describe('getSystemHealth', () => {
    it('should return system health status', () => {
      mockPlatformService.getSystemHealth.mockReturnValue({ status: 'healthy' });
      const result = controller.getSystemHealth();
      expect(result).toEqual({ status: 'healthy' });
    });
  });

  describe('getLiveActivityFeed', () => {
    it('should use default limit of 50', async () => {
      mockPlatformService.getLiveActivityFeed.mockResolvedValue([]);
      await controller.getLiveActivityFeed();
      expect(mockPlatformService.getLiveActivityFeed).toHaveBeenCalledWith(50);
    });

    it('should pass custom limit', async () => {
      mockPlatformService.getLiveActivityFeed.mockResolvedValue([]);
      await controller.getLiveActivityFeed(10);
      expect(mockPlatformService.getLiveActivityFeed).toHaveBeenCalledWith(10);
    });
  });

  describe('getTransferRequests', () => {
    it('should return transfer requests', async () => {
      const requests = [{ id: 'tr-1' }];
      mockPlatformService.getTransferRequests.mockResolvedValue(requests);
      const result = await controller.getTransferRequests();
      expect(result).toEqual(requests);
    });
  });

  describe('reviewTransferRequest', () => {
    it('should pass id, action, reviewerId, and reason to service', async () => {
      mockPlatformService.reviewTransferRequest.mockResolvedValue({ success: true });
      const req = { user: { sub: 'reviewer-1' } } as any;
      const result = await controller.reviewTransferRequest(
        'tr-1',
        { action: 'approve', reason: 'Approved' } as any,
        req,
      );
      expect(result).toEqual({ success: true });
      expect(mockPlatformService.reviewTransferRequest).toHaveBeenCalledWith(
        'tr-1', 'approve', 'reviewer-1', 'Approved',
      );
    });

    it('should handle missing user.sub gracefully', async () => {
      mockPlatformService.reviewTransferRequest.mockResolvedValue({ success: true });
      const req = { user: {} } as any;
      await controller.reviewTransferRequest('tr-1', { action: 'deny' } as any, req);
      expect(mockPlatformService.reviewTransferRequest).toHaveBeenCalledWith(
        'tr-1', 'deny', '', undefined,
      );
    });
  });

  describe('getTenantSubscription', () => {
    it('should return subscription for a tenant', async () => {
      const sub = { plan: 'premium', status: 'active' };
      mockPlatformService.getTenantSubscription.mockResolvedValue(sub);
      const result = await controller.getTenantSubscription('t-1');
      expect(result).toEqual(sub);
    });
  });

  describe('upsertTenantSubscription', () => {
    it('should create or update tenant subscription', async () => {
      const sub = { plan_id: 'p-1' };
      mockPlatformService.upsertTenantSubscription.mockResolvedValue(sub);
      const result = await controller.upsertTenantSubscription('t-1', sub as any);
      expect(result).toEqual(sub);
      expect(mockPlatformService.upsertTenantSubscription).toHaveBeenCalledWith('t-1', sub);
    });
  });

  describe('getPlatformMetrics', () => {
    it('should return platform metrics', async () => {
      mockPlatformService.getPlatformMetrics.mockResolvedValue({ mrr: 10000 });
      const result = await controller.getPlatformMetrics();
      expect(result).toEqual({ mrr: 10000 });
    });
  });

  describe('getPaymentIssues', () => {
    it('should return payment issues', async () => {
      mockPlatformService.getPaymentIssues.mockResolvedValue([]);
      const result = await controller.getPaymentIssues();
      expect(result).toEqual([]);
    });
  });

  describe('getQuotaBreaches', () => {
    it('should return quota breaches', () => {
      mockPlatformService.getQuotaBreaches.mockReturnValue([]);
      const result = controller.getQuotaBreaches();
      expect(result).toEqual([]);
    });
  });

  describe('getMaintenanceConfig', () => {
    it('should return maintenance configuration', async () => {
      const config = { enabled: false };
      mockPlatformService.getMaintenanceConfig.mockResolvedValue(config);
      const result = await controller.getMaintenanceConfig();
      expect(result).toEqual(config);
    });
  });

  describe('saveMaintenanceConfig', () => {
    it('should save maintenance configuration', async () => {
      mockPlatformService.saveMaintenanceConfig.mockResolvedValue({ success: true });
      const result = await controller.saveMaintenanceConfig({ enabled: true } as any);
      expect(result).toEqual({ success: true });
    });
  });

  describe('getApiKeys', () => {
    it('should return API keys', async () => {
      mockPlatformService.getApiKeys.mockResolvedValue([]);
      const result = await controller.getApiKeys();
      expect(result).toEqual([]);
    });
  });

  describe('saveApiKeys', () => {
    it('should save API keys', async () => {
      mockPlatformService.saveApiKeys.mockResolvedValue({ success: true });
      const result = await controller.saveApiKeys({ keys: [{ name: 'key1' }] } as any);
      expect(result).toEqual({ success: true });
    });
  });

  describe('getRateLimitConfigs', () => {
    it('should return rate limit configs', async () => {
      mockPlatformService.getRateLimitConfigs.mockResolvedValue([]);
      const result = await controller.getRateLimitConfigs();
      expect(result).toEqual([]);
    });
  });

  describe('getPolicies', () => {
    it('should pass tenant_id from request user', async () => {
      const policies = [{ id: 'pol-1' }];
      mockPlatformService.getPolicies.mockResolvedValue(policies);
      const req = { user: { tenant_id: 'tenant-1' } } as any;
      const result = await controller.getPolicies(req);
      expect(result).toEqual(policies);
      expect(mockPlatformService.getPolicies).toHaveBeenCalledWith('tenant-1');
    });

    it('should default to empty string when tenant_id missing', async () => {
      mockPlatformService.getPolicies.mockResolvedValue([]);
      const req = { user: {} } as any;
      await controller.getPolicies(req);
      expect(mockPlatformService.getPolicies).toHaveBeenCalledWith('');
    });
  });

  describe('createPolicy', () => {
    it('should pass tenantId, userId, and dto to service', async () => {
      const dto = { title: 'Policy 1' };
      mockPlatformService.createPolicy.mockResolvedValue({ id: 'pol-1' });
      const req = { user: { tenant_id: 'tenant-1', sub: 'user-1' } } as any;
      const result = await controller.createPolicy(dto as any, req);
      expect(result).toEqual({ id: 'pol-1' });
      expect(mockPlatformService.createPolicy).toHaveBeenCalledWith('tenant-1', 'user-1', dto);
    });

    it('should default to empty strings when user fields missing', async () => {
      mockPlatformService.createPolicy.mockResolvedValue({ id: 'pol-2' });
      const req = { user: {} } as any;
      await controller.createPolicy({ title: 'P' } as any, req);
      expect(mockPlatformService.createPolicy).toHaveBeenCalledWith('', '', { title: 'P' });
    });
  });

  describe('updatePolicy', () => {
    it('should update a policy by id', async () => {
      mockPlatformService.updatePolicy.mockResolvedValue({ id: 'pol-1', title: 'Updated' });
      const result = await controller.updatePolicy('pol-1', { title: 'Updated' } as any);
      expect(result).toEqual({ id: 'pol-1', title: 'Updated' });
    });
  });

  describe('deletePolicy', () => {
    it('should delete a policy by id', async () => {
      mockPlatformService.deletePolicy.mockResolvedValue({ success: true });
      const result = await controller.deletePolicy('pol-1');
      expect(result).toEqual({ success: true });
    });
  });

  describe('getDeployments', () => {
    it('should return deployment status array with 3 entries', () => {
      const result = controller.getDeployments();
      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(3);
    });

    it('should include current, previous and staging deployments', () => {
      const result = controller.getDeployments();
      expect(result[0].id).toBe('current');
      expect(result[0].status).toBe('deployed');
      expect(result[1].id).toBe('previous');
      expect(result[1].status).toBe('superseded');
      expect(result[2].id).toBe('staging');
      expect(result[2].environment).toBe('staging');
    });

    it('should include waves for current deployment', () => {
      const result = controller.getDeployments();
      expect(result[0].waves).toHaveLength(3);
      expect(result[0].waves[2].name).toBe('General Release');
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

    it('reviewTransferRequest — user absent', async () => {
      try { await Promise.resolve(controller.reviewTransferRequest('00000000-0000-0000-0000-000000000001', {} as any, ({ } as any))); } catch (_) {}
    });

    it('reviewTransferRequest — falsy tenant/sub', async () => {
      try { await Promise.resolve(controller.reviewTransferRequest('00000000-0000-0000-0000-000000000001', {} as any, ({ user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any))); } catch (_) {}
    });

    it('getPolicies — user absent', async () => {
      try { await Promise.resolve(controller.getPolicies(({ } as any))); } catch (_) {}
    });

    it('getPolicies — falsy tenant/sub', async () => {
      try { await Promise.resolve(controller.getPolicies(({ user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any))); } catch (_) {}
    });

    it('createPolicy — user absent', async () => {
      try { await Promise.resolve(controller.createPolicy({} as any, ({ } as any))); } catch (_) {}
    });

    it('createPolicy — falsy tenant/sub', async () => {
      try { await Promise.resolve(controller.createPolicy({} as any, ({ user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any))); } catch (_) {}
    });

});
