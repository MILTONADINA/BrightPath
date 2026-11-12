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
    it('FR-007 US-45.5 buckets graduation years into decades; mentors/publicProfiles are not collected', async () => {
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
// Feature 45 Test Coverage Map, D4 behaviour anchor (BP-BLUEPRINT-0718).
// ---------------------------------------------------------------------------
import { AlumniMentorshipMeasuresService } from './alumni-mentorship-measures.service';

describe('graph-alumni-directory-mentorship D4 behaviour', () => {
  const SCOPE = { tenantId: 't-1', organizationId: 'o-1', actorId: 'mentee-1' };
  const PAST = new Date('2026-01-01T00:00:00Z');
  const INVENTORY = {
    id: 'inv-1', measure_kinds: ['MEETING', 'CONNECTION', 'FEEDBACK', 'OUTCOME'],
    approved_at: PAST, effective_from: PAST, effective_to: null, kill_switch: false,
  };
  const MEETING = {
    intent_id: '33333333-3333-4333-8333-333333333333', relationship_id: 'rel-1',
    kind: 'MEETING' as const, observed: true, occurred_at: new Date().toISOString(),
  };

  function measures(inventory: unknown, relState = 'ACTIVE', groups: unknown[] = []) {
    const tx = {
      mentorship_measures: { create: jest.fn((a) => Promise.resolve({ id: 'm-1', ...a.data })) },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      mentorship_measures: { findFirst: jest.fn().mockResolvedValue(null), groupBy: jest.fn().mockResolvedValue(groups) },
      mentorship_relationships: {
        findFirst: jest.fn().mockResolvedValue({ id: 'rel-1', mentor_user_id: 'mentor-1', mentee_user_id: 'mentee-1', state: relState }),
      },
      mentorship_event_inventories: { findFirst: jest.fn().mockResolvedValue(inventory) },
      mentorship_relationship_exits: { findMany: jest.fn().mockResolvedValue([{ relationship_id: 'rel-withdrawn' }]) },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const scopes = { holds: jest.fn().mockResolvedValue(false) };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { svc: new AlumniMentorshipMeasuresService(prisma as any, scopes as any), prisma, tx };
  }

  it('BP-BLUEPRINT-0718-AC-001 Mentorship measures are not collected without an approved inventory', async () => {
    // Alumni statistics never infer mentorship measures from alumni counts:
    // with alumni present, mentors/publicProfiles stay null and listed as
    // not collected, and no mentorship table is read (the double has none).
    const statsPrisma = {
      alumni: { count: jest.fn().mockResolvedValue(42), groupBy: jest.fn().mockResolvedValue([{ graduation_year: 2015, _count: { _all: 42 } }]) },
      alumni_contributions: { groupBy: jest.fn() },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const stats = await new AlumniStatsService(statsPrisma as any).getStatistics('t-1', TENANT_WIDE);
    expect(stats.mentors).toBeNull();
    expect(stats.publicProfiles).toBeNull();
    expect(stats.notCollected).toEqual(['mentors', 'publicProfiles']);

    // No inventory: the meeting is not stored and the report says NOT_COLLECTED.
    const none = measures(null);
    await expect(none.svc.recordMeasure(SCOPE, MEETING)).resolves.toEqual({ collected: false, status: 'NOT_COLLECTED' });
    expect(none.tx.mentorship_measures.create).not.toHaveBeenCalled();
    const empty = await none.svc.report(SCOPE);
    expect(empty.measures.every((m) => m.status === 'NOT_COLLECTED')).toBe(true);

    // Under an approved inventory: exact completeness; missing stays missing.
    const live = measures(INVENTORY, 'ACTIVE', [
      { observed: true, _count: { _all: 7 } },
      { observed: false, _count: { _all: 3 } },
    ]);
    await expect(live.svc.recordMeasure(SCOPE, MEETING)).resolves.toMatchObject({ collected: true });
    const report = await live.svc.report(SCOPE);
    const meeting = report.measures.find((m) => m.kind === 'MEETING');
    expect(meeting).toEqual({ kind: 'MEETING', status: 'COLLECTED', observed: 7, denominator: 10, missing: 3, completeness: 0.7 });
    // withdrawn pairs are excluded from projection.
    expect(live.prisma.mentorship_measures.groupBy.mock.calls[0][0].where.relationship_id).toEqual({ notIn: ['rel-withdrawn'] });

    // Withdrawal (relationship ended) and the kill switch stop collection.
    await expect(measures(INVENTORY, 'ENDED').svc.recordMeasure(SCOPE, MEETING)).resolves.toMatchObject({ collected: false });
    await expect(measures({ ...INVENTORY, kill_switch: true }).svc.recordMeasure(SCOPE, MEETING)).resolves.toMatchObject({ collected: false });
  });
});
