import { Test, TestingModule } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
import { PlatformSettingsService } from './platform-settings.service';
import { CacheService } from '../cache/cache.service';
import { PrismaService } from '../prisma/prisma.service';
import { SaveApiKeysDto } from './dto/save-api-keys.dto';

describe('PlatformSettingsService.updateRateLimitConfig', () => {
  let service: PlatformSettingsService;
  let cache: { get: jest.Mock; set: jest.Mock };
  let prisma: {
    system_settings: {
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
  };

  beforeEach(async () => {
    cache = { get: jest.fn(), set: jest.fn() };
    // R65: config is now DURABLY persisted to system_settings (tenant_id=null),
    // with the cache only a read-through. Default: no existing row → create path.
    prisma = {
      system_settings: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'ss-1' }),
        update: jest.fn().mockResolvedValue({ id: 'ss-1' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformSettingsService,
        { provide: CacheService, useValue: cache },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(PlatformSettingsService);
  });

  it('merges the matching config item and persists the array', async () => {
    cache.get.mockResolvedValue([
      { id: 'rl-1', max_requests: 10, scope: 'ip' },
      { id: 'rl-2', max_requests: 20, scope: 'tenant' },
    ]);

    const result = await service.updateRateLimitConfig('rl-1', {
      max_requests: 99,
    });

    expect(result).toMatchObject({ id: 'rl-1', max_requests: 99, scope: 'ip' });
    expect(result?.updated_at).toBeDefined();
    const saved = cache.set.mock.calls[0][1];
    expect(saved[0].max_requests).toBe(99);
    expect(saved[1]).toEqual({ id: 'rl-2', max_requests: 20, scope: 'tenant' });
  });

  it('returns null (and does not write) when the id is unknown', async () => {
    cache.get.mockResolvedValue([{ id: 'rl-1', max_requests: 10 }]);
    const result = await service.updateRateLimitConfig('nope', {
      max_requests: 5,
    });
    expect(result).toBeNull();
    expect(cache.set).not.toHaveBeenCalled();
  });

  it('cannot be id-overridden via the patch body', async () => {
    cache.get.mockResolvedValue([{ id: 'rl-1', max_requests: 10 }]);
    const result = await service.updateRateLimitConfig('rl-1', {
      id: 'attacker',
      max_requests: 1,
    });
    expect(result?.id).toBe('rl-1');
  });

  it('R65: saveApiKeys DURABLY persists to system_settings (not just the cache)', async () => {
    prisma.system_settings.findFirst.mockResolvedValue(null); // no prior row
    await service.saveApiKeys([{ id: 'k1', name: 'CI' }]);
    // Durable DB write to a platform-global (tenant_id=null) row...
    expect(prisma.system_settings.create).toHaveBeenCalledWith({
      data: {
        tenant_id: null,
        category: 'platform',
        key: 'apikeys',
        value: [{ id: 'k1', name: 'CI' }],
      },
    });
    // ...and the cache is refreshed (read-through), not the sole store.
    expect(cache.set).toHaveBeenCalledWith('system:apikeys', [
      { id: 'k1', name: 'CI' },
    ]);
  });

  it('R65: getApiKeys falls back to the DB row on a cache miss (cold instance)', async () => {
    cache.get.mockResolvedValue(null); // cold/other serverless instance
    prisma.system_settings.findFirst.mockResolvedValue({
      value: [{ id: 'k9' }],
    });
    expect(await service.getApiKeys()).toEqual([
      { id: 'k9', authenticates_requests: false },
    ]);
    expect(prisma.system_settings.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: null, category: 'platform', key: 'apikeys' },
      select: { value: true },
    });
  });

  /**
   * F1010 — the routed platform API-key screen persisted whatever the client
   * sent into system_settings and served it straight back, while no request
   * path authenticates with an API key at all.
   */
  describe('API keys (F1010)', () => {
    const SECRET = 'bp_live_SECRET_FIXTURE_9f2c';

    it('REGRESSION: saveApiKeys never persists the raw secret', async () => {
      await service.saveApiKeys([
        {
          id: 'k1',
          name: 'CI',
          key: SECRET,
          key_prefix: 'bp_live_',
          permissions: ['read'],
        },
      ]);

      const persisted =
        prisma.system_settings.create.mock.calls[0][0].data.value;
      expect(persisted).toEqual([
        {
          id: 'k1',
          name: 'CI',
          key_prefix: 'bp_live_',
          permissions: ['read'],
        },
      ]);
      expect(JSON.stringify(persisted)).not.toContain(SECRET);
    });

    it('REGRESSION: the secret never reaches the read-through cache either', async () => {
      await service.saveApiKeys([{ id: 'k1', name: 'CI', secret: SECRET }]);

      expect(cache.set).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(cache.set.mock.calls[0][1])).not.toContain(SECRET);
    });

    it('REGRESSION: getApiKeys redacts a secret an earlier release already stored', async () => {
      cache.get.mockResolvedValue([
        { id: 'k9', name: 'legacy', key: SECRET, key_prefix: 'bp_live_' },
      ]);

      const keys = await service.getApiKeys();

      expect(keys).toHaveLength(1);
      expect(keys[0]).not.toHaveProperty('key');
      expect(JSON.stringify(keys)).not.toContain(SECRET);
    });

    it('REGRESSION: every returned key states that it authenticates nothing', async () => {
      cache.get.mockResolvedValue([{ id: 'k9', name: 'legacy' }]);

      const keys = await service.getApiKeys();

      expect(keys).toHaveLength(1);
      expect(keys[0].authenticates_requests).toBe(false);
    });

    it('PRESERVATION: non-secret metadata still round-trips to the client', async () => {
      cache.get.mockResolvedValue([
        {
          id: 'k1',
          name: 'CI',
          key_prefix: 'bp_live_',
          permissions: ['read'],
          is_active: true,
        },
      ]);

      const keys = await service.getApiKeys();

      expect(keys).toHaveLength(1);
      expect(keys[0]).toMatchObject({
        id: 'k1',
        name: 'CI',
        key_prefix: 'bp_live_',
        permissions: ['read'],
        is_active: true,
      });
    });

    it('PRESERVATION: an empty key list still reads back as an empty list', async () => {
      cache.get.mockResolvedValue(null);
      prisma.system_settings.findFirst.mockResolvedValue(null);

      expect(await service.getApiKeys()).toEqual([]);
    });

    /**
     * The F1010 label is stamped by GET, and the screen is a replace-list flow,
     * so the label lands back on PUT. It must survive the global pipe AND never
     * become persisted state — otherwise today's `false` outlives the code that
     * computed it.
     */
    describe('GET -> edit -> PUT full cycle', () => {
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

      const persistedValue = () =>
        prisma.system_settings.create.mock.calls[0][0].data.value;

      it('REGRESSION: the exact GET payload saves, and stores no computed field', async () => {
        cache.get.mockResolvedValue([
          {
            id: 'k1',
            name: 'CI',
            key_prefix: 'bp_live_',
            permissions: ['read'],
            is_active: true,
            usage_count: 3,
          },
        ]);
        const served = await service.getApiKeys();
        expect(served[0].authenticates_requests).toBe(false); // fixture guard
        cache.set.mockClear();

        // Exactly what the portal PUTs back after toggling the key off.
        const dto = await validateBody({
          keys: served.map((k) => ({ ...k, is_active: false })),
        });
        await service.saveApiKeys(
          dto.keys as unknown as Array<Record<string, unknown>>,
        );

        expect(persistedValue()).toEqual([
          {
            id: 'k1',
            name: 'CI',
            key_prefix: 'bp_live_',
            permissions: ['read'],
            is_active: false,
            usage_count: 3,
          },
        ]);
        expect(persistedValue()[0]).not.toHaveProperty(
          'authenticates_requests',
        );
        expect(cache.set.mock.calls[0][1][0]).not.toHaveProperty(
          'authenticates_requests',
        );
      });

      it('REGRESSION: a forged authenticates_requests:true cannot be persisted', async () => {
        const dto = await validateBody({
          keys: [{ id: 'k1', name: 'CI', authenticates_requests: true }],
        });
        await service.saveApiKeys(
          dto.keys as unknown as Array<Record<string, unknown>>,
        );

        expect(persistedValue()).toEqual([{ id: 'k1', name: 'CI' }]);
      });

      it('REGRESSION: a stored true is never served back as true', async () => {
        cache.get.mockResolvedValue([
          { id: 'k1', name: 'legacy', authenticates_requests: true },
        ]);

        const keys = await service.getApiKeys();

        expect(keys[0].authenticates_requests).toBe(false);
      });

      it('PRESERVATION: the saved list reads back with the label restored', async () => {
        cache.get.mockResolvedValue(null);
        prisma.system_settings.findFirst.mockResolvedValue({
          value: [{ id: 'k1', name: 'CI', is_active: false }],
        });

        expect(await service.getApiKeys()).toEqual([
          {
            id: 'k1',
            name: 'CI',
            is_active: false,
            authenticates_requests: false,
          },
        ]);
      });
    });
  });

  /**
   * F1011 — nothing throttles requests from these rows. AppThrottlerGuard does,
   * from THROTTLE_SHORT/MEDIUM/LONG at bootstrap, so a saved config must not be
   * presented as a live limit.
   */
  describe('rate limits (F1011)', () => {
    it('REGRESSION: every returned config is marked as not enforced', async () => {
      cache.get.mockResolvedValue([
        { id: 'rl-1', endpoint_key: '/auth/login', max_requests: 5 },
      ]);

      const configs = await service.getRateLimitConfigs();

      expect(configs).toHaveLength(1);
      expect(configs[0].enforced).toBe(false);
    });

    it('REGRESSION: the patched item comes back marked as not enforced', async () => {
      cache.get.mockResolvedValue([{ id: 'rl-1', max_requests: 10 }]);

      const updated = await service.updateRateLimitConfig('rl-1', {
        max_requests: 5,
      });

      expect(updated).not.toBeNull();
      expect(updated?.enforced).toBe(false);
    });

    it('PRESERVATION: the persisted array stays exactly what the admin authored', async () => {
      cache.get.mockResolvedValue([
        { id: 'rl-1', max_requests: 10, scope: 'ip' },
        { id: 'rl-2', max_requests: 20, scope: 'tenant' },
      ]);

      await service.updateRateLimitConfig('rl-1', { max_requests: 99 });

      const persisted = cache.set.mock.calls[0][1];
      expect(persisted).toHaveLength(2);
      expect(persisted[0]).not.toHaveProperty('enforced');
      expect(persisted[0].max_requests).toBe(99);
      expect(persisted[1]).toEqual({
        id: 'rl-2',
        max_requests: 20,
        scope: 'tenant',
      });
    });

    it('PRESERVATION: the authored fields still round-trip to the client', async () => {
      cache.get.mockResolvedValue([
        { id: 'rl-1', endpoint_key: '/auth/login', max_requests: 5 },
      ]);

      const configs = await service.getRateLimitConfigs();

      expect(configs[0]).toMatchObject({
        id: 'rl-1',
        endpoint_key: '/auth/login',
        max_requests: 5,
      });
    });

    it('PRESERVATION: an empty rate-limit list still reads back as an empty list', async () => {
      cache.get.mockResolvedValue(null);
      prisma.system_settings.findFirst.mockResolvedValue(null);

      expect(await service.getRateLimitConfigs()).toEqual([]);
    });
  });
});
