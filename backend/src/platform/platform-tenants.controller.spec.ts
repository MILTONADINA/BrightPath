import { Test, TestingModule } from '@nestjs/testing';
import { PlatformTenantsController } from './platform-tenants.controller';
import { PlatformService } from './platform.service';
import { PlatformTenantsService } from './platform-tenants.service';
import { PlatformTenantPrincipalService } from './platform-tenant-principal.service';
import { PlatformTenantAnalyticsService } from './platform-tenant-analytics.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('PlatformTenantsController', () => {
  let controller: PlatformTenantsController;
  let platform: Record<string, jest.Mock>;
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
      meta: { total: 1, page: 2, limit: 40, hasMore: false },
    };
    platform.getTenants.mockResolvedValue(response);
    expect(await controller.getTenants({ page: 2, limit: 40 } as any)).toEqual(
      response,
    );
    expect(platform.getTenants).toHaveBeenCalledWith(2, 40, undefined);
  });

  it('getTenantAnalyticsComparison delegates to the analytics service', async () => {
    const rows = [
      {
        id: 't1',
        name: 'A',
        level: 'k12',
        students: 5,
        staff: 2,
        revenue: 100,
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

  it('createTenant forwards the dto to the tenants service', async () => {
    tenants.createTenant.mockResolvedValue({ id: 'new-1', slug: 'acme' });
    const dto = { name: 'Acme', country_code: 'KE' } as any;
    const result = await controller.createTenant(dto);
    expect(tenants.createTenant).toHaveBeenCalledWith(dto);
    expect(result).toEqual({ id: 'new-1', slug: 'acme' });
  });

  it('deleteTenant forwards the id to the tenants service', async () => {
    tenants.deleteTenant.mockResolvedValue({ success: true, id: 'uuid-1' });
    const result = await controller.deleteTenant('uuid-1');
    expect(tenants.deleteTenant).toHaveBeenCalledWith('uuid-1');
    expect(result).toEqual({ success: true, id: 'uuid-1' });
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

  it('upsertSubscriptionPlan forwards plan body', () => {
    platform.upsertSubscriptionPlan.mockReturnValue({ id: 'plan-1' });
    const result = controller.upsertSubscriptionPlan({ name: 'Pro' } as any);
    expect(platform.upsertSubscriptionPlan).toHaveBeenCalledWith({
      name: 'Pro',
    });
    expect(result).toEqual({ id: 'plan-1' });
  });

  it('getTenantSubscription forwards tenantId', async () => {
    platform.getTenantSubscription.mockResolvedValue({ plan: 'pro' });
    const result = await controller.getTenantSubscription('tenant-1');
    expect(platform.getTenantSubscription).toHaveBeenCalledWith('tenant-1');
    expect(result).toEqual({ plan: 'pro' });
  });

  it('upsertTenantSubscription forwards tenantId and dto unchanged', async () => {
    const dto = { plan_id: 'plan-1', billing_cycle: 'annual' } as any;
    await controller.upsertTenantSubscription('tenant-1', dto);
    expect(platform.upsertTenantSubscription).toHaveBeenCalledWith(
      'tenant-1',
      dto,
    );
  });

  it('propagates service rejections', async () => {
    platform.getTenants.mockRejectedValue(new Error('db down'));
    await expect(controller.getTenants({} as any)).rejects.toThrow('db down');
  });
});
