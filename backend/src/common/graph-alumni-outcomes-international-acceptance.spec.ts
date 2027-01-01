/**
 * BPB-ALUMNI-OUTCOMES-INTERNATIONAL D5 acceptance: each anchor drives the REAL
 * feature-49 services (metrics, employment outcomes, geography, chapters,
 * journeys, wires, regulator submissions) against a mocked Prisma, plus the
 * real FR-013..FR-016 primitives. Every case also proves the boundary is not
 * vacuous: the denial path writes nothing and the scoped queries carry the
 * tenant AND leaf-school predicates (Prisma bypasses RLS).
 *
 * Spec: features/feature-49-alumni-outcomes-international.md (FR-001..FR-017,
 * BP-BLUEPRINT-0726..0733). Rows FR-014, FR-015 and FR-016 are walked in full
 * by the BP-BLUEPRINT-0733-AC-001 case.
 */
import { ErrorCode } from './errors/error-codes';
import { DomainException } from './errors/domain.exception';
import { prismaClientDouble } from './testing/prisma-double.spec-helper';
import { completionPolicyInput } from './graph-alumni-outcomes-international-policy-helper';
import { AlumniMetricsService } from '../alumni-outcomes/alumni-metrics.service';
import { AlumniEmploymentOutcomesService } from '../alumni-outcomes/alumni-employment-outcomes.service';
import { AlumniGeographyService } from '../alumni-outcomes/alumni-geography.service';
import { AlumniChaptersService } from '../alumni-outcomes/alumni-chapters.service';
import { AlumniJourneysService } from '../alumni-outcomes/alumni-journeys.service';
import { GovernedAlumniEvidenceService } from '../alumni-outcomes/governed-evidence/governed-alumni-evidence.service';
import { frozenValues } from '../alumni-outcomes/governed-evidence/evidence-stored-shape';
import { AlumniWiresService } from '../alumni-outcomes/alumni-wires.service';
import { AlumniRegulatorSubmissionsService } from '../alumni-outcomes/alumni-regulator-submissions.service';
import { memberDigest } from '../alumni-outcomes/alumni-outcome-cohort.helper';
import { requestDigest } from '../alumni-outcomes/alumni-outcomes-intent.helper';
import {
  ALUMNI_EFFECTS,
  ALUMNI_RELEASE_CLAIMS,
  effectAuthorized,
  evaluateReleaseClaim,
} from '../alumni-outcomes/alumni-journey-claims.helper';
import { WIRE_PREREQUISITE_ELEMENTS } from '../alumni-outcomes/alumni-wire-prerequisite.helper';
import {
  ALUMNI_RECOVERY_MATRIX,
  ENABLED_ALUMNI_JOURNEYS,
  journeyEnablable,
  matrixGaps,
  RECOVERY_CASES,
  RecoveryCase,
} from '../alumni-outcomes/alumni-recovery-matrix';
import {
  denyWithoutPresence,
  holdForModeration,
  nextSettlementStep,
  propagationComplete,
  resolveModerationAppeal,
  RESTRICTION_SURFACES,
  restoreGrants,
  restrictionPropagation,
  unsyncedBytesRecoverable,
} from '../alumni-outcomes/alumni-restriction.helper';
import {
  ALUMNI_OUTCOMES_REGISTER,
  GLOBAL_AC_COLUMNS,
  isRowActivatable,
  rowActivationBlockers,
} from '../alumni-outcomes/alumni-outcomes-register';
import { alumniEventCapacityConflict } from '../alumni/alumni-registration.helper';
import {
  COMPLETE_DEFINITION,
  CTX,
  directRun,
} from '../alumni-outcomes/alumni-outcomes.spec-helper';

type Fn = jest.Mock;
const LEAF = { tenant_id: CTX.tenantId, organization_id: CTX.organizationId };
const OTHER_SCHOOL = { ...CTX, organizationId: 'o-2' };
const NOW = new Date();
const LATER = new Date(NOW.getTime() + 30 * 86_400_000);

/** A Prisma double whose $transaction runs the callback on `tx`. */
type Double = Record<string, any>;

function prismaDouble(
  models: Record<string, Record<string, Fn>>,
  tx: Record<string, Record<string, Fn>> = {},
): Double {
  const txClient = {
    audit_logs: { create: jest.fn() },
    alumni_report_reads: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
    },
    ...tx,
  };
  return {
    ...models,
    tx: txClient,
    $transaction: jest.fn((fn: (t: Double) => unknown) => fn(txClient)),
  };
}

/**
 * A real client over the delegates the metric, geography and journey readers
 * use; a delegate a world does not declare stays undefined.
 */
function clientOver(double: Double) {
  return prismaClientDouble({
    alumni_evidence_publications: double.alumni_evidence_publications,
    // FR-021: no journey evidence has ended.
    alumni_journey_record_endings: { findFirst: jest.fn() },
    alumni_journey_evidence: double.alumni_journey_evidence,
    alumni_metric_definitions: double.alumni_metric_definitions,
    alumni_metric_values: double.alumni_metric_values,
    $transaction: double.$transaction,
  });
}

async function codeOf(run: () => unknown): Promise<string | undefined> {
  try {
    await run();
  } catch (error) {
    if (error instanceof DomainException) return error.code;
    const response = (error as { getResponse?: () => unknown }).getResponse?.();
    return (response as { code?: string } | undefined)?.code;
  }
  return undefined;
}

// ---------------------------------------------------------- published versions

/** One published evidence version of the caller's school. */
function version(
  family: 'METRIC_VALUES' | 'GEOGRAPHY' | 'JOURNEY' | 'WIRE_PREREQUISITE',
  subjectKey: string,
  submissionId: string,
  projection: unknown = {},
) {
  return {
    ...LEAF,
    id: `pub-${submissionId}`,
    family,
    subject_key: subjectKey,
    submission_id: submissionId,
    version: 1,
    supersedes_publication_id: null,
    state: 'AVAILABLE',
    projection,
    policy_version_ref: 'pv-1',
    snapshot_at: NOW,
    expires_at: LATER,
  };
}

/** Publication table honouring every equality predicate the reader sends. */
function publications(rows: Record<string, unknown>[]) {
  const matching = ({ where }: { where: Record<string, unknown> }) =>
    rows.filter((row) =>
      Object.entries(where).every(([key, value]) => row[key] === value),
    );
  return {
    findFirst: jest.fn(async (q) => matching(q)[0] ?? null),
    findMany: jest.fn(async (q) => matching(q)),
  };
}

/** The real governed reader, release admitted, over the same double. */
function evidenceOver(prisma: Double) {
  return new GovernedAlumniEvidenceService(
    clientOver(prisma),
    undefined,
    undefined,
    { isAdmitted: async () => true },
  );
}

// ------------------------------------------------------------ employment world

const IDS = Array.from(
  { length: 40 },
  (_, i) => `al-${String(i).padStart(2, '0')}`,
);

function cohortRow(digest = memberDigest(IDS)) {
  return {
    id: 'c-1',
    ...LEAF,
    purpose: 'RESEARCH',
    period_start: new Date('2025-01-01'),
    period_end: new Date('2025-12-31'),
    graduation_year_from: 2020,
    graduation_year_to: 2024,
    provenance_ref: 'registrar-export-v3',
    selection_bias_note: 'reached graduates with a current contact only',
    row_count: IDS.length,
    member_digest: digest,
  };
}

function employmentWorld(opts: {
  employmentGranted?: string[];
  industryGranted?: string[];
  employed?: string[];
  industries?: { alumni_id: string; industry: string }[];
  storedDigest?: string;
}) {
  const prisma = prismaDouble({
    alumni_outcome_cohorts: {
      findFirst: jest.fn().mockResolvedValue(cohortRow(opts.storedDigest)),
    },
    alumni: {
      findMany: jest.fn().mockResolvedValue(IDS.map((id) => ({ id }))),
    },
    alumni_employment: {
      groupBy: jest
        .fn()
        .mockResolvedValue(
          (opts.employed ?? []).map((alumni_id) => ({ alumni_id })),
        ),
      findMany: jest.fn().mockResolvedValue(opts.industries ?? []),
    },
  });
  const grants = {
    grantedAlumni: jest.fn(
      async (_ctx: unknown, field: string) =>
        new Set(
          field === 'EMPLOYMENT'
            ? (opts.employmentGranted ?? [])
            : (opts.industryGranted ?? []),
        ),
    ),
  };
  return {
    prisma,
    grants,
    service: new AlumniEmploymentOutcomesService(
      prisma as never,
      grants as never,
    ),
  };
}

// ------------------------------------------------------------- geography world

function geographyWorld(
  rows: { region_code: string; count: number }[],
  subjectKey = 'COUNTRY:',
) {
  // The cells are stored as the publish step stores them: typed columns.
  const prisma = prismaDouble({
    alumni_evidence_publications: publications([
      {
        ...version('GEOGRAPHY', subjectKey, 'geo-1'),
        ...frozenValues('GEOGRAPHY', {
          regions: rows.map((row) => ({ ...row })),
        }),
      },
    ]),
  });
  return {
    prisma,
    service: new AlumniGeographyService(
      clientOver(prisma),
      evidenceOver(prisma),
    ),
  };
}

// ------------------------------------------------------------------ wire world

const WIRE_BODY = {
  country_code: 'GB',
  currency: 'GBP',
  account_ref: 'ACC-1',
  amount_minor: '1000',
};
const PREREQ = {
  country_code: 'GB',
  currency: 'GBP',
  account_ownership_ref: 'ACC-1',
  compliance_ref: 'AML-1',
  fees_fx_ref: 'FX-1',
  callback_reconciliation_ref: 'CB-1',
  refund_recovery_ref: 'RF-1',
  verified_at: NOW,
  valid_until: LATER,
};

function wireWorld(prerequisite: unknown, prior: unknown = null) {
  const prisma = prismaDouble(
    {
      alumni_wire_attempts: { findFirst: jest.fn().mockResolvedValue(prior) },
    },
    {
      // FR-018: the wire reads only what the version in force names.
      alumni_evidence_publications: publications(
        prerequisite
          ? [version('WIRE_PREREQUISITE', 'GB:GBP', 'prerequisite-1')]
          : [],
      ),
      alumni_wire_prerequisites: {
        findFirst: jest.fn().mockResolvedValue(prerequisite),
      },
      alumni_wire_attempts: {
        create: jest.fn().mockImplementation(({ data }) => ({
          id: 'w-1',
          intent_id: data.intent_id,
          state: data.state,
          denial_reasons: data.denial_reasons,
          reconciliation_ref: null,
          request_digest: data.request_digest,
          currency: data.currency,
          amount_minor: data.amount_minor,
        })),
      },
    },
  );
  return { prisma, service: new AlumniWiresService(prisma as never) };
}

function indeterminateAttempt(body = WIRE_BODY) {
  return {
    id: 'w-0',
    intent_id: 'i-0',
    state: 'INDETERMINATE',
    denial_reasons: [],
    reconciliation_ref: 'REC-1',
    request_digest: requestDigest(body),
    currency: 'GBP',
    amount_minor: { toString: () => '1000' },
  };
}

async function deniedReasons(
  service: AlumniWiresService,
  body: Record<string, unknown>,
  intent = 'i-1',
) {
  try {
    await service.initiate(CTX, {
      organization_id: CTX.organizationId,
      intent_id: intent,
      ...body,
    } as never);
  } catch (error) {
    expect((error as DomainException).code).toBe(
      ErrorCode.ALUMNI_WIRE_PREREQUISITE_MISSING,
    );
    return ((error as DomainException).details as { reasons: string[] })
      .reasons;
  }
  throw new Error('wire initiation unexpectedly succeeded');
}

// ------------------------------------------------------------- regulator world

const SUBMISSION = {
  organization_id: CTX.organizationId,
  intent_id: 'i-r1',
  regulator: 'TVETA',
  schema_regulator: 'NITA',
  schema_version: '2026.1',
  authority_ref: 'AUTH-1',
  cohort_id: 'c-1',
  dataset_fields: ['cohort_year', 'employed_count'],
};

function regulatorWorld(priorReceipt: unknown = null) {
  const prisma = prismaDouble(
    {
      alumni_regulator_submissions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      alumni_outcome_cohorts: { findFirst: jest.fn() },
      alumni_regulator_correction_receipts: {
        findFirst: jest.fn().mockResolvedValue(priorReceipt),
      },
    },
    {
      alumni_regulator_correction_receipts: {
        create: jest.fn().mockImplementation(({ data }) => ({
          id: 'rc-1',
          submission_id: data.submission_id,
          receipt_ref: data.receipt_ref,
          request_digest: data.request_digest,
        })),
      },
    },
  );
  return {
    prisma,
    service: new AlumniRegulatorSubmissionsService(prisma as never),
  };
}

// --------------------------------------------------------------- metric world

function metricsWorld(
  def: unknown = null,
  value: unknown = null,
  prior: unknown = null,
) {
  const prisma = prismaDouble(
    {
      alumni_metric_definitions: {
        findFirst: jest
          .fn()
          .mockImplementation(({ where }) =>
            where.intent_id !== undefined ? prior : def,
          ),
      },
      alumni_metric_values: { findFirst: jest.fn().mockResolvedValue(value) },
      alumni_evidence_publications: publications(
        value ? [version('METRIC_VALUES', 'm-1', 'value-1')] : [],
      ),
    },
    {
      alumni_metric_definitions: {
        create: jest.fn().mockResolvedValue({ id: 'm-1', version: 1 }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        count: jest.fn().mockResolvedValue(1),
      },
    },
  );
  return {
    prisma,
    service: new AlumniMetricsService(clientOver(prisma), evidenceOver(prisma)),
  };
}

const VALUE = {
  numerator: { toString: () => '30' },
  denominator: { toString: () => '40' },
  nonresponse_count: 5,
  cohort_size: 40,
  source_evidence_ref: 'SRC-1',
  nonresponse_evidence_ref: 'NR-1',
  as_of: NOW,
};

describe('BPB-ALUMNI-OUTCOMES-INTERNATIONAL acceptance', () => {
  it('BP-BLUEPRINT-0726-AC-001 an enabled dashboard without inventory or denominator collects no event and labels no metric complete', async () => {
    for (const element of [
      'event_inventory_ref',
      'denominator_rule',
      'nonresponse_rule',
    ] as const) {
      const { prisma, service } = metricsWorld();
      await expect(
        service.activate(CTX, {
          organization_id: CTX.organizationId,
          intent_id: `i-${element}`,
          name: 'Employment',
          ...COMPLETE_DEFINITION,
          [element]: undefined,
        } as never),
      ).rejects.toMatchObject({
        code: ErrorCode.ALUMNI_METRIC_NOT_MEASURED,
        details: { missing_elements: [element] },
      });
      // Nothing is collected: no transaction, no definition row, no audit.
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.tx.alumni_metric_definitions.create).not.toHaveBeenCalled();
    }

    // A stored definition missing its denominator rule reads NOT_MEASURED with no numbers.
    const incomplete = {
      id: 'm-1',
      ...LEAF,
      ...COMPLETE_DEFINITION,
      denominator_rule: null,
      state: 'ACTIVE',
      kill_switch_engaged: false,
    };
    const read = await metricsWorld(incomplete, VALUE).service.read(CTX, 'm-1');
    expect(read).toMatchObject({
      completeness: 'NOT_MEASURED',
      numerator: null,
      denominator: null,
      nonresponse_count: null,
    });
    expect(read.missing_elements).toEqual(['denominator_rule']);

    // A withdrawn (corrected) claim is NOT_MEASURED, never a zero or COMPLETE.
    const withdrawn = {
      ...incomplete,
      denominator_rule: 'all cohort members',
      state: 'WITHDRAWN',
    };
    expect(
      (await metricsWorld(withdrawn, VALUE).service.read(CTX, 'm-1'))
        .completeness,
    ).toBe('NOT_MEASURED');

    // Mutation anchor: the same value under a complete active definition IS complete.
    const active = { ...withdrawn, state: 'ACTIVE' };
    const world = metricsWorld(active, VALUE);
    expect((await world.service.read(CTX, 'm-1')).completeness).toBe(
      'COMPLETE',
    );
    // The number is the row written by the version in force (FR-002).
    expect(
      world.prisma.alumni_metric_values.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ ...LEAF, id: 'value-1', metric_id: 'm-1' });
    expect(
      world.prisma.alumni_metric_definitions.findFirst.mock.calls[0][0].where,
    ).toMatchObject(LEAF);
  });

  it('BP-BLUEPRINT-0727-AC-001 nonrespondents are included in the denominator and identifying salary cells are suppressed', async () => {
    const employmentGranted = IDS.slice(0, 30);
    const { prisma, service } = employmentWorld({
      employmentGranted,
      employed: IDS.slice(0, 18),
      industryGranted: IDS.slice(0, 12),
      industries: [
        ...IDS.slice(0, 8).map((alumni_id) => ({
          alumni_id,
          industry: 'Tech',
        })),
        ...IDS.slice(8, 12).map((alumni_id) => ({
          alumni_id,
          industry: 'Health',
        })),
      ],
    });
    const report = await service.employmentReport(CTX, {
      organization_id: CTX.organizationId,
      cohort_id: 'c-1',
    });
    // The approved denominator is the whole frozen cohort, nonrespondents included.
    expect(report.denominator).toBe(40);
    expect(report.coverage).toBe('PARTIAL');
    expect(report.categories).toEqual([
      { key: 'EMPLOYED', count: 18, suppressed: false, reason: null },
      { key: 'NONRESPONSE', count: 12, suppressed: false, reason: null },
      { key: 'GRANT_ABSENT', count: 10, suppressed: false, reason: null },
    ]);
    expect(report.nonresponse_is_unemployment).toBe(false);
    // Identifying cells are withheld, and salary is never synthesised.
    expect(
      report.industries.every((c) => c.suppressed && c.count === null),
    ).toBe(true);
    expect(report.salary).toEqual({
      state: 'NOT_MEASURED',
      reason: 'NO_APPROVED_SALARY_COLLECTION',
    });
    expect(JSON.stringify(report)).not.toMatch(/al-\d\d/);
    // Scoped and audited in the same transaction as the read record.
    expect(
      prisma.alumni_outcome_cohorts.findFirst.mock.calls[0][0].where,
    ).toMatchObject(LEAF);
    expect(prisma.alumni.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: CTX.tenantId,
      students: { is: { organization_id: CTX.organizationId } },
    });
    expect(prisma.tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'alumni.report.read',
      school_id: CTX.organizationId,
    });

    // A complete-population claim with nonrespondents is refused.
    await expect(
      service.employmentReport(CTX, {
        organization_id: CTX.organizationId,
        cohort_id: 'c-1',
        claim_complete_population: true,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_OUTCOME_DENOMINATOR_REJECTED,
    });
  });

  it('BP-BLUEPRINT-0728-AC-001 a precise person map is refused and a suppressed projection never creates chapter membership', async () => {
    for (const level of ['PRECISE', 'CITY'] as const) {
      const { prisma, service } = geographyWorld([
        { region_code: 'KE-30', count: 500 },
      ]);
      await expect(
        service.project(CTX, { organization_id: CTX.organizationId, level }),
      ).rejects.toMatchObject({
        code: ErrorCode.ALUMNI_GEOGRAPHY_PRECISION_REFUSED,
      });
      // Refused before any query reaches the published projection.
      expect(
        prisma.alumni_evidence_publications.findFirst,
      ).not.toHaveBeenCalled();
    }

    const { prisma, service } = geographyWorld([
      { region_code: 'KE', count: 5 },
      { region_code: 'UG', count: 3 },
    ]);
    const projection = await service.project(CTX, {
      organization_id: CTX.organizationId,
      level: 'COUNTRY',
    });
    expect(projection).toMatchObject({
      total: null,
      regions: [],
      person_markers: [],
    });
    // The suppression above is applied to a version that holds those cells.
    expect(projection.as_of).not.toBeNull();
    expect(
      prisma.alumni_evidence_publications.findFirst.mock.calls[0][0].where,
    ).toEqual({ ...LEAF, family: 'GEOGRAPHY', subject_key: 'COUNTRY:' });

    // A chapter created afterwards has no inferred members and no implementation claim.
    const chapters = prismaDouble(
      { alumni_chapters: { findFirst: jest.fn().mockResolvedValue(null) } },
      {
        alumni_chapters: {
          create: jest.fn().mockImplementation(({ data }) => ({
            id: 'ch-1',
            approval_ref: null,
            ...data,
          })),
        },
      },
    );
    const chapter = await new AlumniChaptersService(chapters as never).create(
      CTX,
      {
        organization_id: CTX.organizationId,
        intent_id: 'i-ch',
        name: 'Nairobi chapter',
        region_level: 'REGION',
        region_code: 'KE-30',
        international: false,
        purpose_grant_ref: 'PG-1',
        cohort_grant_ref: 'CG-1',
      },
    );
    expect(chapter).toMatchObject({
      state: 'PENDING_APPROVAL',
      implementation: 'NOT_ACTIVE',
      inferred_members: 0,
      wire_authority: false,
    });
    expect(JSON.stringify(chapter)).not.toMatch(/members"\s*:\s*\[/);
  });

  it('BP-BLUEPRINT-0729-AC-001 no mobile native pwa mpesa sms or whatsapp claim exists without journey and provider evidence', async () => {
    const prisma = {
      alumni_journey_evidence: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'je-1',
            journey: 'EVENT_REGISTRATION',
            surface: 'PORTAL',
            mode: 'SIGNED_CACHE',
            admitted_in_profile: null,
            provider_evidence_refs: [],
            merchant_evidence_ref: null,
            consent_evidence_ref: null,
            privacy_evidence_ref: null,
            recovery_evidence_ref: null,
            cache_max_age_seconds: null,
            cache_signature_ref: null,
          },
        ]),
      },
      alumni_evidence_publications: publications([
        version('JOURNEY', 'EVENT_REGISTRATION:PORTAL', 'je-1'),
      ]),
    };
    const page = await new AlumniJourneysService(
      clientOver(prisma),
      evidenceOver(prisma),
    ).list(CTX, { organization_id: CTX.organizationId });
    expect(page.claims_on_page.map((c) => c.claim)).toEqual([
      ...ALUMNI_RELEASE_CLAIMS,
    ]);
    expect(page.claims_on_page.every((c) => !c.supported)).toBe(true);
    expect(page.data[0].effective_mode).toBe('CONNECTED_ONLY');
    expect(
      prisma.alumni_journey_evidence.findMany.mock.calls[0][0],
    ).toMatchObject({ where: { ...LEAF, id: { in: ['je-1'] } }, take: 26 });

    // An appearance basis never supports any claim, even with an admitted portal journey.
    const admitted = {
      journey: 'EVENT_REGISTRATION',
      surface: 'PORTAL',
      mode: 'CONNECTED_ONLY' as const,
      admitted_in_profile: 'P-1',
      provider_evidence_refs: [],
      merchant_evidence_ref: null,
      consent_evidence_ref: 'C',
      privacy_evidence_ref: 'P',
      recovery_evidence_ref: 'R',
      cache_max_age_seconds: null,
      cache_signature_ref: null,
    };
    for (const claim of ALUMNI_RELEASE_CLAIMS) {
      expect(
        evaluateReleaseClaim(claim, [admitted], ['RESPONSIVE_PORTAL'])
          .supported,
      ).toBe(false);
    }
    expect(evaluateReleaseClaim('MPESA_DONATION', [admitted]).reasons).toEqual(
      expect.arrayContaining([
        'PROVIDER_EVIDENCE_MISSING:EVENT_REGISTRATION',
        'MERCHANT_EVIDENCE_MISSING:EVENT_REGISTRATION',
      ]),
    );
  });

  it('BP-BLUEPRINT-0730-AC-001 wire initiation is denied for every missing input variant while reconciliation of a prior effect stays available', async () => {
    const variants: Array<[string, unknown, Record<string, unknown>]> = [
      ['UNKNOWN_COUNTRY', null, { ...WIRE_BODY, country_code: 'XX' }],
      ['UNKNOWN_CURRENCY', PREREQ, { ...WIRE_BODY, currency: 'ZZZ' }],
      [
        'UNKNOWN_ACCOUNT',
        PREREQ,
        { ...WIRE_BODY, account_ref: 'SOMEONE-ELSE' },
      ],
      [
        'STALE_PREREQUISITE',
        { ...PREREQ, valid_until: new Date(NOW.getTime() - 1000) },
        WIRE_BODY,
      ],
      [
        'CHAPTER_OR_LOCATION_CONSENT_IS_NOT_WIRE_AUTHORITY',
        PREREQ,
        { ...WIRE_BODY, authority_basis: ['chapter:ch-1'] },
      ],
      ...WIRE_PREREQUISITE_ELEMENTS.map(
        (element) =>
          [
            `MISSING_${element.toUpperCase()}`,
            { ...PREREQ, [element]: null },
            WIRE_BODY,
          ] as [string, unknown, Record<string, unknown>],
      ),
      // Even with every input present, settlement is independently disabled.
      ['WIRE_SETTLEMENT_DISABLED', PREREQ, WIRE_BODY],
    ];
    for (const [reason, prerequisite, body] of variants) {
      const { prisma, service } = wireWorld(prerequisite);
      const reasons = await deniedReasons(service, body);
      expect(reasons).toContain(reason);
      // The published version was read: with it complete, only disablement is left.
      if (reason === 'WIRE_SETTLEMENT_DISABLED')
        expect(reasons).toEqual(['WIRE_SETTLEMENT_DISABLED']);
      // One DENIED attempt, recorded with its audit in the same transaction.
      expect(prisma.tx.alumni_wire_attempts.create).toHaveBeenCalledTimes(1);
      expect(
        prisma.tx.alumni_wire_attempts.create.mock.calls[0][0].data,
      ).toMatchObject({ ...LEAF, state: 'DENIED' });
      expect(prisma.tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
        'alumni.wire.denied',
      );
    }

    // A possible prior effect stays reconcilable; a replay never creates a new effect.
    const { prisma, service } = wireWorld(PREREQ, indeterminateAttempt());
    expect(await service.reconcile(CTX, 'i-0')).toMatchObject({
      state: 'INDETERMINATE',
      reconciliation_open: true,
      reconciliation_ref: 'REC-1',
    });
    expect(
      await service.initiate(CTX, {
        organization_id: CTX.organizationId,
        intent_id: 'i-0',
        ...WIRE_BODY,
      }),
    ).toMatchObject({ reconciliation_open: true });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(
      prisma.alumni_wire_attempts.findFirst.mock.calls[0][0].where,
    ).toMatchObject(LEAF);
  });

  it('BP-BLUEPRINT-0731-AC-001 another regulator schema and nonresponse as unemployment are rejected and correction receipts are retained', async () => {
    const mismatch = regulatorWorld();
    await expect(
      mismatch.service.submit(CTX, SUBMISSION),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_REGULATOR_SCHEMA_MISMATCH,
      details: {
        reasons: expect.arrayContaining([
          'SCHEMA_REGULATOR_MISMATCH',
          'SCHEMA_NOT_APPROVED',
        ]),
      },
    });
    expect(
      mismatch.prisma.alumni_outcome_cohorts.findFirst,
    ).not.toHaveBeenCalled();
    expect(mismatch.prisma.$transaction).not.toHaveBeenCalled();

    const unemployed = regulatorWorld();
    await expect(
      unemployed.service.submit(CTX, {
        ...SUBMISSION,
        schema_regulator: 'TVETA',
        category_mapping: { NONRESPONSE: 'UNEMPLOYED' },
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_OUTCOME_DENOMINATOR_REJECTED,
      details: { mapped_to: 'UNEMPLOYED' },
    });
    expect(unemployed.prisma.$transaction).not.toHaveBeenCalled();

    // A correction appends a retained receipt; the original submission is never edited.
    const correction = regulatorWorld();
    correction.prisma.alumni_regulator_submissions.findFirst.mockResolvedValue({
      id: 's-1',
    });
    const dto = {
      organization_id: CTX.organizationId,
      intent_id: 'i-cr',
      reason_code: 'DATA_ERROR',
      receipt_ref: 'RCPT-1',
      correction_digest: 'e'.repeat(64),
    };
    const receipt = await correction.service.correct(CTX, 's-1', dto as never);
    expect(receipt).toEqual({
      id: 'rc-1',
      submission_id: 's-1',
      receipt_ref: 'RCPT-1',
    });
    expect(
      correction.prisma.tx.alumni_regulator_correction_receipts.create.mock
        .calls[0][0].data,
    ).toMatchObject({
      ...LEAF,
      submission_id: 's-1',
    });
    expect(
      correction.prisma.tx.audit_logs.create.mock.calls[0][0].data.action,
    ).toBe('alumni.regulator.corrected');
    expect(
      (
        correction.prisma.alumni_regulator_submissions as Record<
          string,
          unknown
        >
      ).update,
    ).toBeUndefined();
  });

  it('BP-BLUEPRINT-0732-AC-001 populated screens and donation prototypes never count as completion', () => {
    for (const basis of [
      ['POPULATED_SCREENS'],
      ['DONATION_PROTOTYPE'],
      ['POPULATED_SCREENS', 'DONATION_PROTOTYPE'],
    ]) {
      // Even with every evidence reference present, an appearance basis is not evidence.
      const input = completionPolicyInput({
        consent_evidence_ref: 'C',
        privacy_evidence_ref: 'P',
        money_evidence_ref: 'M',
        release_evidence_ref: 'R',
        basis,
      });
      expect(input.status).toBe('UNSUPPORTED');
      expect(input.missing).toEqual(['APPEARANCE_IS_NOT_EVIDENCE']);
      expect(input.activation_allowed).toBe(false);
      expect(evaluateReleaseClaim('MPESA_DONATION', [], basis).supported).toBe(
        false,
      );
    }
    expect(completionPolicyInput({}).missing).toEqual([
      'CONSENT',
      'PRIVACY',
      'MONEY',
      'RELEASE',
    ]);
    expect(isRowActivatable('BP-BLUEPRINT-0732-001')).toBe(false);
  });

  it('BP-BLUEPRINT-0733-AC-001 every enabled journey passes the withdrawal inference identity capacity refund moderation and device loss matrix', async () => {
    // ---- FR-014: one executable scenario per matrix case, against real code.
    const scenarios: Record<RecoveryCase, () => Promise<void> | void> = {
      FIELD_WITHDRAWAL: async () => {
        // A withdrawn employment grant removes the person from the projection
        // but keeps them inside the approved denominator.
        // Ten of thirty grants withdrawn: those ten move to GRANT_ABSENT.
        const { service, prisma } = employmentWorld({
          employmentGranted: IDS.slice(0, 20),
          employed: IDS.slice(0, 10),
        });
        const report = await service.employmentReport(CTX, {
          organization_id: CTX.organizationId,
          cohort_id: 'c-1',
        });
        expect(report.denominator).toBe(40);
        expect(report.categories.map((c) => [c.key, c.count])).toEqual([
          ['EMPLOYED', 10],
          ['NONRESPONSE', 10],
          ['GRANT_ABSENT', 20],
        ]);
        // The withdrawn members' employment rows are never queried.
        expect(
          prisma.alumni_employment.groupBy.mock.calls[0][0].where.alumni_id.in,
        ).toEqual(IDS.slice(0, 20));
      },
      INTERSECTING_FILTERS: async () => {
        const { service, prisma } = geographyWorld(
          [
            { region_code: 'KE', count: 6 },
            { region_code: 'UG', count: 2 },
          ],
          'COUNTRY:industry:tech',
        );
        const p = await service.project(CTX, {
          organization_id: CTX.organizationId,
          level: 'COUNTRY',
          filter_key: 'industry:tech',
        });
        expect(p.as_of).not.toBeNull();
        expect(p.total).toBeNull();
        expect(p.regions).toEqual([]);
        expect(
          prisma.tx.alumni_report_reads.create.mock.calls[0][0].data,
        ).toMatchObject({
          ...LEAF,
          report_class: 'GEOGRAPHY',
          filter_digest: requestDigest({ filter_key: 'industry:tech' }),
        });
      },
      IDENTITY_REPLAY: async () => {
        const definition = { name: 'Employment', ...COMPLETE_DEFINITION };
        const faithful = metricsWorld(null, null, {
          id: 'm-1',
          version: 1,
          request_digest: requestDigest(definition),
        });
        expect(
          await faithful.service.activate(CTX, {
            organization_id: CTX.organizationId,
            intent_id: 'i-1',
            ...definition,
          } as never),
        ).toEqual({ id: 'm-1', state: 'ACTIVE', version: 1 });
        expect(faithful.prisma.$transaction).not.toHaveBeenCalled();
        const reused = metricsWorld(null, null, {
          id: 'm-1',
          version: 1,
          request_digest: 'other',
        });
        expect(
          await codeOf(() =>
            reused.service.activate(CTX, {
              organization_id: CTX.organizationId,
              intent_id: 'i-1',
              ...definition,
            } as never),
          ),
        ).toBe('IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST');
        expect(reused.prisma.$transaction).not.toHaveBeenCalled();
      },
      CROSS_SCHOOL_AND_DIRECT_OBJECT_LOOKUP: async () => {
        const { service, prisma } = metricsWorld(null);
        expect(await codeOf(() => service.read(OTHER_SCHOOL, 'm-1'))).toBe(
          ErrorCode.RESOURCE_NOT_FOUND,
        );
        expect(
          prisma.alumni_metric_definitions.findFirst.mock.calls[0][0].where,
        ).toEqual({
          tenant_id: CTX.tenantId,
          organization_id: 'o-2',
          id: 'm-1',
        });
        expect(prisma.alumni_metric_values.findFirst).not.toHaveBeenCalled();
        expect(await codeOf(() => denyWithoutPresence('wrong_scope'))).toBe(
          ErrorCode.RESOURCE_NOT_FOUND,
        );
      },
      STALE_RELATIONSHIP: async () => {
        const { service } = employmentWorld({ storedDigest: 'f'.repeat(64) });
        expect(
          await codeOf(() =>
            service.employmentReport(CTX, {
              organization_id: CTX.organizationId,
              cohort_id: 'c-1',
            }),
          ),
        ).toBe(ErrorCode.ALUMNI_COHORT_DIGEST_MISMATCH);
        const stale = metricsWorld();
        expect(
          await codeOf(() =>
            stale.service.withdraw(
              CTX,
              'm-1',
              {
                organization_id: CTX.organizationId,
                expected_version: 1,
                reason_code: 'CORRECTION',
                correction_ref: 'COR-1',
              } as never,
              directRun,
            ),
          ),
        ).toBe(ErrorCode.ALUMNI_OUTCOMES_VERSION_CONFLICT);
        expect(stale.prisma.tx.audit_logs.create).not.toHaveBeenCalled();
      },
      DUPLICATE_OR_SWAPPED_IDENTITY: async () => {
        const { service } = wireWorld(PREREQ);
        expect(
          await deniedReasons(service, {
            ...WIRE_BODY,
            account_ref: 'SWAPPED',
          }),
        ).toContain('UNKNOWN_ACCOUNT');
        const identity = restrictionPropagation('digest-1', 'IDENTITY');
        expect(identity.reverify_identity).toBe(true);
        expect(propagationComplete(identity)).toBe(true);
      },
      CONSENT_WITHDRAWAL: async () => {
        const disclosure = restrictionPropagation('digest-1', 'DISCLOSURE');
        expect(disclosure.surfaces).toEqual([
          'LOOKUP',
          'COUNT',
          'EXPORT',
          'CACHE',
          'QUEUED_COMMUNICATION',
        ]);
        expect(disclosure.reverify_identity).toBe(false);
        const { service, grants } = employmentWorld({ industryGranted: [] });
        const report = await service.employmentReport(CTX, {
          organization_id: CTX.organizationId,
          cohort_id: 'c-1',
        });
        expect(report.industries).toEqual([]);
        expect(grants.grantedAlumni).toHaveBeenCalledWith(
          CTX,
          'INDUSTRY',
          'RESEARCH',
          IDS,
        );
      },
      EVENT_CAPACITY_RACE: () => {
        const conflict = alumniEventCapacityConflict();
        expect(conflict.getStatus()).toBe(409);
        expect(conflict.details).toEqual({
          state: 'CONFLICT',
          attendance_recorded: false,
        });
        expect(
          nextSettlementStep({
            state: 'CONFLICT',
            retained_operation_id: 'reg-1',
          }),
        ).toBe('RETURN_EXISTING');
      },
      LOST_PROVIDER_RESPONSE: async () => {
        const { service, prisma } = wireWorld(PREREQ, indeterminateAttempt());
        const replay = await service.initiate(CTX, {
          organization_id: CTX.organizationId,
          intent_id: 'i-0',
          ...WIRE_BODY,
        });
        expect(replay).toMatchObject({
          state: 'INDETERMINATE',
          reconciliation_ref: 'REC-1',
        });
        expect(prisma.$transaction).not.toHaveBeenCalled();
        expect(
          nextSettlementStep({
            state: 'INDETERMINATE',
            operation_id: 'op-1',
            reconciliation_ref: 'REC-1',
          }),
        ).toBe('RECONCILE_ORIGINAL');
      },
      REFUND_AND_CORRECTION: async () => {
        const dto = {
          organization_id: CTX.organizationId,
          intent_id: 'i-cr',
          reason_code: 'DATA_ERROR',
          receipt_ref: 'RCPT-1',
          correction_digest: 'e'.repeat(64),
        };
        const { intent_id, organization_id, ...input } = dto;
        void intent_id;
        void organization_id;
        const prior = {
          id: 'rc-1',
          submission_id: 's-1',
          receipt_ref: 'RCPT-1',
          request_digest: requestDigest({ submissionId: 's-1', ...input }),
        };
        const { service, prisma } = regulatorWorld(prior);
        // A retried correction returns the retained receipt; no second receipt.
        expect(await service.correct(CTX, 's-1', dto as never)).toEqual({
          id: 'rc-1',
          submission_id: 's-1',
          receipt_ref: 'RCPT-1',
        });
        expect(prisma.$transaction).not.toHaveBeenCalled();
      },
      ABUSIVE_POSTING_AND_MODERATION_APPEAL: () => {
        const hold = holdForModeration('posting-digest');
        expect(hold).toMatchObject({
          visible: false,
          history_retained: true,
          appeal_open: true,
        });
        expect(hold.surfaces).toEqual([...RESTRICTION_SURFACES]);
        expect(resolveModerationAppeal(hold, 'REVERSED', false)).toEqual({
          visible: false,
          history_retained: true,
          revalidation_required: false,
          appeal_open: true,
        });
        expect(resolveModerationAppeal(hold, 'REVERSED', true)).toMatchObject({
          visible: false,
          revalidation_required: true,
          history_retained: true,
        });
      },
      DEVICE_LOSS: () => {
        for (const effect of ALUMNI_EFFECTS) {
          expect(
            effectAuthorized({
              effect,
              operation: 'any',
              serverAuthorityCurrent: false,
              holdsCachedProjection: true,
            }),
          ).toBe(false);
        }
      },
      BACKUP_RESTORE: () => {
        const restored = restoreGrants(
          [
            { grant_id: 'g-1', revoked_at: null },
            { grant_id: 'g-2', revoked_at: null },
            { grant_id: 'g-3', revoked_at: NOW },
          ],
          new Set(['g-2']),
        );
        expect(restored.map((g) => g.grant_id)).toEqual(['g-1']);
        expect(unsyncedBytesRecoverable()).toBe(false);
      },
    };
    expect(Object.keys(scenarios).sort()).toEqual([...RECOVERY_CASES].sort());
    for (const c of RECOVERY_CASES) await scenarios[c]();

    // No journey is enabled; every recorded journey has gaps and cannot be.
    expect(ENABLED_ALUMNI_JOURNEYS).toEqual([]);
    for (const journey of ENABLED_ALUMNI_JOURNEYS)
      expect(matrixGaps(journey)).toEqual([]);
    for (const journey of Object.keys(ALUMNI_RECOVERY_MATRIX))
      expect(journeyEnablable(journey)).toBe(false);

    // ---- FR-015: presence-free denial is identical for wrong scope, revoked and absent.
    const responseOf = (reason: string) => {
      try {
        denyWithoutPresence(reason);
      } catch (error) {
        return JSON.stringify((error as DomainException).getResponse());
      }
      return '';
    };
    expect(responseOf('wrong_scope')).toBe(responseOf('revoked'));
    expect(responseOf('revoked')).toBe(responseOf('not_found'));
    for (const kind of ['IDENTITY', 'DISCLOSURE', 'INFERENCE'] as const) {
      expect(propagationComplete(restrictionPropagation('d', kind))).toBe(true);
    }
    // Mutation anchor: a partial propagation is detected.
    expect(
      propagationComplete({
        subject_digest: 'd',
        surfaces: ['LOOKUP', 'COUNT'],
        reverify_identity: false,
      }),
    ).toBe(false);
    expect(nextSettlementStep(null)).toBe('CREATE');

    // ---- FR-016: every row's AC-001..012 PENDING blocks activation; 013 APPLIES.
    const rows = Object.keys(ALUMNI_OUTCOMES_REGISTER) as Array<
      keyof typeof ALUMNI_OUTCOMES_REGISTER
    >;
    expect(rows).toHaveLength(8);
    for (const row of rows) {
      const cells = ALUMNI_OUTCOMES_REGISTER[row];
      expect(
        GLOBAL_AC_COLUMNS.slice(0, 12).every((c) => cells[c] === 'PENDING'),
      ).toBe(true);
      expect(cells.BP_GLOBAL_AC_013).toBe('APPLIES');
      expect(rowActivationBlockers(row)).toEqual(
        GLOBAL_AC_COLUMNS.slice(0, 12),
      );
      expect(isRowActivatable(row)).toBe(false);
    }
  });
});
