import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  EvidenceFamily,
  MetricReceipt,
  GeographyReceipt,
  JourneyReceipt,
  VerifiedEvidence,
  SourceMember,
} from './evidence-contract';
import { GovernedAlumniEvidenceService } from './governed-alumni-evidence.service';

export const now = new Date('2026-12-22T12:00:00Z');
export const earlier = new Date('2026-12-22T11:00:00Z');
export const from = new Date('2026-12-01T00:00:00Z');
export const until = new Date('2027-01-01T00:00:00Z');
export const ctx = {
  tenantId: '00000000-0000-4000-8000-000000000001',
  organizationId: '00000000-0000-4000-8000-000000000002',
  actorId: '00000000-0000-4000-8000-000000000003',
};
/** A second, school-named person: the reviewer. Never the creator. */
export const reviewer = {
  ...ctx,
  actorId: '00000000-0000-4000-8000-000000000009',
};
export const receiptId = '00000000-0000-4000-8000-000000000004';
export const correctionId = '00000000-0000-4000-8000-000000000006';
export const metricId = '00000000-0000-4000-8000-000000000005';
export function member(index: number): SourceMember {
  return {
    subjectId: `subject-${index}`,
    sourceRef: 'source-1',
    grants: ['EMPLOYMENT', 'LOCATION_COUNTRY', 'LOCATION_REGION'].map(
      (field) => ({
        field:
          field === 'EMPLOYMENT'
            ? 'EMPLOYMENT'
            : field === 'LOCATION_COUNTRY'
              ? 'LOCATION_COUNTRY'
              : 'LOCATION_REGION',
        purpose: 'approved-purpose',
        audience: 'approved-audience',
        effectiveFrom: from,
        effectiveUntil: until,
        withdrawn: false,
        evidenceRef: 'grant-1',
      }),
    ),
    // 36 members give 12 matched, 12 not matched and 12 nonrespondents, so
    // every cell of the partition is large enough to disclose.
    matches: index % 3 === 0 ? null : index % 3 === 1,
    country: 'KE',
    region: 'KE-30',
  };
}
export function metric(): MetricReceipt {
  return {
    id: receiptId,
    tenantId: ctx.tenantId,
    organizationId: ctx.organizationId,
    family: 'METRIC_VALUES',
    policy: {
      versionRef: 'policy-v1',
      sourceInventoryRef: 'inventory-1',
      purpose: 'approved-purpose',
      audience: 'approved-audience',
      legalBasisRef: 'basis-1',
      retentionRef: 'retention-1',
      correctionRef: 'correction-1',
      methodologyRef: 'method-v1',
      publishedBy: 'approver-1',
      authoredBy: 'author-1',
      effectiveFrom: from,
      effectiveUntil: until,
      minCohort: 10,
    },
    snapshotAt: earlier,
    expiresAt: until,
    sourceEvidenceRef: 'source-evidence-1',
    reason: 'scheduled-snapshot',
    supersedesRef: null,
    metricId,
    definitionVersion: 1,
    field: 'EMPLOYMENT',
    reducer: 'COUNT_MATCHES',
    denominatorRule: 'GRANTED_POPULATION',
    nonresponseEvidenceRef: 'nonresponse-1',
    cohortDigest: 'a'.repeat(64),
    members: Array.from({ length: 36 }, (_, i) => member(i)),
  };
}
export function geography(): GeographyReceipt {
  return { ...metric(), family: 'GEOGRAPHY', level: 'COUNTRY', filterKey: '' };
}
export function journey(): JourneyReceipt {
  return {
    ...metric(),
    family: 'JOURNEY',
    cacheVerifiedUntil: null,
    evidence: {
      journey: 'approved-journey',
      surface: 'PORTAL',
      mode: 'CONNECTED_ONLY',
      admitted_in_profile: 'profile-v1',
      provider_evidence_refs: [],
      merchant_evidence_ref: null,
      consent_evidence_ref: 'consent-1',
      privacy_evidence_ref: 'privacy-1',
      recovery_evidence_ref: 'recovery-1',
      cache_max_age_seconds: null,
      cache_signature_ref: null,
    },
  };
}

export const families: EvidenceFamily[] = [
  'METRIC_VALUES',
  'GEOGRAPHY',
  'JOURNEY',
];
export const factories: Record<EvidenceFamily, () => VerifiedEvidence> = {
  METRIC_VALUES: metric,
  GEOGRAPHY: geography,
  JOURNEY: journey,
};
export const subjects: Record<EvidenceFamily, string> = {
  METRIC_VALUES: metricId,
  GEOGRAPHY: 'COUNTRY:',
  JOURNEY: 'approved-journey:PORTAL',
};

export type Row = Record<string, unknown>;
interface Query {
  where: Row;
  orderBy?: Row | Row[];
  take?: number;
  distinct?: string[];
}

/** Sortable form of a stored value: dates and numbers by value, else text. */
function rank(value: unknown): number | string {
  return value instanceof Date || typeof value === 'number'
    ? Number(value)
    : String(value);
}

/** An operator this stand-in does not know fails loudly, never matches none. */
function holds(actual: unknown, expected: unknown): boolean {
  if (expected instanceof Date) return rank(actual) === rank(expected);
  if (typeof expected !== 'object' || expected === null) {
    return actual === expected;
  }
  return Object.entries(expected).every(([operator, value]) => {
    if (operator === 'in' && Array.isArray(value)) {
      return value.includes(actual);
    }
    if (operator === 'gt') return rank(actual) > rank(value);
    if (operator === 'gte') return rank(actual) >= rank(value);
    throw new Error(`unsupported operator ${operator}`);
  });
}

/** In-memory table that honours predicates and order, so a dropped one shows. */
function table(rows: Row[]) {
  const select = ({ where, orderBy, take, distinct }: Query): Row[] => {
    let found = rows.filter((row) =>
      Object.entries(where).every(([key, value]) => holds(row[key], value)),
    );
    const orders = [orderBy ?? []].flat().flatMap((o) => Object.entries(o));
    found.sort((a, b) => {
      for (const [key, direction] of orders) {
        const [x, y] = [rank(a[key]), rank(b[key])];
        if (x !== y) return (x < y ? -1 : 1) * (direction === 'asc' ? 1 : -1);
      }
      return 0;
    });
    if (distinct) {
      const seen = new Set<string>();
      found = found.filter((row) => {
        const key = JSON.stringify(distinct.map((column) => row[column]));
        return !seen.has(key) && seen.add(key).size > 0;
      });
    }
    return found.slice(0, take);
  };
  const add = (data: Row): Row => {
    const row = { id: `generated-${rows.length + 1}`, ...data };
    rows.push(row);
    return row;
  };
  return {
    rows,
    findFirst: jest.fn(async (query: Query) => select(query)[0] ?? null),
    findMany: jest.fn(async (query: Query) => select(query)),
    create: jest.fn(async ({ data }: { data: Row }) => add(data)),
    createMany: jest.fn(async ({ data }: { data: Row[] }) => ({
      count: data.map(add).length,
    })),
  };
}

/** A school of another tenant, for the server's own school proof. */
export const foreignTenantSchool = {
  id: '00000000-0000-4000-8000-000000000903',
  tenant_id: '00000000-0000-4000-8000-000000000901',
};

/** A school of the caller's tenant that is no longer operational. */
export const closedSchool = {
  id: '00000000-0000-4000-8000-000000000904',
  tenant_id: ctx.tenantId,
  is_active: false,
};

/** The three schools a school proof can meet: matched on id, tenant, activity. */
function schoolDirectory() {
  const rows = [
    { id: ctx.organizationId, tenant_id: ctx.tenantId, is_active: true },
    { ...foreignTenantSchool, is_active: true },
    closedSchool,
  ];
  return {
    findFirst: jest.fn(
      async ({
        where,
      }: {
        where: { id?: string; tenant_id?: string; is_active?: boolean };
      }) =>
        rows.find(
          (row) =>
            row.id === where.id &&
            row.tenant_id === where.tenant_id &&
            (where.is_active === undefined ||
              row.is_active === where.is_active),
        ) ?? null,
    ),
  };
}

export async function build(receipt: VerifiedEvidence | null = metric()) {
  const definition = {
    ...metric().policy,
    id: metricId,
    tenant_id: ctx.tenantId,
    organization_id: ctx.organizationId,
    state: 'ACTIVE',
    kill_switch_engaged: false,
    version: 1,
    event_inventory_ref: 'inventory-1',
    purpose: 'approved-purpose',
    min_cohort: 10,
    legal_basis_ref: 'basis-1',
    population: 'approved-population',
    denominator_rule: 'approved-rule',
    nonresponse_rule: 'separate',
    window: 'approved-window',
    retention: 'retention-1',
    access_rule: 'approved-audience',
    correction_route: 'correction-1',
    kill_switch_owner_ref: 'owner-1',
  };
  const tx = {
    alumni_metric_definitions: table([definition]),
    alumni_metric_values: table([]),
    alumni_geography_projection: table([]),
    alumni_report_reads: table([]),
    alumni_journey_evidence: table([]),
    alumni_evidence_submissions: table([]),
    alumni_evidence_publications: table([]),
    // FR-021: no journey evidence has ended.
    alumni_journey_record_endings: table([]),
    audit_logs: table([]),
    alumni_wire_prerequisites: table([]),
    alumni_wire_attempts: table([]),
    organizations: schoolDirectory(),
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn(async (fn: (db: typeof tx) => Promise<unknown>) =>
      fn(tx),
    ),
  };
  const reader = { loadVerified: jest.fn().mockResolvedValue(receipt) };
  const approvers = { isNamedApprover: jest.fn().mockResolvedValue(true) };
  const admission = { isAdmitted: jest.fn().mockResolvedValue(true) };
  const module = await Test.createTestingModule({
    providers: [
      { provide: PrismaService, useValue: prisma },
      {
        provide: GovernedAlumniEvidenceService,
        inject: [PrismaService],
        useFactory: (db: PrismaService) =>
          new GovernedAlumniEvidenceService(
            db,
            reader,
            approvers,
            admission,
            () => now,
          ),
      },
    ],
  }).compile();
  return {
    service: module.get(GovernedAlumniEvidenceService),
    tx,
    prisma,
    reader,
    approvers,
    admission,
    definition,
  };
}

export type Harness = Awaited<ReturnType<typeof build>>;

/**
 * The service with the default clock and, unless given, the default refusing
 * bindings: what a release gets before any real binding exists.
 */
export async function buildUnbound(
  prisma: Harness['prisma'],
  bindings?: Pick<Harness, 'reader' | 'approvers' | 'admission'>,
) {
  const module = await Test.createTestingModule({
    providers: [
      { provide: PrismaService, useValue: prisma },
      {
        provide: GovernedAlumniEvidenceService,
        inject: [PrismaService],
        useFactory: (db: PrismaService) =>
          new GovernedAlumniEvidenceService(
            db,
            bindings?.reader,
            bindings?.approvers,
            bindings?.admission,
          ),
      },
    ],
  }).compile();
  return module.get(GovernedAlumniEvidenceService);
}

/** Creator submits, a different named person publishes. */
export async function release(h: Harness, receipt: VerifiedEvidence) {
  h.reader.loadVerified.mockResolvedValue(receipt);
  await h.service.submit(ctx, receipt.family, receipt.id);
  return h.service.publish(reviewer, receipt.family, receipt.id);
}

// Fixture file is itself collected: this prevents silent uncollected support.
it('constructs independent source members, not editable totals', () => {
  expect(metric().members[0].matches).toBeNull();
  expect(metric().members[1].subjectId).not.toBe(metric().members[0].subjectId);
});
