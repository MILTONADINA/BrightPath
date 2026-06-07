import { Test, TestingModule } from '@nestjs/testing';
import { FinanceSubscriptionCatalogService } from './finance-subscription-catalog.service';
import { PrismaService } from '../prisma/prisma.service';

describe('FinanceSubscriptionCatalogService', () => {
  let service: FinanceSubscriptionCatalogService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      subscription_plans: { findMany: jest.fn().mockResolvedValue([]) },
      subscription_addons: { findMany: jest.fn().mockResolvedValue([]) },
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
});
