import { AlumniMetricsService as F49MetricsService } from '../alumni-outcomes/alumni-metrics.service';
import { ErrorCode as F49ErrorCode } from '../common/errors/error-codes';
import { COMPLETE_DEFINITION as F49_DEFINITION, CTX as F49_CTX } from '../alumni-outcomes/alumni-outcomes.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { AlumniStatsService } from './alumni-stats.service';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = 't-1';
const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

describe('AlumniStatsService', () => {
  let service: AlumniStatsService;
  let prisma: {
    alumni: { count: jest.Mock; groupBy: jest.Mock };
    alumni_contributions: { groupBy: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      alumni: { count: jest.fn(), groupBy: jest.fn() },
      alumni_contributions: { groupBy: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlumniStatsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AlumniStatsService);
    const getStatistics = service.getStatistics.bind(service);
    service.getStatistics = ((tenantId, scope = TENANT_WIDE) =>
      getStatistics(tenantId, scope)) as AlumniStatsService['getStatistics'];
    const getDonationStats = service.getDonationStats.bind(service);
    service.getDonationStats = ((tenantId, year, scope = TENANT_WIDE) =>
      getDonationStats(
        tenantId,
        year,
        scope,
      )) as AlumniStatsService['getDonationStats'];
  });

  afterEach(() => jest.clearAllMocks());

  describe('getStatistics', () => {
    it('FR-007 US-45.5 buckets graduation years into decades; mentors/publicProfiles are NOT measured or collected, never 0', async () => {
      prisma.alumni.count.mockResolvedValueOnce(40).mockResolvedValueOnce(8); // total, recent
      prisma.alumni.groupBy.mockResolvedValueOnce([
        { graduation_year: 1995, _count: { _all: 3 } },
        { graduation_year: 1998, _count: { _all: 2 } },
        { graduation_year: 2003, _count: { _all: 5 } },
      ]);
      const res = await service.getStatistics(TENANT);
      expect(res).toEqual({
        total: 40,
        recentGraduates: 8,
        mentors: null,
        publicProfiles: null,
        notCollected: ['mentors', 'publicProfiles'],
        label: 'RECORDS',
        byDecade: { '1990': 5, '2000': 5 },
        notMeasured: ['mentors', 'publicProfiles'],
      });
    });
  });

  describe('getDonationStats', () => {
    it('aggregates totals + maps contribution types', async () => {
      prisma.alumni_contributions.groupBy.mockResolvedValueOnce([
        {
          contribution_type: 'monetary',
          currency: 'KES',
          _count: { _all: 4 },
          _sum: { amount: 4000 },
        },
        {
          contribution_type: 'Scholarship Fund',
          currency: 'KES',
          _count: { _all: 2 },
          _sum: { amount: 2000 },
        },
        {
          contribution_type: 'in_kind',
          currency: 'KES',
          _count: { _all: 1 },
          _sum: { amount: null },
        },
        {
          contribution_type: 'infrastructure',
          currency: 'KES',
          _count: { _all: 1 },
          _sum: { amount: 500 },
        },
        {
          contribution_type: 'mystery',
          currency: 'KES',
          _count: { _all: 3 },
          _sum: { amount: 100 },
        },
      ]);
      const res = await service.getDonationStats(TENANT);
      expect(res.totalDonations).toBe(11);
      // Money crosses the API as an EXACT decimal string, never a float
      // (INV-MONEY / no-float-money): `_sum.amount` is a Prisma Decimal on a
      // `Decimal(12,2)` column, and the service sums it with Decimal.plus and
      // serialises with toFixed(2). Asserting 6600 (a JS number) asserted the
      // lossy representation this column type exists to avoid.
      expect(res.totalAmount).toBe('6600.00');
      expect(res.byType).toEqual({
        monetary: 4,
        inKind: 1,
        scholarship: 2,
        infrastructure: 1,
        other: 3,
      });
    });

    it('applies a year window when given', async () => {
      prisma.alumni_contributions.groupBy.mockResolvedValueOnce([]);
      await service.getDonationStats(TENANT, 2025);
      const where = prisma.alumni_contributions.groupBy.mock.calls[0][0].where;
      // contribution_date (@db.Date, the day the gift was MADE), not
      // created_at (@db.Timestamptz, when an officer keyed it in) — the
      // donations list on the same screen filters by contribution_date.
      expect(where.contribution_date.gte.toISOString()).toBe(
        '2025-01-01T00:00:00.000Z',
      );
      expect(where.contribution_date.lt.toISOString()).toBe(
        '2026-01-01T00:00:00.000Z',
      );
    });

    it('omits the year window when not given', async () => {
      prisma.alumni_contributions.groupBy.mockResolvedValueOnce([]);
      await service.getDonationStats(TENANT);
      expect(
        prisma.alumni_contributions.groupBy.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: TENANT,
        alumni_contribution_families: {
          is: { family: 'finance', state: 'RECEIVED_SETTLED' },
        },
      });
    });

    it('FR-006 / US-44.3 only finance-proved settled records feed the totals; legacy and typed claims are excluded', async () => {
      prisma.alumni_contributions.groupBy.mockResolvedValueOnce([]);
      await service.getDonationStats(TENANT);
      const where = prisma.alumni_contributions.groupBy.mock.calls[0][0].where;
      expect(where.alumni_contribution_families).toEqual({
        is: { family: 'finance', state: 'RECEIVED_SETTLED' },
      });
      // Neither LEGACY_UNVERIFIED nor an OFFERED family can satisfy the filter.
      expect(where.alumni_contribution_families.is.family).not.toBe(
        'LEGACY_UNVERIFIED',
      );
      expect(where.alumni_contribution_families.is.state).not.toBe('OFFERED');
    });
  });

  // Cross-currency blind summation: a 5,000 USD diaspora gift plus a 100,000
  // KES local gift used to return totalAmount 105,000 with NO currency field —
  // a number in no currency, ~2x the true KES value and ~13x the true USD one.
  describe('currency', () => {
    // `amount` is typed unknown, not number: Prisma returns `_sum.amount` as a
    // Decimal (or null), which the service re-wraps in Prisma.Decimal and
    // serialises as an exact 2dp string. Typing the mock as a float would both
    // misrepresent the contract and trip the no-float-money invariant.
    const group = (
      contribution_type: string,
      currency: string | null,
      amount: unknown,
      n = 1,
    ) => ({
      contribution_type,
      currency,
      _count: { _all: n },
      _sum: { amount },
    });

    it('flags a donation set that spans two currencies', async () => {
      prisma.alumni_contributions.groupBy.mockResolvedValue([
        group('monetary', 'KES', 100000),
        group('monetary', 'USD', 5000),
      ]);
      const res = await service.getDonationStats('t-1');
      expect(res.mixedCurrency).toBe(true);
      expect(res.totalAmount).toBeNull();
      expect(res.amountsByCurrency.length).toBeGreaterThan(0);
      expect(res.amountsByCurrency).toEqual([
        { currency: 'KES', amount: '100000.00' },
        { currency: 'USD', amount: '5000.00' },
      ]);
    });

    it('reports the currency alongside the amount for a single-currency set', async () => {
      prisma.alumni_contributions.groupBy.mockResolvedValue([
        group('monetary', 'UGX', 400000),
      ]);
      const res = await service.getDonationStats('t-1');
      expect(res.currency).toBe('UGX');
      expect(res.mixedCurrency).toBe(false);
    });

    // alumni_contributions.currency is String? with NO db default (unlike
    // invoices.currency, which defaults KES), so a null is "not recorded".
    it('reports an unrecorded historical currency as unknown, never KES', async () => {
      prisma.alumni_contributions.groupBy.mockResolvedValue([
        group('financial', null, 100000),
      ]);
      const res = await service.getDonationStats('t-1');
      expect(res.currency).toBeNull();
      expect(res.totalAmount).toBeNull();
      expect(res.mixedCurrency).toBe(false);
      expect(res.unknownCurrency).toBe(true);
      expect(res.amountsByCurrency).toEqual([
        { currency: null, amount: '100000.00' },
      ]);
    });

    it('maps the documented financial type to monetary and preserves other buckets', async () => {
      prisma.alumni_contributions.groupBy.mockResolvedValue([
        group('financial', 'NGN', 7000, 2),
        group('scholarship', 'NGN', 3000, 1),
        group('mentoring-hours', 'NGN', 0, 4),
      ]);

      const res = await service.getDonationStats('t-1');

      expect(res.totalDonations).toBe(7);
      expect(res.byType).toMatchObject({
        monetary: 2,
        scholarship: 1,
        other: 4,
      });
      expect(res.byType.scholarship).not.toBe(res.byType.monetary);
    });

    it('groups by currency so the buckets can be distinguished at all', async () => {
      prisma.alumni_contributions.groupBy.mockResolvedValue([]);
      await service.getDonationStats('t-1');
      expect(prisma.alumni_contributions.groupBy.mock.calls[0][0].by).toEqual([
        'contribution_type',
        'currency',
      ]);
    });
  });
});

describe('BPB-ALUMNI-OUTCOMES-INTERNATIONAL primitive', () => {
  it('BP-BLUEPRINT-0726-AC-001 collects nothing and labels no metric complete when the definition lacks inventory, denominator or nonresponse rule and withdraws an unsupported claim on correction', async () => {
    const tx = {
      alumni_metric_definitions: {
        create: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn(),
      },
      audit_logs: { create: jest.fn() },
    };
    let def: Record<string, unknown> | null = null;
    const prisma = {
      alumni_metric_definitions: {
        findFirst: jest.fn().mockImplementation(({ where }) => (where.intent_id ? null : def)),
      },
      alumni_metric_values: {
        findFirst: jest.fn().mockResolvedValue({
          numerator: { toString: () => '30' },
          denominator: { toString: () => '40' },
          nonresponse_count: 5,
          cohort_size: 40,
          source_evidence_ref: 'SRC',
          nonresponse_evidence_ref: 'NR',
          as_of: new Date(),
        }),
      },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const service = new F49MetricsService(prisma as never);
    for (const element of ['event_inventory_ref', 'denominator_rule', 'nonresponse_rule'] as const) {
      await expect(
        service.activate(F49_CTX, {
          organization_id: 'o-1',
          intent_id: `i-${element}`,
          name: 'Employment',
          ...F49_DEFINITION,
          [element]: undefined,
        } as never),
      ).rejects.toMatchObject({ code: F49ErrorCode.ALUMNI_METRIC_NOT_MEASURED });
    }
    // Nothing collected: no transaction, no definition row.
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.alumni_metric_definitions.create).not.toHaveBeenCalled();

    // A stored definition missing its nonresponse rule is never COMPLETE.
    def = { id: 'm-1', ...F49_DEFINITION, nonresponse_rule: null, state: 'ACTIVE', kill_switch_engaged: false };
    expect(await service.read(F49_CTX, 'm-1')).toMatchObject({ completeness: 'NOT_MEASURED', numerator: null });

    // Correction withdraws the claim (state flip + audit), never edits a value.
    const withdrawn = await service.withdraw(F49_CTX, 'm-1', {
      organization_id: 'o-1',
      expected_version: 1,
      reason_code: 'CORRECTION',
      correction_ref: 'COR-1',
    } as never);
    expect(withdrawn).toEqual({ id: 'm-1', state: 'WITHDRAWN', version: 2 });
    expect(tx.alumni_metric_definitions.updateMany.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: 't-1', organization_id: 'o-1', id: 'm-1', version: 1 },
      data: { state: 'WITHDRAWN', correction_ref: 'COR-1' },
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe('alumni.metric.withdrawn');
    def = { ...def, nonresponse_rule: 'reported separately', state: 'WITHDRAWN' };
    expect((await service.read(F49_CTX, 'm-1')).completeness).toBe('NOT_MEASURED');
  });
});
