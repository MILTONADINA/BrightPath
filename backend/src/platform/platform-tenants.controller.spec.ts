import { Test, TestingModule } from '@nestjs/testing';
import { PlatformTenantsController } from './platform-tenants.controller';
import { PlatformService } from './platform.service';
import { PlatformTenantsService } from './platform-tenants.service';
import { PlatformTenantPrincipalService } from './platform-tenant-principal.service';
import { PlatformTenantAnalyticsService } from './platform-tenant-analytics.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('PlatformTenantsController', () => {
  let controller: PlatformTenantsController;
  let platform: Record<string, jest.Mock>;
  let prisma: PrismaService;
  let tenants: Record<string, jest.Mock>;
  let tenantPrincipal: Record<string, jest.Mock>;
  let tenantAnalytics: Record<string, jest.Mock>;

  beforeEach(async () => {
    platform = {
      getTenants: jest.fn(),
      getTenantById: jest.fn(),
      updateTenant: jest.fn(),
      getTenantAnalytics: jest.fn(),
      getAllPlans: jest.fn(),
      upsertSubscriptionPlan: jest.fn(),
      getTenantSubscription: jest.fn(),
      upsertTenantSubscription: jest.fn(),
    };
    tenants = {
      createTenant: jest.fn(),
      deleteTenant: jest.fn(),
    };
    tenantPrincipal = {
      getTenantPrincipalUser: jest.fn(),
    };
    tenantAnalytics = {
      getTenantAnalyticsComparison: jest.fn(),
      getTenantCountsByLevel: jest.fn(),
      getSubscriptionPlanCatalog: jest.fn(),
    };
    prisma = {
      tenants: {
        groupBy: jest.fn().mockResolvedValue([
          { subscription_tier: 'basic', _count: { id: 128 } },
          { subscription_tier: 'enterprise', _count: { id: 12 } },
          { subscription_tier: null, _count: { id: 3 } },
        ]),
      },
      tenant_subscription: { count: jest.fn().mockResolvedValue(28) },
    } as unknown as PrismaService;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PlatformTenantsController],
      providers: [
        { provide: PlatformService, useValue: platform },
        { provide: PlatformTenantsService, useValue: tenants },
        {
          provide: PlatformTenantPrincipalService,
          useValue: tenantPrincipal,
        },
        {
          provide: PlatformTenantAnalyticsService,
          useValue: tenantAnalytics,
        },
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(PlatformTenantsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('getTenants returns the service result', async () => {
    const response = {
      data: [{ id: 'tenant-1' }],
      meta: { total: 1, limit: 40, hasMore: false, nextCursor: null },
    };
    platform.getTenants.mockResolvedValue(response);
    expect(
      await controller.getTenants({ after: 'tenant-cursor', limit: 40 } as any),
    ).toEqual(response);
    expect(platform.getTenants).toHaveBeenCalledWith(
      40,
      undefined,
      'tenant-cursor',
    );
  });

  it('getTenantAnalyticsComparison delegates to the analytics service', async () => {
    const rows = [
      {
        id: 't1',
        name: 'A',
        level: 'k12',
        students: 5,
        staff: 2,
        revenue: '100.00',
        engagement: 80,
      },
    ];
    tenantAnalytics.getTenantAnalyticsComparison.mockResolvedValue(rows);
    expect(await controller.getTenantAnalyticsComparison()).toBe(rows);
    expect(tenantAnalytics.getTenantAnalyticsComparison).toHaveBeenCalledTimes(
      1,
    );
  });

  it('getTenantCountsByLevel delegates to the analytics service', async () => {
    tenantAnalytics.getTenantCountsByLevel.mockResolvedValue({
      k12: 3,
      university: 1,
    });
    expect(await controller.getTenantCountsByLevel()).toEqual({
      k12: 3,
      university: 1,
    });
    expect(tenantAnalytics.getTenantCountsByLevel).toHaveBeenCalledTimes(1);
  });

  it('getSubscriptionPlans returns the assignable plan_catalog', async () => {
    const plans = [
      {
        id: 'pc1',
        name: 'Basic',
        price: 10,
        billing_period: 'monthly',
        is_active: true,
      },
    ];
    tenantAnalytics.getSubscriptionPlanCatalog.mockResolvedValue(plans);
    expect(await controller.getSubscriptionPlans()).toBe(plans);
    expect(tenantAnalytics.getSubscriptionPlanCatalog).toHaveBeenCalledTimes(1);
  });

  it('createTenant forwards the dto and the authenticated actor to the tenants service', async () => {
    tenants.createTenant.mockResolvedValue({ id: 'new-1', slug: 'acme' });
    const dto = { name: 'Acme', country_code: 'KE' } as any;
    const req = { user: { sub: 'actor-1' } } as never;
    const result = await controller.createTenant(req, dto);
    expect(tenants.createTenant).toHaveBeenCalledWith(dto, 'actor-1');
    expect(result).toEqual({ id: 'new-1', slug: 'acme' });
  });

  it('createTenant refuses a request with no authenticated actor', async () => {
    const dto = { name: 'Acme', country_code: 'KE' } as any;
    await expect(controller.createTenant({ user: {} } as never, dto)).rejects.toThrow(
      'Authenticated actor required',
    );
    expect(tenants.createTenant).not.toHaveBeenCalled();
  });

  it('deleteTenant is retired (feature 36 FR-020/FR-022) and reaches no service', () => {
    let caught: unknown;
    try {
      controller.deleteTenant('uuid-1');
    } catch (error) {
      caught = error;
    }
    expect(caught).toMatchObject({ code: 'PLATFORM.OPERATION.RETIRED' });
    expect((caught as { getStatus(): number }).getStatus()).toBe(410);
    expect(tenants.deleteTenant).not.toHaveBeenCalled();
  });

  it('getTenantPrincipalUser delegates to the principal service', async () => {
    tenantPrincipal.getTenantPrincipalUser.mockResolvedValue({
      id: 'u-1',
      full_name: 'Jane Head',
    });
    const result = await controller.getTenantPrincipalUser('uuid-1');
    expect(tenantPrincipal.getTenantPrincipalUser).toHaveBeenCalledWith(
      'uuid-1',
    );
    expect(result).toEqual({ id: 'u-1', full_name: 'Jane Head' });
  });

  it('getTenantById passes the id', async () => {
    platform.getTenantById.mockResolvedValue({ id: 'uuid-1' });
    const result = await controller.getTenantById('uuid-1');
    expect(platform.getTenantById).toHaveBeenCalledWith('uuid-1');
    expect(result).toEqual({ id: 'uuid-1' });
  });

  it('updateTenant forwards id, body, and actor', async () => {
    const req = { user: { sub: 'admin-1' } } as any;
    await controller.updateTenant(req, 'uuid-1', { name: 'New' } as any);
    expect(platform.updateTenant).toHaveBeenCalledWith(
      'uuid-1',
      { name: 'New' },
      'admin-1',
    );
  });

  it('getTenantAnalytics passes the id', async () => {
    platform.getTenantAnalytics.mockResolvedValue({ users: 100 });
    const result = await controller.getTenantAnalytics('uuid-1');
    expect(platform.getTenantAnalytics).toHaveBeenCalledWith('uuid-1');
    expect(result).toEqual({ users: 100 });
  });

  it('getAllPlans returns the service result', async () => {
    platform.getAllPlans.mockResolvedValue([{ id: 'plan-1' }]);
    expect(await controller.getAllPlans()).toEqual([{ id: 'plan-1' }]);
  });

  // The three subscription cases moved to platform-subscriptions.controller
  // .spec.ts with their endpoints (R101 controller-cap split).

  it('propagates service rejections', async () => {
    platform.getTenants.mockRejectedValue(new Error('db down'));
    await expect(controller.getTenants({} as any)).rejects.toThrow('db down');
  });

  // The Subscriptions & Entitlements page used to state its plan mix
  // (12 / 45 / 128) and renewal pipeline (28) as JSX literals and issued no
  // request at all, so every deployment showed the same four numbers under
  // headings that assert measurement.
  describe('getSubscriptionSummary', () => {
    it('returns the real tier mix, highest first', async () => {
      const res = await controller.getSubscriptionSummary();
      expect(res.planMix).toEqual([
        { tier: 'basic', count: 128 },
        { tier: 'enterprise', count: 12 },
        { tier: 'trial', count: 3 },
      ]);
      expect(res.activeTenants).toBe(143);
    });

    it('counts renewals inside this calendar month only', async () => {
      await controller.getSubscriptionSummary();
      const where = (prisma.tenant_subscription.count as jest.Mock).mock
        .calls[0][0].where;
      expect(where.current_period_end.gte).toBeInstanceOf(Date);
      expect(where.current_period_end.lt).toBeInstanceOf(Date);
      expect(where.current_period_end.lt.getTime()).toBeGreaterThan(
        where.current_period_end.gte.getTime(),
      );
    });

    it('excludes decommissioned tenants from the tier mix', async () => {
      await controller.getSubscriptionSummary();
      const where = (prisma.tenants.groupBy as jest.Mock).mock.calls[0][0]
        .where;
      // The decommission path writes status/is_active, not subscription_status
      // — which nothing in the backend writes at all.
      expect(where.status).toEqual({ not: 'decommissioned' });
      expect(where.is_active).toEqual({ not: false });
    });

    it('excludes cancelled subscriptions from both figures', async () => {
      await controller.getSubscriptionSummary();
      const renewalWhere = (prisma.tenant_subscription.count as jest.Mock).mock
        .calls[0][0].where;
      expect(renewalWhere.status.notIn).toContain('cancelled');
      const mixWhere = (prisma.tenants.groupBy as jest.Mock).mock.calls[0][0]
        .where;
      expect(JSON.stringify(mixWhere)).toContain('cancelled');
    });
  });
});
