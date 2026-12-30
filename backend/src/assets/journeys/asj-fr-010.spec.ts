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
import {
  SCHOOL,
  SCOPE,
  TENANT,
  makeFakePrisma,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  AssetJourneyCustodyReportService,
  holderAtAsOf,
} from './asj-reports-custody.service';
import { assertReportFieldsAuthorized } from './asj-reports-identity.helper';
import { STOCK_REPORT_NOT_CATALOGUED } from './asj-reports-stock.helper';
import { ASSET_JOURNEY_OPERATIONS } from './asj-admission.guard';

const base = {
  id: 'a1',
  asset_code: 'A-1',
  asset_name: 'Desk',
  asset_category_id: 'c',
  status: 'disposed',
  condition: 'good',
  purchase_date: new Date('2025-01-01'),
  purchase_price: new Prisma.Decimal('100'),
  purchase_currency: 'KES',
  custody_version: 2,
  created_at: new Date('2025-01-01'),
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
      {
        purchase_currency: 'KES',
        _count: { _all: 2 },
        _sum: { purchase_price: new Prisma.Decimal('300') },
      },
      {
        purchase_currency: 'USD',
        _count: { _all: 1 },
        _sum: { purchase_price: new Prisma.Decimal('5') },
      },
      {
        purchase_currency: null,
        _count: { _all: 4 },
        _sum: { purchase_price: new Prisma.Decimal('9') },
      },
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
    const service = new AssetJourneyReportsService(
      prisma as unknown as PrismaService,
    );
    const out = await service.register(SCOPE.actorId, {
      organizationId: SCHOOL,
    });
    expect(prisma.assets.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    expect(out.data[0].state).toBe('DISPOSED');
    expect(out.cohort.total).toBe(1);
  });

  it('valuation reports POLICY_MISSING explicitly and partitions by currency', async () => {
    const prisma = makeFakePrisma();
    prisma.assets.groupBy.mockResolvedValue([
      {
        purchase_currency: 'KES',
        _count: { _all: 1 },
        _sum: { purchase_price: new Prisma.Decimal('1') },
      },
    ]);
    const service = new AssetJourneyReportsService(
      prisma as unknown as PrismaService,
    );
    const out = await service.valuation(SCOPE.actorId, {
      organizationId: SCHOOL,
    });
    expect(out.valuationStatus).toBe('POLICY_MISSING');
    expect(out.partitions).toHaveLength(1);
  });

  it('the custody report predicates tenant and school, keeps disposed and missing assets and returns references only', async () => {
    const prisma = makeFakePrisma();
    prisma.assets.findMany.mockResolvedValue([
      {
        id: 'a1',
        status: 'disposed',
        location: 'Store',
        assigned_to: null,
        custody_version: 4,
      },
      {
        id: 'a2',
        status: 'lost',
        location: null,
        assigned_to: 'staff-1',
        custody_version: 2,
      },
    ]);
    prisma.assets.count.mockResolvedValue(2);
    const service = new AssetJourneyCustodyReportService(
      prisma as unknown as PrismaService,
    );
    const out = await service.custody(SCOPE.actorId, {
      organizationId: SCHOOL,
    });
    for (const model of [
      'assets',
      'asset_assignment_transitions',
      'asset_handovers',
    ] as const) {
      expect(prisma[model].findMany.mock.calls[0][0].where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
    }
    expect(prisma.assets.findMany.mock.calls[0][0].take).toBe(26);
    expect(out.data.map((r) => r.state)).toEqual(['DISPOSED', 'MISSING']);
    expect(out.data[1].holderRef).toEqual({ type: 'staff', id: 'staff-1' });
    expect(Object.keys(out.data[0]).sort()).toEqual([
      'custodyVersion',
      'holderRef',
      'holderSource',
      'id',
      'location',
      'missing',
      'state',
    ]);
    expect(out.data[1].missing).toContain('location');
    expect(out.completeness.sourceVersion).toBe('assets.custody_version');
    expect(out.cohort.total).toBe(2);
  });

  it('the custody cohort clamps the page to 100', async () => {
    const prisma = makeFakePrisma();
    const service = new AssetJourneyCustodyReportService(
      prisma as unknown as PrismaService,
    );
    await service.custody(SCOPE.actorId, {
      organizationId: SCHOOL,
      limit: 500,
    });
    expect(prisma.assets.findMany.mock.calls[0][0].take).toBe(101);
  });

  it('holder at as-of comes from applied journey events, and is unknown rather than guessed when only later events exist', () => {
    const asOf = new Date('2026-01-10');
    const events = [
      {
        asset_id: 'a1',
        at: new Date('2026-01-01'),
        holder: { type: 'user' as const, id: 'u1' },
      },
      { asset_id: 'a1', at: new Date('2026-01-05'), holder: null },
      {
        asset_id: 'a2',
        at: new Date('2026-02-01'),
        holder: { type: 'user' as const, id: 'u2' },
      },
    ];
    expect(holderAtAsOf(events, 'a1', 'staff-x', asOf)).toEqual({
      holder: null,
      source: 'JOURNEY',
    });
    expect(holderAtAsOf(events, 'a2', 'staff-y', asOf)).toEqual({
      holder: null,
      source: 'UNKNOWN_AT_AS_OF',
    });
    expect(holderAtAsOf(events, 'a3', 'staff-z', asOf)).toEqual({
      holder: { type: 'staff', id: 'staff-z' },
      source: 'PROJECTION',
    });
  });

  it('an unauthorized identity field denies before any read on register, custody and missing', async () => {
    (resolveJourneyScope as jest.Mock).mockClear();
    const prisma = makeFakePrisma();
    const reports = new AssetJourneyReportsService(
      prisma as unknown as PrismaService,
    );
    const custody = new AssetJourneyCustodyReportService(
      prisma as unknown as PrismaService,
    );
    const q = { organizationId: SCHOOL, fields: ['holderName'] };
    for (const run of [
      () => reports.register(SCOPE.actorId, q),
      () => reports.missing(SCOPE.actorId, q),
      () => custody.custody(SCOPE.actorId, q),
    ]) {
      await expect(run()).rejects.toMatchObject({
        code: ErrorCode.ASSET_REPORT_IDENTITY_FIELD_DENIED,
      });
    }
    expect(resolveJourneyScope).not.toHaveBeenCalled();
    expect(prisma.assets.findMany).not.toHaveBeenCalled();
    expect(prisma.asset_assignment_transitions.findMany).not.toHaveBeenCalled();
  });

  it('identity fields stay denied even with a grant source because no identity projection is enabled', () => {
    expect(() =>
      assertReportFieldsAuthorized(['staffNumber'], {
        'asset.report.identity.view': ['admin'],
      }),
    ).toThrow(
      expect.objectContaining({
        code: ErrorCode.ASSET_REPORT_IDENTITY_FIELD_DENIED,
      }),
    );
    expect(() =>
      assertReportFieldsAuthorized(['location', 'holderRef']),
    ).not.toThrow();
  });

  it('the stock report reads the Feature 59 ledger and names expiry classes as not catalogued', async () => {
    (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE);
    const groupBy = jest.fn().mockResolvedValue([]);
    const out = await new AssetJourneyReportsService({
      stock_movements: { groupBy },
    } as unknown as PrismaService).stock(SCOPE.actorId, {
      organizationId: SCHOOL,
    });
    expect(groupBy.mock.calls[0][0].where).toEqual(
      expect.objectContaining({ tenant_id: TENANT, organization_id: SCHOOL }),
    );
    expect(out.data).toEqual([]);
    expect(out.completeness.notCatalogued).toEqual([
      ...STOCK_REPORT_NOT_CATALOGUED,
    ]);
    expect(ASSET_JOURNEY_OPERATIONS).toEqual(
      expect.arrayContaining(['asset.report.custody', 'asset.report.stock']),
    );
  });
});
