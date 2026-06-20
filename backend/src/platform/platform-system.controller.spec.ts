import { Test, TestingModule } from '@nestjs/testing';
import { PlatformSystemController } from './platform-system.controller';
import { PlatformService } from './platform.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('PlatformSystemController', () => {
  let controller: PlatformSystemController;
  let platform: Record<string, jest.Mock>;

  beforeEach(async () => {
    platform = {
      getMaintenanceConfig: jest.fn(),
      saveMaintenanceConfig: jest.fn(),
      getApiKeys: jest.fn(),
      saveApiKeys: jest.fn(),
      getRateLimitConfigs: jest.fn(),
      updateRateLimitConfig: jest.fn(),
      getSystemHealth: jest.fn(),
      getLiveActivityFeed: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PlatformSystemController],
      providers: [{ provide: PlatformService, useValue: platform }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(PlatformSystemController);
  });

  afterEach(() => jest.clearAllMocks());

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
        scheduled_start: '2026-01-01T00:00:00.000Z',
        scheduled_end: '2026-01-01T02:00:00.000Z',
        allowed_ips: ['10.0.0.1'],
      } as any);
      expect(platform.saveMaintenanceConfig).toHaveBeenCalledWith({
        enabled: true,
        message: 'down',
        scheduled_start: '2026-01-01T00:00:00.000Z',
        scheduled_end: '2026-01-01T02:00:00.000Z',
        allowed_ips: ['10.0.0.1'],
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

    it('updateRateLimitConfig forwards id + dto and returns the updated item', async () => {
      platform.updateRateLimitConfig.mockResolvedValue({
        id: 'rl-1',
        max_requests: 50,
      });
      const result = await controller.updateRateLimitConfig('rl-1', {
        max_requests: 50,
      } as any);
      expect(platform.updateRateLimitConfig).toHaveBeenCalledWith('rl-1', {
        max_requests: 50,
      });
      expect(result).toEqual({ id: 'rl-1', max_requests: 50 });
    });

    it('updateRateLimitConfig 404s when the config id is unknown', async () => {
      platform.updateRateLimitConfig.mockResolvedValue(null);
      await expect(
        controller.updateRateLimitConfig('missing', { max_requests: 1 } as any),
      ).rejects.toThrow('Rate limit config not found');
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
