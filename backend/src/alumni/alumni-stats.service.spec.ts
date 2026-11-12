import { Test, TestingModule } from '@nestjs/testing';
import { AlumniStatsService } from './alumni-stats.service';
import { PrismaService } from '../prisma/prisma.service';
import { reconcileFinanceClaim } from './alumni-contribution-model-rules.helper';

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
    it('buckets graduation years into decades; mentors/publicProfiles are 0', async () => {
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
        mentors: 0,
        publicProfiles: 0,
        byDecade: { '1990': 5, '2000': 5 },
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

// ---------------------------------------------------------------------------
// Test Coverage Map: PRODUCT-D4-BPB-ALUMNI-CONTRIBUTION-MODEL,
// BP-BLUEPRINT-0697-001 (US-44.3, FR-005, FR-006).
// The groupBy double applies the service's own `where` to a fixture ledger, so
// the total is whatever the real filter admits (no hand-picked result).
// ---------------------------------------------------------------------------
describe('graph-alumni-contribution-model D4 behaviour', () => {
  type FixtureRow = {
    tenant_id: string;
    contribution_type: string;
    currency: string;
    amount: string;
    family: { family: string; state: string } | null;
  };

  const ledger: FixtureRow[] = [
    // Derived from an exact finance settlement: counts.
    {
      tenant_id: 'tenant-a',
      contribution_type: 'monetary',
      currency: 'KES',
      amount: '12000.00',
      family: { family: 'finance', state: 'RECEIVED_SETTLED' },
    },
    // Typed 5000.00 KES with no settlement or allocation reference.
    {
      tenant_id: 'tenant-a',
      contribution_type: 'monetary',
      currency: 'KES',
      amount: '5000.00',
      family: null,
    },
    // Legacy row mapped to LEGACY_UNVERIFIED, never to settled money (FR-002).
    {
      tenant_id: 'tenant-a',
      contribution_type: 'monetary',
      currency: 'KES',
      amount: '700.00',
      family: { family: 'LEGACY_UNVERIFIED', state: 'LEGACY_UNVERIFIED' },
    },
    // A finance claim that is only OFFERED (no settlement yet).
    {
      tenant_id: 'tenant-a',
      contribution_type: 'monetary',
      currency: 'USD',
      amount: '300.00',
      family: { family: 'finance', state: 'OFFERED' },
    },
  ];

  function groupByOver(rows: FixtureRow[]) {
    return jest.fn(async (args: { where: Record<string, any> }) => {
      const required = args.where.alumni_contribution_families?.is;
      const admitted = rows.filter(
        (row) =>
          row.tenant_id === args.where.tenant_id &&
          !!required &&
          row.family !== null &&
          row.family.family === required.family &&
          row.family.state === required.state,
      );
      const groups = new Map<string, any>();
      for (const row of admitted) {
        const key = `${row.contribution_type}|${row.currency}`;
        const group = groups.get(key) ?? {
          contribution_type: row.contribution_type,
          currency: row.currency,
          _count: { _all: 0 },
          _sum: { amount: 0 },
        };
        group._count._all += 1;
        group._sum.amount = Number(group._sum.amount) + Number(row.amount);
        groups.set(key, group);
      }
      return [...groups.values()];
    });
  }

  it('BP-BLUEPRINT-0697-AC-001 A typed donation amount never becomes received money', async () => {
    const prisma = {
      alumni: { count: jest.fn(), groupBy: jest.fn() },
      alumni_contributions: { groupBy: groupByOver(ledger) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [AlumniStatsService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    const stats = module.get(AlumniStatsService);

    const report = await stats.getDonationStats('tenant-a', undefined, {
      tenantWide: true,
      organizationIds: [],
    });

    // The total is the settled ledger only: the typed 5000.00 KES, the legacy
    // 700.00 and the unsettled USD claim raise nothing.
    expect(report.totalDonations).toBe(1);
    expect(report.totalAmount).toBe('12000.00');
    expect(report.currency).toBe('KES');
    expect(report.amountsByCurrency).toEqual([{ currency: 'KES', amount: '12000.00' }]);
    expect(report.mixedCurrency).toBe(false);
    const where = prisma.alumni_contributions.groupBy.mock.calls[0][0].where;
    expect(where.alumni_contribution_families).toEqual({
      is: { family: 'finance', state: 'RECEIVED_SETTLED' },
    });
    expect(where.tenant_id).toBe('tenant-a');

    // The unproved claim: no received money, no receipt, one unreconciled signal.
    const typed = reconcileFinanceClaim('KES', null);
    expect(typed).toEqual({
      proved: false,
      received_money_created: false,
      receipt_allowed: false,
      signal: 'finance_reference_unreconciled',
    });
    // A settlement in another currency leaves the claim unproved as well.
    const otherCurrency = reconcileFinanceClaim('KES', {
      currency: 'USD',
      status: 'settled',
    });
    expect(otherCurrency.proved).toBe(false);
    expect(otherCurrency.receipt_allowed).toBe(false);

    // Removing the typed row changes nothing: it never contributed.
    prisma.alumni_contributions.groupBy = groupByOver(
      ledger.filter((row) => row.amount !== '5000.00'),
    );
    const without = await stats.getDonationStats('tenant-a', undefined, {
      tenantWide: true,
      organizationIds: [],
    });
    expect(without.totalAmount).toBe(report.totalAmount);
    expect(without.totalDonations).toBe(report.totalDonations);
  });
});
