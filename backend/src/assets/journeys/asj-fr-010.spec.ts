import { Prisma } from '@prisma/client';
import {
  inAsOfCohort,
  partitionByCurrency,
  registerRow,
  registerState,
} from './asj-reports.helper';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { resolveJourneyScope } from './asj-context.helper';
import { AssetJourneyReportsService } from './asj-reports.service';
import { SCHOOL, SCOPE, TENANT, makeFakePrisma } from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

const base = {
  id: 'a1', asset_code: 'A-1', asset_name: 'Desk', asset_category_id: 'c', status: 'disposed',
  condition: 'good', purchase_date: new Date('2025-01-01'), purchase_price: new Prisma.Decimal('100'),
  purchase_currency: 'KES', custody_version: 2, created_at: new Date('2025-01-01'),
};

describe('FR-010 reports come from exact cohorts', () => {
  beforeEach(() => (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE));

  it('keeps disposed and missing assets visible with their state', () => {
    expect(registerState('disposed', false)).toBe('DISPOSED');
    expect(registerState('lost', false)).toBe('MISSING');
    expect(registerState('in_use', true)).toBe('OUT_OF_SERVICE');
  });

  it('excludes an asset acquired after the as-of date instead of zero-valuing it', () => {
    expect(inAsOfCohort(base, new Date('2024-12-31'))).toBe(false);
    expect(inAsOfCohort(base, new Date('2025-01-01'))).toBe(true);
  });

  it('reports missing source values explicitly', () => {
    const row = registerRow({ ...base, purchase_currency: null }, false);
    expect(row.purchaseCost).toBeNull();
    expect(row.missing).toEqual(['purchase_currency']);
  });

  it('never sums two currencies', () => {
    const out = partitionByCurrency([
      { purchase_currency: 'KES', _count: { _all: 2 }, _sum: { purchase_price: new Prisma.Decimal('300') } },
      { purchase_currency: 'USD', _count: { _all: 1 }, _sum: { purchase_price: new Prisma.Decimal('5') } },
      { purchase_currency: null, _count: { _all: 4 }, _sum: { purchase_price: new Prisma.Decimal('9') } },
    ]);
    expect(out.partitions).toEqual([
      { currency: 'KES', assetCount: 2, recordedCost: '300.0000' },
      { currency: 'USD', assetCount: 1, recordedCost: '5.0000' },
    ]);
    expect(out.currencyMissingCount).toBe(4);
  });

  it('the register predicates tenant and school and keeps disposed rows', async () => {
    const prisma = makeFakePrisma();
    prisma.assets.findMany.mockResolvedValue([base]);
    prisma.assets.count.mockResolvedValue(1);
    const service = new AssetJourneyReportsService(prisma as unknown as PrismaService);
    const out = await service.register(SCOPE.actorId, { organizationId: SCHOOL });
    expect(prisma.assets.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT, organization_id: SCHOOL,
    });
    expect(out.data[0].state).toBe('DISPOSED');
    expect(out.cohort.total).toBe(1);
  });

  it('valuation reports POLICY_MISSING explicitly and partitions by currency', async () => {
    const prisma = makeFakePrisma();
    prisma.assets.groupBy.mockResolvedValue([
      { purchase_currency: 'KES', _count: { _all: 1 }, _sum: { purchase_price: new Prisma.Decimal('1') } },
    ]);
    const service = new AssetJourneyReportsService(prisma as unknown as PrismaService);
    const out = await service.valuation(SCOPE.actorId, { organizationId: SCHOOL });
    expect(out.valuationStatus).toBe('POLICY_MISSING');
    expect(out.partitions).toHaveLength(1);
  });
});
