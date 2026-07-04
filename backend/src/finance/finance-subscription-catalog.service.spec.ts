import { Test, TestingModule } from '@nestjs/testing';
import { FinanceSubscriptionCatalogService } from './finance-subscription-catalog.service';
import { PrismaService } from '../prisma/prisma.service';

describe('FinanceSubscriptionCatalogService', () => {
  let service: FinanceSubscriptionCatalogService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      subscription_plans: { findMany: jest.fn().mockResolvedValue([]) },
      subscription_addons: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
      },
      tenants: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceSubscriptionCatalogService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceSubscriptionCatalogService);
  });

  afterEach(() => jest.clearAllMocks());

  it('listPlans maps to SubscriptionPlanData (active only)', async () => {
    prisma.subscription_plans.findMany.mockResolvedValueOnce([
      {
        id: 'pl1',
        name: 'Pro',
        code: 'PRO',
        description: null,
        tier: 'pro',
        price_monthly: 50,
        price_annually: 500,
        max_students: 1000,
        max_staff: 100,
      },
    ]);
    const res = await service.listPlans();
    expect(res[0]).toMatchObject({
      id: 'pl1',
      code: 'PRO',
      tier: 'pro',
      price_monthly: 50,
      max_students: 1000,
    });
    expect(prisma.subscription_plans.findMany.mock.calls[0][0].where).toEqual({
      is_active: true,
    });
  });

  it('createAddon derives code from name, maps price→price_monthly + presents', async () => {
    prisma.subscription_addons.create.mockResolvedValueOnce({
      id: 'a-new',
      name: 'Extra SMS',
      description: 'bundle',
      unit_type: 'per_msg',
      price_monthly: 5,
    });
    const res = await service.createAddon({
      name: 'Extra SMS',
      description: 'bundle',
      addon_type: 'per_msg',
      price: 5,
    });
    // NOT-NULL code derived from name; portal-facing fields (price/addon_type).
    expect(prisma.subscription_addons.create).toHaveBeenCalledWith({
      data: {
        name: 'Extra SMS',
        code: 'EXTRA_SMS',
        description: 'bundle',
        unit_type: 'per_msg',
        price_monthly: 5,
      },
    });
    expect(res).toEqual({
      id: 'a-new',
      name: 'Extra SMS',
      description: 'bundle',
      addon_type: 'per_msg',
      price: 5,
      billing_cycle: 'monthly',
    });
  });

  it('listAddons maps price_monthly→price + unit_type→addon_type', async () => {
    prisma.subscription_addons.findMany.mockResolvedValueOnce([
      {
        id: 'a1',
        name: 'SMS',
        description: 'bundle',
        unit_type: 'per_msg',
        price_monthly: 5,
      },
    ]);
    const res = await service.listAddons();
    expect(res[0]).toEqual({
      id: 'a1',
      name: 'SMS',
      description: 'bundle',
      addon_type: 'per_msg',
      price: 5,
      billing_cycle: 'monthly',
    });
  });

  it('listTenants maps subscription_tier→plan', async () => {
    prisma.tenants.findMany.mockResolvedValueOnce([
      {
        id: 't1',
        name: 'Demo',
        status: 'active',
        subscription_tier: 'pro',
        created_at: null,
      },
    ]);
    const res = await service.listTenants();
    expect(res[0]).toEqual({
      id: 't1',
      name: 'Demo',
      plan: 'pro',
      status: 'active',
      created_at: null,
    });
  });

  it('listPlans defaults nullish numeric and limit fields', async () => {
    prisma.subscription_plans.findMany.mockResolvedValueOnce([
      {
        id: 'pl2',
        name: 'Free',
        code: 'FREE',
        description: 'starter',
        tier: 'free',
        price_monthly: null,
        price_annually: null,
        max_students: null,
        max_staff: null,
      },
    ]);
    const res = await service.listPlans();
    expect(res[0]).toMatchObject({
      description: 'starter',
      price_monthly: 0,
      price_annually: 0,
    });
    expect(res[0].max_students).toBeUndefined();
    expect(res[0].max_staff).toBeUndefined();
  });

  it('listAddons defaults nullish description/type/price', async () => {
    prisma.subscription_addons.findMany.mockResolvedValueOnce([
      {
        id: 'a2',
        name: 'Storage',
        description: null,
        unit_type: null,
        price_monthly: null,
      },
    ]);
    const res = await service.listAddons();
    expect(res[0]).toMatchObject({ name: 'Storage', price: 0 });
    expect(res[0].description).toBeUndefined();
    expect(res[0].addon_type).toBeUndefined();
  });

  it('listTenants leaves plan undefined when tier is null', async () => {
    prisma.tenants.findMany.mockResolvedValueOnce([
      {
        id: 't2',
        name: 'NoTier',
        status: 'pending',
        subscription_tier: null,
        created_at: null,
      },
    ]);
    const res = await service.listTenants();
    expect(res[0].plan).toBeUndefined();
  });
});
