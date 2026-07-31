import { CacheService } from '../cache/cache.service';
import { SubscriptionCacheService } from './subscription-cache.service';

describe('SubscriptionCacheService', () => {
  const cache = {
    isAvailable: jest.fn(),
    del: jest.fn(),
  };
  let service: SubscriptionCacheService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new SubscriptionCacheService(cache as unknown as CacheService);
  });

  it('deletes the tenant-scoped subscription status key', async () => {
    cache.isAvailable.mockReturnValue(true);
    cache.del.mockResolvedValue(undefined);

    await expect(service.invalidateTenantCache('tenant-1')).resolves.toBe(
      undefined,
    );

    expect(cache.del).toHaveBeenCalledWith('sub:status:tenant-1');
  });

  it('does nothing without a tenant or an available cache', async () => {
    cache.isAvailable.mockReturnValue(false);

    await service.invalidateTenantCache('');
    await service.invalidateTenantCache('tenant-1');

    expect(cache.del).not.toHaveBeenCalled();
  });

  it('does not make a successful write fail when cache deletion fails', async () => {
    cache.isAvailable.mockReturnValue(true);
    cache.del.mockRejectedValue(new Error('cache unavailable'));

    await expect(service.invalidateTenantCache('tenant-1')).resolves.toBe(
      undefined,
    );
  });
});
