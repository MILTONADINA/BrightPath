import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { AssetsReadsService } from './assets-reads.service';
import { AssetCategoriesService } from './asset-categories.service';
import { PrismaService } from '../prisma/prisma.service';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';

jest.mock('../common/organization-scope.helper', () => ({
  resolveActorCapabilityOrganizationScope: jest.fn(),
}));

/**
 * FR-015 (BP-BLUEPRINT-0751-001): the stats the register shows carry purchase
 * value per currency, so the portal never renders a figure that mixes money.
 */
describe('FR-015 BP-BLUEPRINT-0751-001: getStats purchase value is per currency', () => {
  let service: AssetsReadsService;
  const assetsCount = jest.fn().mockResolvedValue(0);
  const assetsGroupBy = jest.fn();
  const prisma = {
    assets: { count: assetsCount, groupBy: assetsGroupBy },
    asset_categories: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const categories = {
    getUserTenant: jest.fn().mockResolvedValue('tenant-1'),
  };

  beforeEach(async () => {
    (resolveActorCapabilityOrganizationScope as jest.Mock).mockResolvedValue({
      tenantWide: true,
      organizationIds: [],
    });
    assetsGroupBy.mockImplementation(
      (args: { by: string[] }) =>
        args.by[0] === 'purchase_currency'
          ? Promise.resolve([
              {
                purchase_currency: 'USD',
                _sum: { purchase_price: new Prisma.Decimal('1250.5') },
                _count: { _all: 2 },
              },
              {
                purchase_currency: null,
                _sum: { purchase_price: new Prisma.Decimal('75') },
                _count: { _all: 1 },
              },
            ])
          : Promise.resolve([]), // byCategory
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssetsReadsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AssetCategoriesService, useValue: categories },
      ],
    }).compile();
    service = module.get(AssetsReadsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns exact per-currency totals and an unknown bucket, never one cross-currency sum', async () => {
    const stats = await service.getStats('user-1');
    expect(stats.purchaseValueByCurrency).toEqual([
      { currency: 'USD', total: '1250.50', assetCount: 2 },
      { currency: null, total: null, assetCount: 1 },
    ]);
  });

  it('aggregates only within the caller tenant', async () => {
    await service.getStats('user-1');
    const valueCall = assetsGroupBy.mock.calls.find(
      (call) => call[0].by[0] === 'purchase_currency',
    );
    expect(valueCall?.[0].where).toEqual(
      expect.objectContaining({ tenant_id: 'tenant-1' }),
    );
  });
});
