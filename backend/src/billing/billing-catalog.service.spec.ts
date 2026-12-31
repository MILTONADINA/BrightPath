import { Prisma } from '@prisma/client';
import { Test, TestingModule } from '@nestjs/testing';
import { BillingCatalogService } from './billing-catalog.service';
import { PrismaService } from '../prisma/prisma.service';

const feature = (key: string, price: string, currency: string) => ({
  key,
  name: key.toUpperCase(),
  base_price: new Prisma.Decimal(price),
  currency,
});

describe('BillingCatalogService', () => {
  let service: BillingCatalogService;
  let prisma: {
    plan_feature_catalog: { findMany: jest.Mock };
    plan_parameter_catalog: { findMany: jest.Mock };
    plan_addon_catalog: { findMany: jest.Mock };
    plan_pricing_rules: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      plan_feature_catalog: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            feature('f', '1500.50', 'KES'),
            feature('g', '5000.00', 'UGX'),
          ]),
      },
      plan_parameter_catalog: {
        findMany: jest.fn().mockResolvedValue([{ key: 'p' }]),
      },
      plan_addon_catalog: {
        findMany: jest.fn().mockResolvedValue([{ key: 'a' }]),
      },
      plan_pricing_rules: {
        findMany: jest.fn().mockResolvedValue([{ rule_type: 'r' }]),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingCatalogService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(BillingCatalogService);
  });

  afterEach(() => jest.clearAllMocks());

  it('lists only active priced features, in minor units of their currency', async () => {
    const res = await service.listFeatures();
    expect(res).toEqual([
      { key: 'f', name: 'F', price_minor: '150050', currency: 'KES' },
      { key: 'g', name: 'G', price_minor: '5000', currency: 'UGX' },
    ]);
    expect(prisma.plan_feature_catalog.findMany.mock.calls[0][0].where).toEqual(
      {
        is_active: true,
        base_price: { not: null },
        currency: { not: null },
      },
    );
  });

  it('lists only active parameters', async () => {
    await service.listParameters();
    expect(
      prisma.plan_parameter_catalog.findMany.mock.calls[0][0].where,
    ).toEqual({ is_active: true });
  });

  it('lists only active addons', async () => {
    await service.listAddons();
    expect(prisma.plan_addon_catalog.findMany.mock.calls[0][0].where).toEqual({
      is_active: true,
    });
  });

  it('lists only active pricing rules', async () => {
    const res = await service.listPricingRules();
    expect(res).toEqual([{ rule_type: 'r' }]);
    expect(prisma.plan_pricing_rules.findMany.mock.calls[0][0].where).toEqual({
      is_active: true,
    });
  });
});
