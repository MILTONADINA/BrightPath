import { AlumniMetricsService as F49MetricsService } from '../alumni-outcomes/alumni-metrics.service';
import { GovernedAlumniEvidenceService as F49EvidenceService } from '../alumni-outcomes/governed-evidence/governed-alumni-evidence.service';
import { ErrorCode as F49ErrorCode } from '../common/errors/error-codes';
import {
  COMPLETE_DEFINITION as F49_DEFINITION,
  CTX as F49_CTX,
  directRun,
} from '../alumni-outcomes/alumni-outcomes.spec-helper';
import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AlumniStatsService } from './alumni-stats.service';
import { prismaClientDouble } from '../common/testing/prisma-double.spec-helper';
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
import {
  reconcileFinanceClaim,
  type FinanceSettlementFacts,
} from './alumni-contribution-model-rules.helper';
import {
  donationStatsView,
  ledgerDonationTotals,
} from './alumni-donation-totals.helper';

const TENANT = 't-1';
const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

describe('AlumniStatsService', () => {
  let service: AlumniStatsService;
  let prisma: {
    alumni: { count: jest.Mock; groupBy: jest.Mock };
    alumni_contribution_families: { findMany: jest.Mock; count: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      alumni: { count: jest.fn(), groupBy: jest.fn() },
      // FR-006: donation totals read the contribution-family finance index.
      alumni_contribution_families: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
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

  // Feature 44 FR-006 / US-44.3 / SC-003: a donation total is the sum of exact
  // finance-ledger settlements, never of a typed amount or contribution type.
  describe('getDonationStats', () => {
    it('totals only proved ledger settlements: with the finance port unconfigured every claim is unproved and nothing is summed', async () => {
      prisma.alumni_contribution_families.findMany.mockResolvedValueOnce([
        financeRow('f-1', 's-1'),
        financeRow('f-2', 's-2'),
        financeRow('f-3', null),
      ]);
      prisma.alumni_contribution_families.count.mockResolvedValueOnce(2);
      const res = await service.getDonationStats(TENANT);
      // Money crosses the API as an exact decimal string, never a float.
      expect(res).toEqual({
        source: 'finance_ledger',
        totalDonations: 0,
        totalAmount: '0.00',
        currency: null,
        mixedCurrency: false,
        amountsByCurrency: [],
        unprovedCount: 5,
        unreconciledCount: 3,
        ledgerCorrectedCount: 0,
        legacyUnverifiedCount: 2,
        complete: true,
      });
    });

    it('applies a year window when given', async () => {
      await service.getDonationStats(TENANT, 2025);
      // Finance records: the school-local receipt (settlement) instant.
      const where =
        prisma.alumni_contribution_families.findMany.mock.calls[0][0].where;
      expect(where.alumni_contribution_instants).toEqual({
        some: {
          tenant_id: TENANT,
          kind: 'receipt',
          local_value: { gte: '2025-01-01', lt: '2026-01-01' },
        },
      });
      // Legacy rows: contribution_date (@db.Date, the day the gift was made).
      const legacy =
        prisma.alumni_contribution_families.count.mock.calls[0][0].where;
      const date = legacy.alumni_contributions.is.contribution_date;
      expect(legacy.alumni_contributions.is.tenant_id).toBe(TENANT);
      expect(date.gte.toISOString()).toBe('2025-01-01T00:00:00.000Z');
      expect(date.lt.toISOString()).toBe('2026-01-01T00:00:00.000Z');
    });

    it('omits the year window when not given', async () => {
      await service.getDonationStats(TENANT);
      expect(
        prisma.alumni_contribution_families.findMany.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: TENANT,
        family: 'finance',
        state: 'RECEIVED_SETTLED',
        leaf_organization_id: { not: null },
      });
      expect(
        prisma.alumni_contribution_families.count.mock.calls[0][0].where,
      ).toEqual({ tenant_id: TENANT, family: 'LEGACY_UNVERIFIED' });
    });

    it('FR-006 / US-44.3 only finance-proved settled records feed the totals; legacy and typed claims are excluded', async () => {
      await service.getDonationStats(TENANT, undefined, {
        tenantWide: false,
        organizationIds: ['org-a'],
      });
      const scan =
        prisma.alumni_contribution_families.findMany.mock.calls[0][0];
      // Only settled finance families of the caller's leaf schools are read,
      // keyset-paged and bounded.
      expect(scan.where).toEqual({
        tenant_id: TENANT,
        family: 'finance',
        state: 'RECEIVED_SETTLED',
        leaf_organization_id: { in: ['org-a'] },
      });
      expect(scan.orderBy).toEqual({ id: 'asc' });
      expect(scan.take).toBe(100);
      expect(scan.select).not.toHaveProperty('amount');
      // Legacy typed rows are only counted (as unproved), scoped through the
      // alumnus's school, and never summed.
      expect(
        prisma.alumni_contribution_families.count.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: TENANT,
        family: 'LEGACY_UNVERIFIED',
        alumni: {
          is: { students: { is: { organization_id: { in: ['org-a'] } } } },
        },
      });
    });
  });

  // Cross-currency blind summation: a 5,000 USD diaspora gift plus a 100,000
  // KES local gift used to return totalAmount 105,000 with NO currency field —
  // a number in no currency, ~2x the true KES value and ~13x the true USD one.
  // The ledger totals are grouped per settlement currency (FR-006).
  describe('currency', () => {
    it('flags a donation set that spans two currencies', async () => {
      const res = await ledgerReport(
        [financeRow('f-1', 's-kes'), financeRow('f-2', 's-usd')],
        {
          's-kes': settled('KES', '100000.00'),
          's-usd': settled('USD', '5000'),
        },
      );
      expect(res.mixedCurrency).toBe(true);
      expect(res.totalAmount).toBeNull();
      expect(res.currency).toBeNull();
      expect(res.amountsByCurrency).toEqual([
        { currency: 'KES', amount: '100000.00', count: 1 },
        { currency: 'USD', amount: '5000.00', count: 1 },
      ]);
    });

    it('reports the currency alongside the amount for a single-currency set', async () => {
      const res = await ledgerReport([financeRow('f-1', 's-1')], {
        's-1': settled('UGX', '400000'),
      });
      expect(res.currency).toBe('UGX');
      expect(res.totalAmount).toBe('400000.00');
      expect(res.mixedCurrency).toBe(false);
    });

    it('reports an unrecorded historical currency as unknown, never KES', async () => {
      // A legacy typed row has no ledger currency: it is counted as unproved
      // and never lands in a currency bucket (no KES default).
      const res = await ledgerReport([], {}, {}, 1);
      expect(res.currency).toBeNull();
      expect(res.totalAmount).toBe('0.00');
      expect(res.amountsByCurrency).toEqual([]);
      expect(res.legacyUnverifiedCount).toBe(1);
      expect(res.unprovedCount).toBe(1);
      expect(JSON.stringify(res)).not.toContain('KES');
    });

    it('sums exact decimals within a currency and keeps reversed or refunded settlements out as ledger-corrected', async () => {
      const res = await ledgerReport(
        [
          financeRow('f-1', 's-1'),
          financeRow('f-2', 's-2'),
          financeRow('f-3', 's-3'),
        ],
        {
          's-1': settled('NGN', '0.10'),
          's-2': settled('NGN', '0.2'),
          's-3': { ...settled('NGN', '9000.00'), status: 'refunded' },
        },
      );
      expect(res.amountsByCurrency).toEqual([
        { currency: 'NGN', amount: '0.30', count: 2 },
      ]);
      expect(res.totalDonations).toBe(2);
      expect(res.ledgerCorrectedCount).toBe(1);
      // No typed classification feeds the totals (the byType buckets are retired).
      expect(res).not.toHaveProperty('byType');
    });

    it('leaves a claim unproved when a cited reference resolves in another currency', async () => {
      const res = await ledgerReport(
        [{ ...financeRow('f-1', 's-1'), mandate_id: 'm-1' }],
        { 's-1': settled('KES', '1000.00') },
        { 'm-1': { currency: 'USD' } },
      );
      expect(res.amountsByCurrency).toEqual([]);
      expect(res.totalDonations).toBe(0);
      expect(res.unreconciledCount).toBe(1);
    });
  });
});

function financeRow(id: string, settlementId: string | null) {
  return {
    id,
    finance_settlement_id: settlementId,
    restricted_allocation_id: null as string | null,
    mandate_id: null as string | null,
    correction_id: null as string | null,
  };
}

function settled(currency: string, amount: string): FinanceSettlementFacts {
  return {
    currency,
    status: 'settled',
    amount,
    settled_at: new Date('2026-03-01T08:00:00.000Z'),
  };
}

/** Ledger totals over one page of finance rows with configured finance ports. */
async function ledgerReport(
  rows: ReturnType<typeof financeRow>[],
  settlements: Record<string, FinanceSettlementFacts>,
  references: Record<string, { currency: string }> = {},
  legacyCount = 0,
) {
  const prisma = {
    alumni_contribution_families: {
      findMany: jest.fn().mockResolvedValueOnce(rows).mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(legacyCount),
    },
  };
  const totals = await ledgerDonationTotals(
    prisma as never,
    { tenantId: TENANT, scope: TENANT_WIDE },
    {
      financeSettlement: async (_t, id) => settlements[id] ?? null,
      financeReference: async (_t, id) => references[id] ?? null,
    },
  );
  return donationStatsView(totals);
}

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
        findFirst: jest
          .fn()
          .mockImplementation(({ where }) => (where.intent_id ? null : def)),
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
      alumni_evidence_publications: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'pub-1',
          submission_id: 'value-1',
          version: 1,
          state: 'AVAILABLE',
          snapshot_at: new Date(),
          expires_at: new Date(Date.now() + 86_400_000),
        }),
      },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    // The real governed reader with the release admitted and one version in force.
    const client = prismaClientDouble(prisma);
    const service = new F49MetricsService(
      client,
      new F49EvidenceService(client, undefined, undefined, {
        isAdmitted: async () => true,
      }),
    );
    for (const element of [
      'event_inventory_ref',
      'denominator_rule',
      'nonresponse_rule',
    ] as const) {
      await expect(
        service.activate(F49_CTX, {
          organization_id: 'o-1',
          intent_id: `i-${element}`,
          name: 'Employment',
          ...F49_DEFINITION,
          [element]: undefined,
        } as never),
      ).rejects.toMatchObject({
        code: F49ErrorCode.ALUMNI_METRIC_NOT_MEASURED,
      });
    }
    // Nothing collected: no transaction, no definition row.
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.alumni_metric_definitions.create).not.toHaveBeenCalled();

    // A stored definition missing its nonresponse rule is never COMPLETE.
    def = {
      id: 'm-1',
      ...F49_DEFINITION,
      nonresponse_rule: null,
      state: 'ACTIVE',
      kill_switch_engaged: false,
    };
    expect(await service.read(F49_CTX, 'm-1')).toMatchObject({
      completeness: 'NOT_MEASURED',
      numerator: null,
    });

    // Under the complete definition the version in force is the claim (FR-002),
    // so the refusals around it are not vacuous.
    def = { ...def, nonresponse_rule: 'reported separately' };
    expect(await service.read(F49_CTX, 'm-1')).toMatchObject({
      completeness: 'COMPLETE',
      numerator: '30',
    });
    expect(
      prisma.alumni_metric_values.findFirst.mock.calls.at(-1)?.[0].where,
    ).toMatchObject({ id: 'value-1', metric_id: 'm-1' });

    // Correction withdraws the claim (state flip + audit), never edits a value.
    const withdrawn = await service.withdraw(
      F49_CTX,
      'm-1',
      {
        organization_id: 'o-1',
        expected_version: 1,
        reason_code: 'CORRECTION',
        correction_ref: 'COR-1',
      } as never,
      directRun,
    );
    expect(withdrawn).toEqual({ id: 'm-1', state: 'WITHDRAWN', version: 2 });
    expect(
      tx.alumni_metric_definitions.updateMany.mock.calls[0][0],
    ).toMatchObject({
      where: {
        tenant_id: 't-1',
        organization_id: 'o-1',
        id: 'm-1',
        version: 1,
      },
      data: { state: 'WITHDRAWN', correction_ref: 'COR-1' },
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'alumni.metric.withdrawn',
    );
    def = {
      ...def,
      nonresponse_rule: 'reported separately',
      state: 'WITHDRAWN',
    };
    expect((await service.read(F49_CTX, 'm-1')).completeness).toBe(
      'NOT_MEASURED',
    );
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
    };
    const stats = await new AlumniStatsService(prisma as never).getStatistics(
      BPB_TENANT,
      TENANT_WIDE,
    );
    expect(stats).toEqual({
      total: 1,
      recentGraduates: 1,
      // Feature 45 FR-007: unmeasured counts are null and labelled, never 0.
      mentors: null,
      publicProfiles: null,
      notCollected: ['mentors', 'publicProfiles'],
      notMeasured: ['mentors', 'publicProfiles'],
      label: 'RECORDS',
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
// BP-BLUEPRINT-0697-001 (US-44.3, FR-005, FR-006, SC-003).
// The family-index double applies the helper's own `where` to a fixture
// ledger, so the total is whatever the real filter admits (no hand-picked
// result); the finance port resolves the fixture settlements.
// ---------------------------------------------------------------------------
describe('graph-alumni-contribution-model D4 behaviour', () => {
  type FixtureFamily = {
    id: string;
    tenant_id: string;
    family: string;
    state: string;
    leaf_organization_id: string | null;
    finance_settlement_id: string | null;
    restricted_allocation_id: string | null;
    mandate_id: string | null;
    correction_id: string | null;
  };
  const family = (
    id: string,
    over: Partial<FixtureFamily> = {},
  ): FixtureFamily => ({
    id,
    tenant_id: 'tenant-a',
    family: 'finance',
    state: 'RECEIVED_SETTLED',
    leaf_organization_id: 'school-a',
    finance_settlement_id: null,
    restricted_allocation_id: null,
    mandate_id: null,
    correction_id: null,
    ...over,
  });

  const ledger: FixtureFamily[] = [
    // Derived from an exact finance settlement: counts.
    family('f-1', { finance_settlement_id: 's-12000' }),
    // Typed 5000.00 KES with no settlement or allocation reference.
    family('f-2-typed'),
    // Legacy row mapped to LEGACY_UNVERIFIED, never to settled money (FR-002).
    family('f-3', {
      family: 'LEGACY_UNVERIFIED',
      state: 'LEGACY_UNVERIFIED',
      leaf_organization_id: null,
    }),
    // A finance claim that is only OFFERED (no settlement yet).
    family('f-4', { state: 'OFFERED', finance_settlement_id: 's-300-usd' }),
    // A settled claim citing a mandate that resolves in another currency.
    family('f-5', { finance_settlement_id: 's-500', mandate_id: 'm-usd' }),
  ];
  const settlements: Record<string, FinanceSettlementFacts> = {
    's-12000': {
      currency: 'KES',
      status: 'settled',
      amount: '12000.00',
      settled_at: new Date('2026-02-01T09:00:00.000Z'),
    },
    's-300-usd': {
      currency: 'USD',
      status: 'settled',
      amount: '300.00',
      settled_at: new Date('2026-02-02T09:00:00.000Z'),
    },
    's-500': {
      currency: 'KES',
      status: 'settled',
      amount: '500.00',
      settled_at: new Date('2026-02-03T09:00:00.000Z'),
    },
  };
  const ports = {
    financeSettlement: async (_t: string, id: string) =>
      settlements[id] ?? null,
    financeReference: async (_t: string, id: string) =>
      id === 'm-usd' ? { currency: 'USD' } : null,
  };

  function admits(row: FixtureFamily, where: Record<string, any>) {
    const leaf = where.leaf_organization_id;
    return (
      row.tenant_id === where.tenant_id &&
      row.family === where.family &&
      (where.state === undefined || row.state === where.state) &&
      (leaf === undefined ||
        ('not' in leaf ? row.leaf_organization_id !== null : true)) &&
      (where.id?.gt === undefined || row.id > where.id.gt)
    );
  }
  function indexOver(rows: FixtureFamily[]) {
    return {
      alumni_contribution_families: {
        findMany: jest.fn(
          async (args: { where: Record<string, any>; take: number }) =>
            rows
              .filter((row) => admits(row, args.where))
              .sort((a, b) => a.id.localeCompare(b.id))
              .slice(0, args.take),
        ),
        count: jest.fn(
          async (args: { where: Record<string, any> }) =>
            rows.filter((row) => admits(row, args.where)).length,
        ),
      },
    };
  }

  it('BP-BLUEPRINT-0697-AC-001 A typed donation amount never becomes received money', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const prisma = indexOver(ledger);
    const report = donationStatsView(
      await ledgerDonationTotals(
        prisma as never,
        {
          tenantId: 'tenant-a',
          scope: { tenantWide: true, organizationIds: [] },
        },
        ports,
      ),
    );

    // The total is the settled ledger only: the typed 5000.00 KES, the legacy
    // row, the unsettled USD claim and the mismatched mandate raise nothing.
    expect(report.totalDonations).toBe(1);
    expect(report.totalAmount).toBe('12000.00');
    expect(report.currency).toBe('KES');
    expect(report.amountsByCurrency).toEqual([
      { currency: 'KES', amount: '12000.00', count: 1 },
    ]);
    expect(report.mixedCurrency).toBe(false);
    // The typed claim and the incompatible reference are unproved; the legacy
    // row is counted as unverified.
    expect(report.unreconciledCount).toBe(2);
    expect(report.legacyUnverifiedCount).toBe(1);
    expect(report.unprovedCount).toBe(3);
    // Signal finance_reference_unreconciled is emitted once, without identifiers.
    const signals = warn.mock.calls.filter((c) =>
      String(c[0]).includes('finance_reference_unreconciled'),
    );
    expect(signals).toHaveLength(1);
    expect(String(signals[0][0])).not.toContain('f-2-typed');
    warn.mockRestore();

    // The unproved claim: no received money, no receipt, one unreconciled signal.
    const typed = reconcileFinanceClaim('KES', null);
    expect(typed).toEqual({
      proved: false,
      received_money_created: false,
      receipt_allowed: false,
      signal: 'finance_reference_unreconciled',
    });
    // A settlement in another currency leaves the claim unproved as well.
    const otherCurrency = reconcileFinanceClaim(
      'KES',
      settlements['s-300-usd'],
    );
    expect(otherCurrency.proved).toBe(false);
    expect(otherCurrency.receipt_allowed).toBe(false);

    // Removing the typed row changes nothing: it never contributed.
    const without = donationStatsView(
      await ledgerDonationTotals(
        indexOver(ledger.filter((row) => row.id !== 'f-2-typed')) as never,
        {
          tenantId: 'tenant-a',
          scope: { tenantWide: true, organizationIds: [] },
        },
        ports,
      ),
    );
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
    id: 'inv-1',
    measure_kinds: ['MEETING', 'CONNECTION', 'FEEDBACK', 'OUTCOME'],
    approved_at: PAST,
    effective_from: PAST,
    effective_to: null,
    kill_switch: false,
  };
  const MEETING = {
    intent_id: '33333333-3333-4333-8333-333333333333',
    relationship_id: 'rel-1',
    kind: 'MEETING' as const,
    observed: true,
    occurred_at: new Date().toISOString(),
  };

  function measures(
    inventory: unknown,
    relState = 'ACTIVE',
    groups: unknown[] = [],
  ) {
    const tx = {
      mentorship_measures: {
        create: jest.fn((a) => Promise.resolve({ id: 'm-1', ...a.data })),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      mentorship_measures: {
        findFirst: jest.fn().mockResolvedValue(null),
        groupBy: jest.fn().mockResolvedValue(groups),
      },
      mentorship_relationships: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'rel-1',
          mentor_user_id: 'mentor-1',
          mentee_user_id: 'mentee-1',
          state: relState,
        }),
      },
      mentorship_event_inventories: {
        findFirst: jest.fn().mockResolvedValue(inventory),
      },
      mentorship_relationship_exits: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ relationship_id: 'rel-withdrawn' }]),
      },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const scopes = { holds: jest.fn().mockResolvedValue(false) };
    return {
      svc: new AlumniMentorshipMeasuresService(prisma as any, scopes as any),
      prisma,
      tx,
    };
  }

  it('BP-BLUEPRINT-0718-AC-001 Mentorship measures are not collected without an approved inventory', async () => {
    // Alumni statistics never infer mentorship measures from alumni counts:
    // with alumni present, mentors/publicProfiles stay null and listed as
    // not collected, and no mentorship table is read (the double has none).
    const statsPrisma = {
      alumni: {
        count: jest.fn().mockResolvedValue(42),
        groupBy: jest
          .fn()
          .mockResolvedValue([{ graduation_year: 2015, _count: { _all: 42 } }]),
      },
      alumni_contributions: { groupBy: jest.fn() },
    };
    const stats = await new AlumniStatsService(
      statsPrisma as any,
    ).getStatistics('t-1', TENANT_WIDE);
    expect(stats.mentors).toBeNull();
    expect(stats.publicProfiles).toBeNull();
    expect(stats.notCollected).toEqual(['mentors', 'publicProfiles']);

    // No inventory: the meeting is not stored and the report says NOT_COLLECTED.
    const none = measures(null);
    await expect(none.svc.recordMeasure(SCOPE, MEETING)).resolves.toEqual({
      collected: false,
      status: 'NOT_COLLECTED',
    });
    expect(none.tx.mentorship_measures.create).not.toHaveBeenCalled();
    const empty = await none.svc.report(SCOPE);
    expect(empty.measures.every((m) => m.status === 'NOT_COLLECTED')).toBe(
      true,
    );

    // Under an approved inventory: exact completeness; missing stays missing.
    const live = measures(INVENTORY, 'ACTIVE', [
      { observed: true, _count: { _all: 7 } },
      { observed: false, _count: { _all: 3 } },
    ]);
    await expect(live.svc.recordMeasure(SCOPE, MEETING)).resolves.toMatchObject(
      { collected: true },
    );
    const report = await live.svc.report(SCOPE);
    const meeting = report.measures.find((m) => m.kind === 'MEETING');
    expect(meeting).toEqual({
      kind: 'MEETING',
      status: 'COLLECTED',
      observed: 7,
      denominator: 10,
      missing: 3,
      completeness: 0.7,
    });
    // withdrawn pairs are excluded from projection.
    expect(
      live.prisma.mentorship_measures.groupBy.mock.calls[0][0].where
        .relationship_id,
    ).toEqual({ notIn: ['rel-withdrawn'] });

    // Withdrawal (relationship ended) and the kill switch stop collection.
    await expect(
      measures(INVENTORY, 'ENDED').svc.recordMeasure(SCOPE, MEETING),
    ).resolves.toMatchObject({ collected: false });
    await expect(
      measures({ ...INVENTORY, kill_switch: true }).svc.recordMeasure(
        SCOPE,
        MEETING,
      ),
    ).resolves.toMatchObject({ collected: false });
  });
});
