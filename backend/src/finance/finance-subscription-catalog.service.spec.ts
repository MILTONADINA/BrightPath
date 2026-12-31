import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { upsertPlatformPlanAggregate } from '../platform/platform-plan-catalog-write.helper';
import { FinanceSubscriptionCatalogService } from './finance-subscription-catalog.service';
import { PrismaService } from '../prisma/prisma.service';

describe('FinanceSubscriptionCatalogService', () => {
  let service: FinanceSubscriptionCatalogService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      plan_catalog: { findMany: jest.fn().mockResolvedValue([]) },
      subscription_addons: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
      },
      tenants: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
      plan_instances: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
      plan_definitions: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation((callback: any) => callback(prisma));
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceSubscriptionCatalogService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceSubscriptionCatalogService);
  });

  afterEach(() => jest.clearAllMocks());

  const catalogRow = (over: object = {}) => ({
    id: 'pl1',
    name: 'pro',
    display_name: 'Pro',
    monthly_price_cents: 5000,
    ...over,
  });
  const definition = (over: object = {}) => ({
    tier: 'pro',
    description: null,
    yearly_price: new Prisma.Decimal('500'),
    ...over,
  });

  it('listPlans maps the price list to SubscriptionPlanData (active only)', async () => {
    prisma.plan_catalog.findMany.mockResolvedValueOnce([catalogRow()]);
    prisma.plan_definitions.findMany.mockResolvedValueOnce([definition()]);
    const res = await service.listPlans();
    expect(res).toEqual([
      {
        id: 'pl1',
        name: 'Pro',
        code: 'pro',
        tier: 'pro',
        price_monthly: '50.00',
        price_annually: '500.00',
        currency: null,
      },
    ]);
    expect(prisma.plan_catalog.findMany.mock.calls[0][0]).toMatchObject({
      where: { is_active: true },
      take: 200,
      orderBy: [{ monthly_price_cents: 'asc' }, { id: 'asc' }],
    });
    expect(prisma.plan_definitions.findMany.mock.calls[0][0]).toMatchObject({
      where: { tier: { in: ['pro'] } },
      take: 1,
    });
  });

  it('listPlans omits a catalogue row with no recorded annual price', async () => {
    prisma.plan_catalog.findMany.mockResolvedValueOnce([
      catalogRow(),
      catalogRow({ id: 'pl2', name: 'bare', monthly_price_cents: 0 }),
    ]);
    prisma.plan_definitions.findMany.mockResolvedValueOnce([
      definition({ description: 'starter' }),
    ]);
    const res = await service.listPlans();
    expect(res.map((plan) => plan.id)).toEqual(['pl1']);
    expect(res[0].description).toBe('starter');
  });

  it('lists a written plan under the id the platform write answers', async () => {
    const catalog: Record<string, unknown>[] = [];
    const definitions: Record<string, unknown>[] = [];
    prisma.plan_catalog.create = jest.fn(async ({ data }: any) => {
      catalog.push({ ...data, id: 'written-id', is_active: true });
      return { id: 'written-id' };
    });
    prisma.plan_definitions.create = jest.fn(async ({ data }: any) => {
      definitions.push(data);
      return data;
    });
    prisma.plan_catalog.findMany.mockImplementation(async () => catalog);
    prisma.plan_definitions.findMany.mockImplementation(
      async () => definitions,
    );
    const id = await upsertPlatformPlanAggregate(prisma, {
      name: 'Growth',
      tier: 'growth',
      monthly_price: '12.50',
      yearly_price: '130.00',
    });
    expect(await service.listPlans()).toEqual([
      expect.objectContaining({
        id,
        name: 'Growth',
        price_monthly: '12.50',
        price_annually: '130.00',
      }),
    ]);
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
      price: '5.00',
    });
    // NOT-NULL code derived from name; portal-facing fields (price/addon_type).
    expect(prisma.subscription_addons.create).toHaveBeenCalledWith({
      data: {
        name: 'Extra SMS',
        code: 'EXTRA_SMS',
        description: 'bundle',
        unit_type: 'per_msg',
        price_monthly: '5.00',
      },
    });
    expect(res).toEqual({
      id: 'a-new',
      name: 'Extra SMS',
      description: 'bundle',
      addon_type: 'per_msg',
      price: '5.00',
      billing_cycle: 'monthly',
      // FR-009: subscription_addons stores no currency; none is invented.
      currency: null,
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
      price: '5.00',
      billing_cycle: 'monthly',
      // FR-009: subscription_addons stores no currency; none is invented.
      currency: null,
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
    prisma.tenants.count.mockResolvedValueOnce(1);
    const res = await service.listTenants();
    expect(res.data[0]).toEqual({
      id: 't1',
      name: 'Demo',
      plan: 'pro',
      status: 'active',
      created_at: null,
    });
    expect(res.meta).toEqual({
      total: 1,
      page: 1,
      limit: 100,
      hasMore: false,
    });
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
    expect(res[0]).toMatchObject({ name: 'Storage', price: '0.00' });
    expect(res[0].description).toBeUndefined();
    expect(res[0].addon_type).toBeUndefined();
  });

  it.each(['not-money', {}, []])(
    'fails closed for malformed stored catalog money %p',
    async (price) => {
      prisma.plan_catalog.findMany.mockResolvedValueOnce([catalogRow()]);
      prisma.plan_definitions.findMany.mockResolvedValueOnce([
        definition({ yearly_price: price }),
      ]);
      await expect(service.listPlans()).rejects.toThrow(/malformed money/i);
    },
  );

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
    prisma.tenants.count.mockResolvedValueOnce(1);
    const res = await service.listTenants();
    expect(res.data[0].plan).toBeUndefined();
  });

  it('paginates beyond the former 1,000-row tenant ceiling', async () => {
    prisma.tenants.count.mockResolvedValueOnce(1_205);
    prisma.tenants.findMany.mockResolvedValueOnce(
      Array.from({ length: 100 }, (_, index) => ({
        id: `tenant-${index}`,
        name: `Tenant ${index}`,
        status: 'active',
        subscription_tier: null,
        created_at: null,
      })),
    );
    const res = await service.listTenants(11, 100);
    expect(prisma.tenants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 1000, take: 100 }),
    );
    expect(res.meta).toEqual({
      total: 1_205,
      page: 11,
      limit: 100,
      hasMore: true,
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'RepeatableRead',
    });
  });

  it('returns a truthful cross-tenant plan-instance page', async () => {
    prisma.plan_instances.count.mockResolvedValueOnce(1);
    prisma.plan_instances.findMany.mockResolvedValueOnce([
      {
        id: 'instance-1',
        tenant_id: 'tenant-1',
        plan_definition_id: 'definition-1',
        started_at: new Date('2026-01-01'),
        expires_at: null,
        status: 'active',
        created_at: new Date('2026-01-01'),
      },
    ]);
    prisma.plan_definitions.findMany.mockResolvedValueOnce([
      { id: 'definition-1', name: 'Pro' },
    ]);
    const res = await service.listPlatformPlanInstances();
    expect(res.data[0]).toMatchObject({
      id: 'instance-1',
      tenant_id: 'tenant-1',
      plan_name: 'Pro',
    });
    expect(res.meta.total).toBe(1);
  });
});
