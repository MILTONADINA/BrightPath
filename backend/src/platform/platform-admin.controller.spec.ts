import { Test, TestingModule } from '@nestjs/testing';
import { PlatformAdminController } from './platform-admin.controller';
import { PlatformService } from './platform.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('PlatformAdminController', () => {
  let controller: PlatformAdminController;
  let platform: Record<string, jest.Mock>;

  beforeEach(async () => {
    platform = {
      getSupportTickets: jest.fn(),
      updateSupportTicket: jest.fn(),
      getAuditLogs: jest.fn(),
      getSecurityAuditLogs: jest.fn(),
      getScheduledJobs: jest.fn(),
      updateScheduledJob: jest.fn(),
      getTransferRequests: jest.fn(),
      reviewTransferRequest: jest.fn(),
      getMaintenanceConfig: jest.fn(),
      saveMaintenanceConfig: jest.fn(),
      getApiKeys: jest.fn(),
      saveApiKeys: jest.fn(),
      getRateLimitConfigs: jest.fn(),
      getSystemHealth: jest.fn(),
      getLiveActivityFeed: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PlatformAdminController],
      providers: [{ provide: PlatformService, useValue: platform }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(PlatformAdminController);
  });

  afterEach(() => jest.clearAllMocks());

  describe('support tickets', () => {
    it('getSupportTickets passes status filter', async () => {
      platform.getSupportTickets.mockResolvedValue([{ id: 't1' }]);
      const result = await controller.getSupportTickets('open');
      expect(platform.getSupportTickets).toHaveBeenCalledWith('open');
      expect(result).toEqual([{ id: 't1' }]);
    });

    it('getSupportTickets allows undefined status', async () => {
      await controller.getSupportTickets(undefined);
      expect(platform.getSupportTickets).toHaveBeenCalledWith(undefined);
    });

    it('updateSupportTicket forwards id and body', () => {
      platform.updateSupportTicket.mockReturnValue({
        id: '1',
        status: 'closed',
      });
      const result = controller.updateSupportTicket('uuid-1', {
        status: 'closed',
      } as any);
      expect(platform.updateSupportTicket).toHaveBeenCalledWith('uuid-1', {
        status: 'closed',
      });
      expect(result).toEqual({ id: '1', status: 'closed' });
    });
  });

  describe('audit logs', () => {
    it('getAuditLogs forwards limit', async () => {
      await controller.getAuditLogs(50);
      expect(platform.getAuditLogs).toHaveBeenCalledWith(50);
    });

    it('getAuditLogs uses default limit 100 when not provided', async () => {
      await controller.getAuditLogs();
      expect(platform.getAuditLogs).toHaveBeenCalledWith(100);
    });

    it('getSecurityAuditLogs forwards limit', async () => {
      await controller.getSecurityAuditLogs(25);
      expect(platform.getSecurityAuditLogs).toHaveBeenCalledWith(25);
    });

    it('getSecurityAuditLogs uses default limit 100 when not provided', async () => {
      await controller.getSecurityAuditLogs();
      expect(platform.getSecurityAuditLogs).toHaveBeenCalledWith(100);
    });
  });

  describe('scheduled jobs', () => {
    it('getScheduledJobs delegates', async () => {
      platform.getScheduledJobs.mockResolvedValue(['job-1']);
      const result = await controller.getScheduledJobs();
      expect(result).toEqual(['job-1']);
    });

    it('updateScheduledJob forwards id and body', () => {
      controller.updateScheduledJob('uuid-1', { enabled: true } as any);
      expect(platform.updateScheduledJob).toHaveBeenCalledWith('uuid-1', {
        enabled: true,
      });
    });
  });

  describe('transfer requests', () => {
    it('getTransferRequests delegates', async () => {
      platform.getTransferRequests.mockResolvedValue([{ id: 'tr1' }]);
      const result = await controller.getTransferRequests();
      expect(result).toEqual([{ id: 'tr1' }]);
    });

    it('reviewTransferRequest passes reviewerId from request', async () => {
      const req = { user: { sub: 'reviewer-1' } } as any;
      await controller.reviewTransferRequest(
        'uuid-1',
        { action: 'approve', reason: 'OK' } as any,
        req,
      );
      expect(platform.reviewTransferRequest).toHaveBeenCalledWith(
        'uuid-1',
        'approve',
        'reviewer-1',
        'OK',
      );
    });

    it('reviewTransferRequest falls back to empty reviewerId when user.sub missing', async () => {
      const req = { user: undefined } as any;
      await controller.reviewTransferRequest(
        'uuid-1',
        { action: 'reject' } as any,
        req,
      );
      expect(platform.reviewTransferRequest).toHaveBeenCalledWith(
        'uuid-1',
        'reject',
        '',
        undefined,
      );
    });

    it('reviewTransferRequest falls back to empty reviewerId when user is missing entirely', async () => {
      const req = {} as any;
      await controller.reviewTransferRequest(
        'uuid-1',
        { action: 'approve' } as any,
        req,
      );
      expect(platform.reviewTransferRequest).toHaveBeenCalledWith(
        'uuid-1',
        'approve',
        '',
        undefined,
      );
    });
  });

  describe('maintenance config', () => {
    it('getMaintenanceConfig delegates', async () => {
      platform.getMaintenanceConfig.mockResolvedValue({ enabled: false });
      const result = await controller.getMaintenanceConfig();
      expect(result).toEqual({ enabled: false });
    });

    it('saveMaintenanceConfig forwards dto', async () => {
      await controller.saveMaintenanceConfig({
        enabled: true,
        message: 'down',
      } as any);
      expect(platform.saveMaintenanceConfig).toHaveBeenCalledWith({
        enabled: true,
        message: 'down',
      });
    });
  });

  describe('api keys', () => {
    it('getApiKeys delegates', async () => {
      platform.getApiKeys.mockResolvedValue([{ id: '1' }]);
      const result = await controller.getApiKeys();
      expect(result).toEqual([{ id: '1' }]);
    });

    it('saveApiKeys forwards keys array', async () => {
      const keys = [{ name: 'k1', value: 'v1' }];
      await controller.saveApiKeys({ keys } as any);
      expect(platform.saveApiKeys).toHaveBeenCalledWith(keys);
    });
  });

  describe('rate limit configs', () => {
    it('delegates', async () => {
      platform.getRateLimitConfigs.mockResolvedValue([{ route: '/api' }]);
      const result = await controller.getRateLimitConfigs();
      expect(result).toEqual([{ route: '/api' }]);
    });
  });

  describe('system endpoints', () => {
    it('getSystemHealth delegates', () => {
      platform.getSystemHealth.mockReturnValue({ status: 'ok' });
      expect(controller.getSystemHealth()).toEqual({ status: 'ok' });
    });

    it('getLiveActivityFeed forwards limit', async () => {
      await controller.getLiveActivityFeed(20);
      expect(platform.getLiveActivityFeed).toHaveBeenCalledWith(20);
    });

    it('getLiveActivityFeed defaults to 50', async () => {
      await controller.getLiveActivityFeed();
      expect(platform.getLiveActivityFeed).toHaveBeenCalledWith(50);
    });
  });

  describe('getDeployments', () => {
    it('returns three static deployment entries', () => {
      const deployments = controller.getDeployments();
      expect(deployments).toHaveLength(3);
      const ids = deployments.map((d) => d.id);
      expect(ids).toEqual(['current', 'previous', 'staging']);
    });

    it('current deployment has 3 wave entries with progress data', () => {
      const [current] = controller.getDeployments();
      expect(current.waves).toHaveLength(3);
      expect(current.environment).toBe('production');
      expect(current.status).toBe('deployed');
    });

    it('staging deployment is in testing status with no waves', () => {
      const [, , staging] = controller.getDeployments();
      expect(staging.environment).toBe('staging');
      expect(staging.status).toBe('testing');
      expect(staging.waves).toEqual([]);
    });

    it('emits ISO timestamps for deployed_at', () => {
      const deployments = controller.getDeployments();
      for (const d of deployments) {
        expect(() => new Date(d.deployed_at).toISOString()).not.toThrow();
      }
    });
  });
});
