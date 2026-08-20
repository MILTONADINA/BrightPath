import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { PlatformSystemController } from './platform-system.controller';
import { PlatformService } from './platform.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SaveApiKeysDto } from './dto/save-api-keys.dto';
import { presentApiKeys } from './platform-settings-enforcement.helper';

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

  /**
   * F1010 OVER-REACH — GET /platform/api-keys stamps the server-computed
   * `authenticates_requests` onto every item, and the portal round-trips that
   * SAME array straight back to PUT /platform/api-keys: useCreateApiKey,
   * useToggleApiKey and useDeleteApiKey in
   * apps/portal/src/hooks/usePlatformSettings/api-keys.ts each rebuild the list
   * from the GET response and call saveApiKeys(updatedKeys).
   *
   * The GLOBAL pipe (app-setup.ts) runs `whitelist: true` +
   * `forbidNonWhitelisted: true`, so a server-computed field the request DTO
   * does not declare 400s the WHOLE screen — add, disable and delete alike.
   * These drive the real pipe over the real GET payload.
   */
  describe('api keys GET -> edit -> PUT round-trip (F1010 over-reach)', () => {
    // Mirrors app-setup.ts exactly.
    const globalPipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const validateBody = (payload: unknown) =>
      globalPipe.transform(payload, {
        type: 'body',
        metatype: SaveApiKeysDto,
      }) as Promise<SaveApiKeysDto>;

    /** Byte-for-byte what GET /platform/api-keys serves for two stored keys. */
    const served = () =>
      presentApiKeys([
        {
          id: 'k1',
          name: 'CI',
          key_prefix: 'bp_live_',
          permissions: ['read'],
          last_used_at: null,
          created_at: '2026-01-01T00:00:00.000Z',
          expires_at: null,
          is_active: true,
          usage_count: 3,
        },
        {
          id: 'k2',
          name: 'Reporting',
          key_prefix: 'bp_live_',
          permissions: ['read', 'write'],
          last_used_at: '2026-02-02T00:00:00.000Z',
          created_at: '2026-01-02T00:00:00.000Z',
          expires_at: null,
          is_active: true,
          usage_count: 0,
        },
      ]);

    it('fixture guard: the served payload really does carry the label', () => {
      expect(served()[0].authenticates_requests).toBe(false);
      expect(served()[1].authenticates_requests).toBe(false);
    });

    it('REGRESSION: ADD — the round-tripped list plus a new key is accepted', async () => {
      const dto = await validateBody({
        keys: [
          ...served(),
          {
            id: 'k3',
            name: 'New Key',
            key_prefix: 'bp_new0...',
            permissions: ['read'],
            last_used_at: null,
            created_at: '2026-03-03T00:00:00.000Z',
            expires_at: null,
            is_active: true,
            usage_count: 0,
          },
        ],
      });

      await controller.saveApiKeys(dto);

      expect(platform.saveApiKeys).toHaveBeenCalledTimes(1);
      const forwarded = platform.saveApiKeys.mock.calls[0][0];
      expect(forwarded).toHaveLength(3);
      expect(forwarded.map((k: { id: string }) => k.id)).toEqual([
        'k1',
        'k2',
        'k3',
      ]);
    });

    it('REGRESSION: DISABLE — toggling is_active on a served key is accepted', async () => {
      const toggled = served().map((k) =>
        k.id === 'k1' ? { ...k, is_active: false } : k,
      );

      const dto = await validateBody({ keys: toggled });
      await controller.saveApiKeys(dto);

      const forwarded = platform.saveApiKeys.mock.calls[0][0];
      expect(forwarded).toHaveLength(2);
      expect(forwarded[0]).toMatchObject({ id: 'k1', is_active: false });
      expect(forwarded[1]).toMatchObject({ id: 'k2', is_active: true });
    });

    it('REGRESSION: DELETE — filtering one served key out is accepted', async () => {
      const remaining = served().filter((k) => k.id !== 'k1');

      const dto = await validateBody({ keys: remaining });
      await controller.saveApiKeys(dto);

      const forwarded = platform.saveApiKeys.mock.calls[0][0];
      expect(forwarded).toHaveLength(1);
      expect(forwarded[0]).toMatchObject({ id: 'k2', name: 'Reporting' });
    });

    it('PRESERVATION: an undeclared field is still rejected (mass assignment)', async () => {
      await expect(
        validateBody({
          keys: [{ name: 'CI', tenant_id: 'other-tenant', role: 'owner' }],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('PRESERVATION: a malformed item is still rejected', async () => {
      await expect(validateBody({ keys: [{ name: 42 }] })).rejects.toThrow(
        BadRequestException,
      );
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
