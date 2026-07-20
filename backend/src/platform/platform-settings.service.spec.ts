import { Test, TestingModule } from '@nestjs/testing';
import { PlatformSettingsService } from './platform-settings.service';
import { CacheService } from '../cache/cache.service';
import { PrismaService } from '../prisma/prisma.service';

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
    expect(await service.getApiKeys()).toEqual([{ id: 'k9' }]);
    expect(prisma.system_settings.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: null, category: 'platform', key: 'apikeys' },
      select: { value: true },
    });
  });
});
