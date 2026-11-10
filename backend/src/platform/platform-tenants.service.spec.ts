import { Test, TestingModule } from '@nestjs/testing';
import { PlatformTenantsService } from './platform-tenants.service';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { encodeCreatedAtCursor } from '../common/keyset-pagination.helper';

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
      update: jest.Mock;
    };
    platform_reserved_slugs: { findMany: jest.Mock };
    tenant_domain_claims: { findFirst: jest.Mock; create: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      tenants: {
        findUnique: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(),
        delete: jest.fn(),
      },
      tenant_subscription: {
        findUnique: jest.fn(),
        update: jest.fn((args: unknown) => ({ args })),
        create: jest.fn((args: unknown) => ({ args })),
      },
      $transaction: jest.fn(async (arg: unknown) =>
        typeof arg === 'function' ? arg(prisma) : arg,
      ),
      user_roles: { findFirst: jest.fn() },
      profiles: { findFirst: jest.fn() },
      tenant_domain_claims: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(({ data }) => ({ id: 'claim-1', ...data })),
      },
      // The PLATFORM_CATALOGUE reserved-slug table (O-36-3); seeded words only.
      platform_reserved_slugs: {
        findMany: jest
          .fn()
          .mockResolvedValue(
            [
              'platform',
              'auth',
              'api',
              'admin',
              'www',
              'mail',
              'app',
              'support',
              'status',
              'billing',
            ].map((slug) => ({ slug })),
          ),
      },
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

  it('FR-024: suffixes a name-derived slug only after the unique constraint rejects the base', async () => {
    // The unique constraint, not a findUnique pre-check, decides the collision.
    prisma.tenants.create
      .mockRejectedValueOnce(
        Object.assign(new Error('unique'), { code: 'P2002' }),
      )
      .mockImplementationOnce(({ data }) => data);

    const res = await service.createTenant({
      name: 'Acme',
      country_code: 'KE',
    });
    expect(res.slug).toBe('acme-1');
    expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
  });

  it('FR-024: a derived slug that stays taken reports a typed conflict, not a 500', async () => {
    prisma.tenants.create.mockRejectedValue(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    );
    await expect(
      service.createTenant({ name: 'Dup', country_code: 'KE' }),
    ).rejects.toMatchObject({ code: 'TENANT.SLUG.CONFLICT' });
  });

  it('FR-024/O-36-3: a slug held in the reserved catalogue is refused before any tenant write', async () => {
    await expect(
      service.createTenant({
        name: 'Billing School',
        slug: 'billing',
        country_code: 'KE',
      }),
    ).rejects.toMatchObject({ code: 'TENANT.SLUG.CONFLICT' });
    expect(prisma.platform_reserved_slugs.findMany).toHaveBeenCalled();
    expect(prisma.tenants.create).not.toHaveBeenCalled();
  });

  it('BP-TENANT-DOMAIN-VERIFY-001 FR-021: a custom domain at creation is a pending claim and tenants.domain is not set', async () => {
    prisma.tenants.create.mockImplementation(({ data }) => ({
      id: 't-9',
      ...data,
    }));

    await service.createTenant({
      name: 'Claim School',
      country_code: 'KE',
      custom_domain: 'school.example.org',
    });

    const tenantData = prisma.tenants.create.mock.calls[0][0].data;
    expect(tenantData).not.toHaveProperty('domain');
    expect(prisma.tenant_domain_claims.create).toHaveBeenCalledTimes(1);
    expect(
      prisma.tenant_domain_claims.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't-9',
      domain: 'school.example.org',
      state: 'PENDING',
    });
  });

  it('BP-TENANT-DOMAIN-VERIFY-001 FR-021: a refused custom-domain claim fails the creation, not a silent tenant', async () => {
    prisma.tenants.create.mockImplementation(({ data }) => ({
      id: 't-11',
      ...data,
    }));
    prisma.tenant_domain_claims.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'other' });
    await expect(
      service.createTenant({
        name: 'Taken Domain School',
        country_code: 'KE',
        custom_domain: 'taken.example.org',
      }),
    ).rejects.toMatchObject({ code: 'DOMAIN.CLAIM.CONFLICT' });
  });

  it('BP-TENANT-DOMAIN-VERIFY-001 FR-021: a tenant created without a domain issues no claim', async () => {
    prisma.tenants.create.mockImplementation(({ data }) => ({
      id: 't-10',
      ...data,
    }));
    await service.createTenant({ name: 'Plain School', country_code: 'KE' });
    expect(prisma.tenant_domain_claims.create).not.toHaveBeenCalled();
  });

  it('REGRESSION: reactivating a tenant clears is_active, not just status', async () => {
    // assertTenantActive refuses on EITHER signal and the decommission write
    // sets both, but PATCH wrote status alone and UpdateTenantDto has no
    // is_active field — so nothing could ever clear the flag and a
    // "reversible" decommission locked out an entire school permanently,
    // recoverable only by direct SQL.
    prisma.tenants.update.mockResolvedValue({ id: 't-1' });

    await service.updateTenant('t-1', { status: 'active' });

    expect(prisma.tenants.update).toHaveBeenCalledWith({
      where: { id: 't-1' },
      data: expect.objectContaining({ status: 'active', is_active: true }),
    });
  });

  it('keeps is_active false when the status is itself an inactive one', async () => {
    prisma.tenants.update.mockResolvedValue({ id: 't-1' });

    await service.updateTenant('t-1', { status: 'suspended' });

    expect(prisma.tenants.update).toHaveBeenCalledWith({
      where: { id: 't-1' },
      data: expect.objectContaining({ status: 'suspended', is_active: false }),
    });
  });

  it('does not touch is_active when the caller is not changing status', async () => {
    prisma.tenants.update.mockResolvedValue({ id: 't-1' });

    await service.updateTenant('t-1', { name: 'Renamed' });

    const data = prisma.tenants.update.mock.calls.at(-1)![0].data;
    expect(data).not.toHaveProperty('is_active');
  });

  it('REGRESSION: DECOMMISSIONS a tenant instead of hard-deleting it', async () => {
    // 325 tables carry ON DELETE CASCADE to tenants(id), so the old
    // prisma.tenants.delete() erased an entire school — students, grades,
    // payments, medical records — from one unconfirmed DELETE, with no
    // dependant count and nothing to restore from (tenants has no deleted_at).
    // This spec previously ASSERTED that behaviour, which is how it survived.
    prisma.tenants.findUnique.mockResolvedValue({ id: 'd-1' });
    prisma.tenants.update.mockResolvedValue({ id: 'd-1' });

    const res = await service.deleteTenant('d-1');

    expect(prisma.tenants.delete).not.toHaveBeenCalled();
    expect(prisma.tenants.update).toHaveBeenCalledWith({
      where: { id: 'd-1' },
      data: expect.objectContaining({
        status: 'decommissioned',
        is_active: false,
      }),
    });
    expect(res).toEqual({ success: true, id: 'd-1', decommissioned: true });
  });

  it('404s an unknown tenant rather than reporting a successful no-op', async () => {
    prisma.tenants.findUnique.mockResolvedValue(null);
    await expect(service.deleteTenant('nope')).rejects.toThrow(
      'Tenant not found',
    );
    expect(prisma.tenants.update).not.toHaveBeenCalled();
  });

  it('cursor-paginates tenants and signals a multi-page first result', async () => {
    const rows = Array.from({ length: 101 }, (_, index) => ({
      id: `t-${index + 1}`,
      created_at: new Date('2026-01-01T00:00:00.000Z'),
    }));
    prisma.tenants.findMany.mockResolvedValue(rows);
    prisma.tenants.count.mockResolvedValue(250);

    const result = await service.getTenants(100);

    expect(result.data).toHaveLength(100);
    expect(result.data.at(-1)?.id).toBe('t-100');
    expect(result.meta).toMatchObject({
      total: 250,
      limit: 100,
      hasMore: true,
    });
    expect(result.meta.nextCursor).toEqual(expect.any(String));
    expect(prisma.tenants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 101, where: {} }),
    );
  });

  it('honours an explicit limit, search, and cursor on an empty page', async () => {
    prisma.tenants.count.mockResolvedValue(40);
    const after = encodeCreatedAtCursor({
      id: 't-37',
      created_at: new Date('2026-01-02T00:00:00.000Z'),
    });

    const result = await service.getTenants(37, 'academy', after);

    expect(result.data).toEqual([]);
    expect(result.meta).toEqual({
      total: 40,
      limit: 37,
      hasMore: false,
      nextCursor: null,
    });
    expect(prisma.tenants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 38,
        where: { name: { contains: 'academy', mode: 'insensitive' } },
        cursor: { id: 't-37' },
        skip: 1,
      }),
    );
  });

  it('preserves a single-page tenant result', async () => {
    prisma.tenants.findMany.mockResolvedValue([{ id: 'only' }]);
    prisma.tenants.count.mockResolvedValue(1);
    await expect(service.getTenants()).resolves.toEqual({
      data: [{ id: 'only' }],
      meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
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

    // FR-006: a bare active upsert is refused without terms, so the update path
    // is exercised with a lifecycle status (activation needs an approved basis).
    it('invalidates the guard status cache after updating an existing subscription', async () => {
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        current_period_end: new Date(),
      });
      prisma.tenant_subscription.update.mockResolvedValue({ id: 'sub-1' });
      await service.upsertTenantSubscription('t-2', {
        plan_id: 'p2',
        status: 'past_due',
      });
      expect(subscriptionCache.invalidateTenantCache).toHaveBeenCalledWith(
        't-2',
      );
    });
  });
});
