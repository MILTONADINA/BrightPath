import { AlumniMetricsService as F49MetricsService } from '../alumni-outcomes/alumni-metrics.service';
import { ErrorCode as F49ErrorCode } from '../common/errors/error-codes';
import { COMPLETE_DEFINITION as F49_DEFINITION, CTX as F49_CTX } from '../alumni-outcomes/alumni-outcomes.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { AlumniStatsService } from './alumni-stats.service';
import { PrismaService } from '../prisma/prisma.service';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateAlumniDto } from './dto/alumni.dto';
import { refuseNonConformingAlumniWrite } from './alumni-conversion.helper';
import { linkAward, listAwardProjections } from './alumni-award-links.helper';
import {
  buildConsentWorld,
  SCHOOL as BPB_SCHOOL,
  STUDENT as BPB_STUDENT,
  TENANT as BPB_TENANT,
} from './alumni-consent-fake.spec-helper';
import { assertsAwardFromAlumniInput } from '../common/graph-alumni-profile-consent-policy-helper';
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

// ===========================================================================
// BPB-ALUMNI-PROFILE-CONSENT D4 journey anchor (FR-005, FR-006, US-50.5).
// ===========================================================================

describe('BPB-ALUMNI-PROFILE-CONSENT', () => {
  it('journey BP-BLUEPRINT-0686-AC-001 an alumni copy of a degree title cannot assert a new award and only academic authority supplies the projection', async () => {
    // 1. An alumni-side copy of a degree title is refused as award evidence.
    const copy = { degree_obtained: 'Doctor of Philosophy' };
    const dto = plainToInstance(UpdateAlumniDto, copy);
    expect(
      await validate(dto, { whitelist: true, forbidNonWhitelisted: true }),
    ).toEqual([]);
    expect(assertsAwardFromAlumniInput(copy)).toEqual(['degree_obtained']);
    expect(() => refuseNonConformingAlumniWrite({ ...dto })).toThrow(
      expect.objectContaining({ code: 'ALUMNI.AWARD.AUTHORITY_ONLY' }),
    );

    // 2. Only an immutable issuance from the academic authority can be linked;
    // a mutable copy or no authority answer asserts nothing.
    const { db, deps, staff } = await buildConsentWorld();
    const issuance = {
      award_ref: 'award-bsc',
      tenant_id: BPB_TENANT,
      organization_id: BPB_SCHOOL,
      student_id: BPB_STUDENT,
      label: 'BSc Computer Science',
      issued_period: '2024',
      immutable: true as const,
    };
    deps.ports.awardFacts.mockResolvedValueOnce(null);
    await expect(
      linkAward(deps, staff, {
        award_ref: 'award-bsc',
        award_version: 1,
        intent_id: 'no-authority',
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.AWARD.AUTHORITY_ONLY' });
    deps.ports.awardFacts.mockResolvedValueOnce({
      ...issuance,
      award_ref: 'award-phd',
      label: 'Doctor of Philosophy',
      immutable: false,
    });
    await expect(
      linkAward(deps, staff, {
        award_ref: 'award-phd',
        award_version: 1,
        intent_id: 'mutable-copy',
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.AWARD.AUTHORITY_ONLY' });
    expect(db.alumni_award_links.rows).toHaveLength(0);

    deps.ports.awardFacts.mockResolvedValue(issuance);
    const linked = await linkAward(deps, staff, {
      award_ref: 'award-bsc',
      award_version: 1,
      intent_id: 'authority',
    });
    expect(linked).toMatchObject({
      award_ref: 'award-bsc',
      label: 'BSc Computer Science',
      issued_period: '2024',
      award_version: 1,
    });
    // The stored association holds the reference only; the label is read
    // from the authority each time, never from the alumni copy.
    expect(db.alumni_award_links.rows[0]).not.toHaveProperty('label');
    expect(db.alumni.rows[0].degree_obtained).toBe('Legacy copy');
    deps.ports.awardFacts.mockResolvedValue({
      ...issuance,
      label: 'BSc Computer Science (reissued)',
    });
    expect((await listAwardProjections(deps, staff))[0].projection).toEqual({
      award_ref: 'award-bsc',
      label: 'BSc Computer Science (reissued)',
      issued_period: '2024',
    });

    // 3. The alumni statistics never read or report the degree copy: they
    // aggregate the institutional graduation record only.
    const prisma = {
      alumni: {
        count: jest.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(1),
        groupBy: jest
          .fn()
          .mockResolvedValue([{ graduation_year: 2024, _count: { _all: 1 } }]),
      },
      alumni_contributions: { groupBy: jest.fn() },
    };
    const stats = await new AlumniStatsService(prisma as never).getStatistics(
      BPB_TENANT,
      TENANT_WIDE,
    );
    expect(stats).toEqual({
      total: 1,
      recentGraduates: 1,
      mentors: 0,
      publicProfiles: 0,
      byDecade: { '2020': 1 },
    });
    expect(prisma.alumni.groupBy.mock.calls[0][0].by).toEqual([
      'graduation_year',
    ]);
    const queried = JSON.stringify([
      ...prisma.alumni.count.mock.calls,
      ...prisma.alumni.groupBy.mock.calls,
    ]);
    expect(queried).not.toContain('degree_obtained');
    expect(JSON.stringify(stats)).not.toContain('Doctor of Philosophy');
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
