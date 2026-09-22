import { Test, TestingModule } from '@nestjs/testing';
import { CacheService } from '../cache/cache.service';
import { PrismaService } from '../prisma/prisma.service';
import { PlatformSettingsService } from './platform-settings.service';

describe('PlatformSettingsService legacy API-key diagnostics', () => {
  let service: PlatformSettingsService;
  let cache: { get: jest.Mock; set: jest.Mock };
  let prisma: { system_settings: { findFirst: jest.Mock } };

  beforeEach(async () => {
    cache = { get: jest.fn(), set: jest.fn() };
    prisma = { system_settings: { findFirst: jest.fn() } };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformSettingsService,
        { provide: CacheService, useValue: cache },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(PlatformSettingsService);
  });

  it('reads durable legacy metadata on a cold serverless instance', async () => {
    cache.get.mockResolvedValue(null);
    prisma.system_settings.findFirst.mockResolvedValue({
      value: [{ id: 'legacy-1', name: 'CI', key_prefix: 'bp_old' }],
    });

    await expect(service.getApiKeys()).resolves.toEqual([
      {
        id: 'legacy-1',
        name: 'CI',
        key_prefix: 'bp_old',
        authenticates_requests: false,
      },
    ]);
    expect(prisma.system_settings.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: null, category: 'platform', key: 'apikeys' },
      select: { value: true },
    });
  });

  it('uses the cache as a read-through diagnostic', async () => {
    cache.get.mockResolvedValue([{ id: 'cached-1' }]);

    await expect(service.getApiKeys()).resolves.toEqual([
      { id: 'cached-1', authenticates_requests: false },
    ]);
    expect(prisma.system_settings.findFirst).not.toHaveBeenCalled();
  });

  it('strips every known secret field and overrides stale enforcement truth', async () => {
    cache.get.mockResolvedValue([
      {
        id: 'legacy-secret',
        key: 'raw-key',
        secret: 'raw-secret',
        token: 'raw-token',
        api_key: 'raw-api-key',
        apiKey: 'raw-apiKey',
        apiSecret: 'raw-apiSecret',
        api_secret: 'raw-api-secret',
        plaintext_key: 'raw-plaintext',
        raw_key: 'raw',
        authenticates_requests: true,
      },
    ]);

    const result = await service.getApiKeys();

    expect(result).toEqual([
      { id: 'legacy-secret', authenticates_requests: false },
    ]);
    expect(JSON.stringify(result)).not.toContain('raw-');
  });

  it('returns an empty inventory when no legacy setting exists', async () => {
    cache.get.mockResolvedValue(null);
    prisma.system_settings.findFirst.mockResolvedValue(null);

    await expect(service.getApiKeys()).resolves.toEqual([]);
  });
});
