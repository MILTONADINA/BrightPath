import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { PlatformTenantsService } from './platform-tenants.service';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';

describe('PlatformTenantsService create/delete', () => {
  let service: PlatformTenantsService;
  let subscriptionCache: { invalidateTenantCache: jest.Mock };
  let prisma: {
    tenants: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      create: jest.Mock;
      delete: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      tenants: {
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(),
        delete: jest.fn(),
      },
      tenant_subscription: {
        findUnique: jest.fn(),
        update: jest.fn(),
        create: jest.fn(),
      },
      user_roles: { findFirst: jest.fn() },
      profiles: { findFirst: jest.fn() },
    };
    subscriptionCache = {
      invalidateTenantCache: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformTenantsService,
        { provide: PrismaService, useValue: prisma },
        { provide: SubscriptionCacheService, useValue: subscriptionCache },
      ],
    }).compile();
    service = module.get(PlatformTenantsService);
  });

  it('derives a slug from the name and creates with sane defaults', async () => {
    prisma.tenants.findUnique.mockResolvedValue(null);
    prisma.tenants.create.mockImplementation(({ data }) => ({
      id: 't-1',
      ...data,
    }));

    const res = await service.createTenant({
      name: 'Bright Academy!!',
      country_code: 'ke',
    });

    const arg = prisma.tenants.create.mock.calls[0][0].data;
    expect(arg.slug).toBe('bright-academy');
    expect(arg.country_code).toBe('KE');
    expect(arg.currency).toBe('KES');
    expect(arg.type).toBe('k12');
    expect(res.id).toBe('t-1');
  });

  it('suffixes the slug when the base slug is taken', async () => {
    prisma.tenants.findUnique
      .mockResolvedValueOnce({ id: 'existing' })
      .mockResolvedValueOnce(null);
    prisma.tenants.create.mockImplementation(({ data }) => data);

    const res = await service.createTenant({
      name: 'Acme',
      country_code: 'KE',
    });
    expect(res.slug).toBe('acme-1');
  });

  it('throws when no unique slug can be derived', async () => {
    prisma.tenants.findUnique.mockResolvedValue({ id: 'always-taken' });
    await expect(
      service.createTenant({ name: 'Dup', country_code: 'KE' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('deletes a tenant by id', async () => {
    prisma.tenants.delete.mockResolvedValue({ id: 'd-1' });
    const res = await service.deleteTenant('d-1');
    expect(prisma.tenants.delete).toHaveBeenCalledWith({
      where: { id: 'd-1' },
    });
    expect(res).toEqual({ success: true, id: 'd-1' });
  });

  it('paginates tenants and signals a multi-page first result', async () => {
    const rows = Array.from({ length: 100 }, (_, index) => ({
      id: `t-${index + 1}`,
    }));
    prisma.tenants.findMany.mockResolvedValue(rows);
    prisma.tenants.count.mockResolvedValue(250);

    const result = await service.getTenants(1, 100);

    expect(result.data).toHaveLength(100);
    expect(result.meta).toEqual({
      total: 250,
      page: 1,
      limit: 100,
      hasMore: true,
    });
    expect(prisma.tenants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 100, where: {} }),
    );
  });

  it('honours an explicit limit and search on an empty last page', async () => {
    prisma.tenants.count.mockResolvedValue(40);

    const result = await service.getTenants(2, 37, 'academy');

    expect(result.data).toEqual([]);
    expect(result.meta).toEqual({
      total: 40,
      page: 2,
      limit: 37,
      hasMore: false,
    });
    expect(prisma.tenants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 37,
        take: 37,
        where: { name: { contains: 'academy', mode: 'insensitive' } },
      }),
    );
  });

  it('preserves a single-page tenant result', async () => {
    prisma.tenants.findMany.mockResolvedValue([{ id: 'only' }]);
    prisma.tenants.count.mockResolvedValue(1);
    await expect(service.getTenants(1, 100)).resolves.toEqual({
      data: [{ id: 'only' }],
      meta: { total: 1, page: 1, limit: 100, hasMore: false },
    });
  });

  describe('upsertTenantSubscription cache invalidation', () => {
    // Locking test for FINDING [13]: the SubscriptionGuard caches
    // `sub:status:${tenantId}` for 60s, so a platform-admin subscription change
    // MUST invalidate that cache or the guard serves the stale status.
    it('invalidates the guard status cache after creating a subscription', async () => {
      prisma.tenant_subscription.findUnique.mockResolvedValue(null);
      prisma.tenant_subscription.create.mockResolvedValue({ id: 'sub-1' });
      await service.upsertTenantSubscription('t-1', {
        plan_id: 'p1',
        status: 'suspended',
      });
      expect(subscriptionCache.invalidateTenantCache).toHaveBeenCalledWith(
        't-1',
      );
    });

    it('invalidates the guard status cache after updating an existing subscription', async () => {
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        current_period_end: new Date(),
      });
      prisma.tenant_subscription.update.mockResolvedValue({ id: 'sub-1' });
      await service.upsertTenantSubscription('t-2', { plan_id: 'p2' });
      expect(subscriptionCache.invalidateTenantCache).toHaveBeenCalledWith(
        't-2',
      );
    });
  });
});
