import { Test, TestingModule } from '@nestjs/testing';
import { PlatformSettingsService } from './platform-settings.service';
import { CacheService } from '../cache/cache.service';

describe('PlatformSettingsService.updateRateLimitConfig', () => {
  let service: PlatformSettingsService;
  let cache: { get: jest.Mock; set: jest.Mock };

  beforeEach(async () => {
    cache = { get: jest.fn(), set: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformSettingsService,
        { provide: CacheService, useValue: cache },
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
});
