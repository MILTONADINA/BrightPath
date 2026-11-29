import { Logger } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import {
  TVET_PLACEMENT_CAPABILITIES,
  TvetPlacementCapability,
} from '../common/capabilities/tvet-placement.capabilities';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { AttachmentOwnershipContext } from './tvet-attachments.helpers';
import { TvetAttachmentsService } from './tvet-attachments.service';
import { TvetLogbookAttestService } from './tvet-logbook-attest.service';
import { TvetLogbookEvidenceService } from './tvet-logbook-evidence.service';
import {
  PlacementOfflineBoundsSource,
  UndecidedPlacementOfflineBoundsSource,
} from './tvet-logbook-sync-bounds';
import { TvetLogbookSyncService } from './tvet-logbook-sync.service';
import { TvetPlacementAssessmentService } from './tvet-placement-assessment.service';
import {
  PlacementGrantQuery,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';
import { TvetPlacementCaseService } from './tvet-placement-case.service';
import {
  PLACEMENT_EVIDENCE_CLASSES,
  PlacementEvidenceClass,
} from './tvet-placement-evidence.helper';
import { TvetPlacementOutcomeService } from './tvet-placement-outcome.service';
import { TvetPlacementSupervisionService } from './tvet-placement-supervision.service';

/**
 * feature-92 FR-016 / US-92.8 (BP-BLUEPRINT-0624-001, BP-BLUEPRINT-0624-AC-001)
 * and the US-92.1..US-92.5 row specs: one in-memory placement world that the
 * REAL tvet services run against. Only Prisma and the audit sink are faked.
 *
 * The fake honours what the services rely on for correctness: tenant and
 * leaf-school predicates (a foreign tenant or school reads nothing),
 * compare-and-set updates (status / version), intent and natural-key lookups,
 * and transaction rollback (a throw inside $transaction undoes its writes).
 * Every call is a jest.fn so a spec can assert the exact predicates sent.
 *
 * Deliberately self-contained: nothing here imports, or borrows fixtures
 * from, the research-supervision family (feature 77). FR-016 forbids either
 * family satisfying its acceptance set with the other's evidence.
 */

export const TENANT = 'tenant-a';
export const OTHER_TENANT = 'tenant-b';
export const ORG = 'org-1';
export const OTHER_ORG = 'org-2';
export const PLACEMENT = '11111111-1111-4111-8111-111111111111';
export const STUDENT = 'stu-1';
export const LEARNER = 'learner-profile-1';
export const ENROLLMENT = 'enr-1';
export const PROGRAM = 'prog-1';
export const SITE = 'site-1';
export const PROPOSER = 'coordinator-proposer';
export const APPROVER = 'approver-1';
export const COORDINATOR = 'coordinator-1';
export const CASE_OWNER = 'case-owner-1';
export const SUPERVISOR = 'supervisor-old';
export const NEW_SUPERVISOR = 'supervisor-new';
export const SITE_ASSESSOR = 'assessor-site';
export const INSTITUTION_ASSESSOR = 'assessor-institution';
export const OUTCOME_AUTHORITY = 'outcome-authority-1';
export const EVIDENCE_OWNER = 'evidence-owner-1';
export const ENTRY = '22222222-2222-4222-8222-222222222222';
export const ASSIGN_OLD = 'assign-old';
export const SCHEMA_V2 = 'schema-v2';
export const PHOTO_PATH = `${TENANT}/placements/${PLACEMENT}/photo-1.jpg`;
export const FUTURE = new Date('2099-01-01T00:00:00.000Z');
export const PAST = new Date('2021-01-01T00:00:00.000Z');

export const SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [ORG],
};
export const FOREIGN_SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [OTHER_ORG],
};

type Row = Record<string, unknown>;

/** The placement row with the relations the services read through it. */
interface PlacementRow extends Row {
  id: string;
  tenant_id: string;
  status: string;
  placement_version: number;
  students: { organization_id: string };
  student_program_enrollments: Row;
}

interface DisputeRow extends Row {
  resolutions: Row[];
}

interface SchemaRow extends Row {
  components: Row[];
}

/** The Prisma where-filters the fake understands, nested relations included. */
interface Where extends Row {
  status?: string | { in: string[] };
  students?: { organization_id?: unknown };
  industry_attachments?: { students?: { organization_id?: unknown } };
  resolutions?: { none?: unknown; some?: { outcome?: unknown } };
  attachment_logbooks?: {
    attachment_id?: unknown;
    superseding_entries?: { none?: unknown };
  };
}

/** The subset of Prisma delegate arguments the fake models. */
interface Args {
  where?: Where;
  orderBy?: Row;
  take?: number;
  distinct?: string[];
  data?: Row | Row[];
}

/** Sort columns in the placement tables are numbers, strings or dates. */
const sortKey = (value: unknown) => value as number | string | Date;

export interface WorldState {
  placement: PlacementRow;
  student: Row;
  enrollment: Row;
  requirement: Row | null;
  evidence: Row[];
  obligations: Row[];
  approvals: Row[];
  starts: Row[];
  conflicts: Row[];
  entries: Row[];
  attestations: Row[];
  disputes: DisputeRow[];
  assignments: Row[];
  schemas: SchemaRow[];
  components: Row[];
  outcomes: Row[];
  cases: Row[];
  routes: Row[];
  syncRecords: Row[];
  uploadIntents: Row[];
  logEvidence: Row[];
  staff: string[];
}

export interface WorldOptions {
  status?: string;
  placementVersion?: number;
  /** Seed a placement_starts row (the placement really started). */
  started?: boolean;
  /** Seed a recorded approval decision (needed by a start). */
  approved?: boolean;
  /** False: the programme version requires no placement. */
  placementRequired?: boolean;
}

/** One current evidence record of a site or a plan. */
export function evidenceRecord(
  subject: 'site' | 'plan',
  evidenceClass: PlacementEvidenceClass,
  patch: Row = {},
): Row {
  return {
    tenant_id: TENANT,
    subject_kind: subject,
    subject_id: subject === 'site' ? SITE : PLACEMENT,
    evidence_class: evidenceClass,
    version: 1,
    owner_user_id: EVIDENCE_OWNER,
    owner_role: null,
    valid_from: new Date('2020-01-01T00:00:00.000Z'),
    valid_until: FUTURE,
    ...patch,
  };
}

export function allCurrentEvidence(): Row[] {
  return [
    ...PLACEMENT_EVIDENCE_CLASSES.map((c) => evidenceRecord('site', c)),
    ...PLACEMENT_EVIDENCE_CLASSES.map((c) => evidenceRecord('plan', c)),
  ];
}

/**
 * The accreditor schema: three components and an independently required
 * second (institution) assessor on workplace_safety. Scales, pass rules and
 * roles are data; there is no 0-100 total anywhere in it.
 */
export function accreditorSchema(id = SCHEMA_V2, version = 2): SchemaRow {
  const categorical = {
    scale_kind: 'categorical',
    scale_values: ['competent', 'not_yet_competent'],
    scale_min: null,
    scale_max: null,
    passing_values: ['competent'],
    passing_min: null,
  };
  return {
    id,
    tenant_id: TENANT,
    program_id: PROGRAM,
    schema_version: version,
    accreditor_ref: `accreditor-rule-v${version}`,
    components: [
      {
        component_key: 'practical_skill',
        scale_kind: 'numeric',
        scale_values: null,
        scale_min: '0',
        scale_max: '5',
        passing_values: null,
        passing_min: '3',
        required_roles: ['site_supervisor'],
      },
      {
        component_key: 'professional_conduct',
        ...categorical,
        required_roles: ['site_supervisor'],
      },
      {
        component_key: 'workplace_safety',
        ...categorical,
        required_roles: ['site_supervisor', 'institution_assessor'],
      },
    ],
  };
}

function seedState(o: WorldOptions): WorldState {
  const status = o.status ?? 'ongoing';
  const started = o.started ?? ['ongoing', 'suspended'].includes(status);
  return {
    placement: {
      id: PLACEMENT,
      tenant_id: TENANT,
      status,
      placement_version: o.placementVersion ?? 3,
      proposed_by: PROPOSER,
      student_id: STUDENT,
      enrollment_id: ENROLLMENT,
      site_partner_id: SITE,
      requirement_version: 1,
      under_review: false,
      approved_by: null,
      approval_date: null,
      company_name: 'Coastal Diesel Works',
      start_date: new Date('2026-10-01T00:00:00.000Z'),
      end_date: new Date('2026-12-31T00:00:00.000Z'),
      students: { organization_id: ORG },
      student_program_enrollments: { program_id: PROGRAM },
    },
    student: { id: STUDENT, tenant_id: TENANT, profile_id: LEARNER },
    enrollment: { id: ENROLLMENT, tenant_id: TENANT, program_id: PROGRAM },
    requirement:
      o.placementRequired === false
        ? null
        : {
            tenant_id: TENANT,
            program_id: PROGRAM,
            requirement_version: 1,
            placement_required: true,
          },
    evidence: allCurrentEvidence(),
    obligations: [
      {
        id: 'ob-1',
        tenant_id: TENANT,
        placement_id: PLACEMENT,
        version: 1,
        duration_days: 42,
        attendance_min_percent: 85,
        log_frequency_days: 7,
        min_evidence_items: 2,
        evidence_obligations: ['supervisor sign-off each fortnight'],
      },
    ],
    approvals:
      o.approved || started || status === 'approved'
        ? [
            {
              id: 'approval-seed',
              tenant_id: TENANT,
              placement_id: PLACEMENT,
              intent_id: 'intent-approval-seed',
              base_version: 1,
              actor_id: APPROVER,
              reason: 'Seeded approval',
              evidence_versions: {},
              created_at: new Date('2026-09-20T00:00:00.000Z'),
            },
          ]
        : [],
    starts: started
      ? [
          {
            id: 'start-seed',
            tenant_id: TENANT,
            placement_id: PLACEMENT,
            intent_id: 'intent-start-seed',
            min_evidence_items: 0,
          },
        ]
      : [],
    conflicts: [],
    entries: [
      {
        id: ENTRY,
        tenant_id: TENANT,
        attachment_id: PLACEMENT,
        entry_version: 1,
        supersedes_id: null,
        entry_date: new Date('2026-11-02T00:00:00.000Z'),
        week_number: 1,
        hours_worked: 6,
        activities_description: 'Serviced a diesel injector',
        skills_learned: 'Injector calibration',
        supervisor_comments: null,
        supervisor_signature_url: null,
      },
    ],
    attestations: [],
    disputes: [],
    assignments: [
      {
        id: ASSIGN_OLD,
        tenant_id: TENANT,
        organization_id: ORG,
        placement_id: PLACEMENT,
        kind: 'staff',
        staff_user_id: SUPERVISOR,
        external_contact_name: null,
        valid_from: new Date('2026-10-01T00:00:00.000Z'),
        valid_to: null,
        replaces_id: null,
        intent_id: 'intent-assign-seed',
        reason: 'Seeded supervisor of record',
      },
    ],
    schemas: [accreditorSchema()],
    components: [],
    outcomes: [],
    cases: [],
    routes: [],
    syncRecords: [],
    uploadIntents: [
      {
        id: 'upload-1',
        tenant_id: TENANT,
        path: PHOTO_PATH,
        requested_by: LEARNER,
        expires_at: FUTURE,
      },
    ],
    logEvidence: [],
    staff: [COORDINATOR, CASE_OWNER, NEW_SUPERVISOR, SUPERVISOR],
  };
}

/** Primitive / in / not matching; nested relation filters are left to the model. */
function matches(row: Row, where: Row | undefined): boolean {
  for (const [key, value] of Object.entries(where ?? {})) {
    if (value === undefined || Array.isArray(value)) continue;
    if (value === null) {
      if (row[key] !== null && row[key] !== undefined) return false;
      continue;
    }
    if (typeof value !== 'object' || value instanceof Date) {
      if (row[key] !== value) return false;
      continue;
    }
    if ('in' in value) {
      if (!(value.in as unknown[]).includes(row[key])) return false;
      continue;
    }
    if ('not' in value) {
      const excluded =
        value.not === null ? row[key] == null : row[key] === value.not;
      if (excluded) return false;
    }
  }
  return true;
}

function sortRows<T extends Row>(rows: T[], orderBy: Row | undefined): T[] {
  if (!orderBy || Array.isArray(orderBy)) return rows;
  const [key, dir] = Object.entries(orderBy)[0] ?? [];
  if (!key) return rows;
  const sign = dir === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) =>
    sortKey(a[key]) > sortKey(b[key])
      ? sign
      : sortKey(a[key]) < sortKey(b[key])
        ? -sign
        : 0,
  );
}

function orgAllowed(filter: unknown, organizationId: string): boolean {
  if (filter === undefined) return true;
  if (typeof filter === 'string') return filter === organizationId;
  const f = filter as { in?: string[] };
  return f.in === undefined || f.in.includes(organizationId);
}

function applyData(row: Row, data: Row): void {
  for (const [key, value] of Object.entries(data)) {
    if (value !== null && typeof value === 'object' && 'increment' in value) {
      row[key] = (row[key] as number) + (value.increment as number);
    } else {
      row[key] = value;
    }
  }
}

let idSeq = 0;
const DEFAULTS: Record<string, () => Row> = {
  attachment_logbooks: () => ({ entry_version: 1, supersedes_id: null }),
  placement_cases: () => ({ case_version: 1 }),
  placement_log_disputes: () => ({ resolutions: [] }),
  placement_log_sync_records: () => ({ server_received_at: new Date() }),
};

export function world(options: WorldOptions = {}) {
  const state = seedState(options);
  const audit = {
    logAwait: jest.fn((..._args: unknown[]) => Promise.resolve(undefined)),
  };

  const insert = (model: string, list: () => Row[], data: Row): Row => {
    idSeq += 1;
    const row = {
      id: `${model}-${idSeq}`,
      created_at: new Date(),
      updated_at: new Date(),
      ...(DEFAULTS[model]?.() ?? {}),
      ...data,
    };
    list().push(row);
    return { ...row };
  };
  const findFirst = (list: () => Row[]) =>
    jest.fn(({ where, orderBy }: Args = {}) => {
      const hit = sortRows(
        list().filter((r) => matches(r, where)),
        orderBy,
      )[0];
      return Promise.resolve(hit ? { ...hit } : null);
    });
  // Prisma semantics: sort, then keep the first row per `distinct` key, then
  // apply `take` (a bounded DISTINCT ON read).
  const distinctRows = (rows: Row[], distinct?: string[]): Row[] => {
    if (!distinct?.length) return rows;
    const seen = new Set<string>();
    return rows.filter((r) => {
      const key = JSON.stringify(distinct.map((field) => r[field]));
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };
  const findMany = (list: () => Row[]) =>
    jest.fn(({ where, orderBy, take, distinct }: Args = {}) =>
      Promise.resolve(
        distinctRows(
          sortRows(
            list().filter((r) => matches(r, where)),
            orderBy,
          ),
          distinct,
        )
          .slice(0, take ?? undefined)
          .map((r) => ({ ...r })),
      ),
    );
  const count = (list: () => Row[]) =>
    jest.fn(({ where }: Args = {}) =>
      Promise.resolve(list().filter((r) => matches(r, where)).length),
    );
  const create = (model: string, list: () => Row[]) =>
    jest.fn(({ data }: { data: Row }) =>
      Promise.resolve(insert(model, list, data)),
    );
  const updateMany = (list: () => Row[]) =>
    jest.fn(({ where, data }: { where?: Where; data: Row }) => {
      const hits = list().filter((r) => matches(r, where));
      hits.forEach((r) => applyData(r, data));
      return Promise.resolve({ count: hits.length });
    });

  const placementView = () => ({
    ...state.placement,
    students: { ...state.placement.students },
    student_program_enrollments: {
      ...state.placement.student_program_enrollments,
    },
    attachment_logbooks: state.entries.map((e) => ({ ...e })),
  });
  const placementMatches = (where: Where = {}) =>
    where.id === state.placement.id &&
    where.tenant_id === state.placement.tenant_id &&
    orgAllowed(
      where.students?.organization_id,
      state.placement.students.organization_id,
    );
  const entryView = (e: Row) => ({
    ...e,
    superseding_entries: state.entries
      .filter((s) => s.supersedes_id === e.id)
      .map((s) => ({ id: s.id })),
    industry_attachments: {
      status: state.placement.status,
      students: { organization_id: state.placement.students.organization_id },
    },
  });
  const disputeMatches = (d: DisputeRow, where: Where = {}) => {
    if (!matches(d, where)) return false;
    if (where.resolutions?.none && d.resolutions.length > 0) return false;
    if (where.resolutions?.some) {
      const outcome = where.resolutions.some.outcome;
      if (
        !d.resolutions.some(
          (r) => outcome === undefined || r.outcome === outcome,
        )
      )
        return false;
    }
    const rel = where.attachment_logbooks;
    if (rel) {
      const entry = state.entries.find((e) => e.id === d.logbook_id);
      if (
        !entry ||
        (rel.attachment_id !== undefined &&
          entry.attachment_id !== rel.attachment_id)
      )
        return false;
      if (
        rel.superseding_entries?.none &&
        state.entries.some((s) => s.supersedes_id === entry.id)
      )
        return false;
    }
    return true;
  };

  // The transaction client is the same fake; held here to avoid a self-reference.
  const self: { client?: unknown } = {};
  let txChain: Promise<unknown> = Promise.resolve();
  const prisma = {
    tenants: { findUnique: jest.fn(() => Promise.resolve(null)) },
    industry_attachments: {
      findFirst: jest.fn(({ where }: Args = {}) =>
        Promise.resolve(placementMatches(where) ? placementView() : null),
      ),
      updateMany: jest.fn(({ where, data }: { where: Where; data: Row }) => {
        const p = state.placement;
        const statusOk =
          where.status === undefined ||
          (typeof where.status === 'string'
            ? where.status === p.status
            : where.status.in.includes(p.status));
        const versionOk =
          where.placement_version === undefined ||
          where.placement_version === p.placement_version;
        if (!placementMatches(where) || !statusOk || !versionOk)
          return Promise.resolve({ count: 0 });
        applyData(p, data);
        return Promise.resolve({ count: 1 });
      }),
    },
    students: { findFirst: findFirst(() => [state.student]) },
    student_program_enrollments: {
      findFirst: findFirst(() => [state.enrollment]),
    },
    placement_requirements: {
      findFirst: findFirst(() =>
        state.requirement ? [state.requirement] : [],
      ),
    },
    placement_evidence_records: { findMany: findMany(() => state.evidence) },
    placement_plan_obligations: {
      findFirst: findFirst(() => state.obligations),
    },
    placement_approvals: {
      findFirst: findFirst(() => state.approvals),
      create: create('placement_approvals', () => state.approvals),
    },
    placement_starts: {
      findFirst: findFirst(() => state.starts),
      create: create('placement_starts', () => state.starts),
    },
    placement_conflict_declarations: {
      findMany: findMany(() => state.conflicts),
    },
    user_roles: {
      findFirst: jest.fn(({ where = {} }: Args = {}) =>
        Promise.resolve(
          where.tenant_id === TENANT &&
            typeof where.user_id === 'string' &&
            state.staff.includes(where.user_id)
            ? { id: `role-${where.user_id}` }
            : null,
        ),
      ),
    },
    attachment_logbooks: {
      findFirst: jest.fn(({ where = {} }: Args = {}) => {
        const orgFilter = where.industry_attachments?.students?.organization_id;
        if (!orgAllowed(orgFilter, state.placement.students.organization_id))
          return Promise.resolve(null);
        const hit = state.entries.find((e) => matches(e, where));
        return Promise.resolve(hit ? entryView(hit) : null);
      }),
      count: count(() => state.entries),
      create: create('attachment_logbooks', () => state.entries),
    },
    placement_log_attestations: {
      findFirst: findFirst(() => state.attestations),
      findMany: findMany(() => state.attestations),
      create: create('placement_log_attestations', () => state.attestations),
    },
    placement_log_disputes: {
      findFirst: jest.fn(({ where }: Args = {}) => {
        const hit = state.disputes.find((d) => disputeMatches(d, where));
        return Promise.resolve(hit ? { ...hit } : null);
      }),
      findMany: jest.fn(({ where, take }: Args = {}) =>
        Promise.resolve(
          state.disputes
            .filter((d) => disputeMatches(d, where))
            .slice(0, take ?? undefined)
            .map((d) => ({ ...d })),
        ),
      ),
      create: create('placement_log_disputes', () => state.disputes),
    },
    placement_supervisor_assignments: {
      findFirst: findFirst(() => state.assignments),
      updateMany: updateMany(() => state.assignments),
      create: create(
        'placement_supervisor_assignments',
        () => state.assignments,
      ),
    },
    placement_assessment_schemas: {
      findFirst: jest.fn(({ where }: Args = {}) => {
        const hit = sortRows(
          state.schemas.filter((s) => matches(s, where)),
          { schema_version: 'desc' },
        )[0];
        return Promise.resolve(
          hit ? { ...hit, components: [...hit.components] } : null,
        );
      }),
    },
    placement_assessment_components: {
      findMany: findMany(() => state.components),
      count: count(() => state.components),
      createManyAndReturn: jest.fn(({ data }: { data: Row[] }) =>
        Promise.resolve(
          data.map((d) =>
            insert(
              'placement_assessment_components',
              () => state.components,
              d,
            ),
          ),
        ),
      ),
    },
    placement_outcomes: {
      findFirst: findFirst(() => state.outcomes),
      create: create('placement_outcomes', () => state.outcomes),
    },
    placement_cases: {
      findFirst: findFirst(() => state.cases),
      create: create('placement_cases', () => state.cases),
      updateMany: updateMany(() => state.cases),
    },
    placement_case_routes: {
      findFirst: findFirst(() => state.routes),
      create: create('placement_case_routes', () => state.routes),
    },
    placement_log_sync_records: {
      findFirst: findFirst(() => state.syncRecords),
      count: count(() => state.syncRecords),
      create: create('placement_log_sync_records', () => state.syncRecords),
      groupBy: jest.fn(() => Promise.resolve([])),
    },
    file_upload_intents: { findFirst: findFirst(() => state.uploadIntents) },
    placement_log_evidence: {
      findFirst: findFirst(() => state.logEvidence),
      count: count(() => state.logEvidence),
      create: create('placement_log_evidence', () => state.logEvidence),
    },
    // Transactions run one at a time (as conflicting writers serialize in
    // PostgreSQL), and a throw inside the callback rolls its writes back.
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => {
      const run = txChain.then(async () => {
        const snapshot = structuredClone(state);
        try {
          return await fn(self.client);
        } catch (err) {
          Object.assign(state, snapshot);
          throw err;
        }
      });
      txChain = run.catch(() => undefined);
      return run;
    }),
  };
  self.client = prisma;

  return { state, prisma, audit };
}

export type World = ReturnType<typeof world>;

/** A grant source answering a fixed capability set and recording every query. */
export function grants(
  capabilities: readonly TvetPlacementCapability[] = TVET_PLACEMENT_CAPABILITIES,
) {
  const queries: PlacementGrantQuery[] = [];
  const source: PlacementGrantSource = {
    granted: jest.fn((query: PlacementGrantQuery) => {
      queries.push(query);
      return Promise.resolve(capabilities);
    }),
  };
  return { source, queries };
}

/** The real services wired to the world. */
export function services(
  w: World,
  grantSource: PlacementGrantSource = grants().source,
  bounds: PlacementOfflineBoundsSource = new UndecidedPlacementOfflineBoundsSource(),
) {
  const prisma = w.prisma as unknown as PrismaService;
  const audit = w.audit as unknown as AuditService;
  return {
    attachments: new TvetAttachmentsService(prisma, audit),
    logEvidence: new TvetLogbookEvidenceService(prisma, audit),
    learnerAttest: new TvetLogbookAttestService(prisma, audit),
    supervision: new TvetPlacementSupervisionService(
      prisma,
      audit,
      grantSource,
    ),
    assessment: new TvetPlacementAssessmentService(prisma, audit, grantSource),
    outcome: new TvetPlacementOutcomeService(prisma, audit, grantSource),
    cases: new TvetPlacementCaseService(prisma, audit, grantSource),
    sync: new TvetLogbookSyncService(prisma, audit, grantSource, bounds),
  };
}

export const learnerCtx = (
  patch: Partial<AttachmentOwnershipContext> = {},
): AttachmentOwnershipContext => ({
  userId: LEARNER,
  userRoles: ['student'],
  tenantId: TENANT,
  organizationScope: SCOPE,
  ...patch,
});

export const staffCtx = (
  userId: string,
  patch: Partial<AttachmentOwnershipContext> = {},
): AttachmentOwnershipContext => ({
  userId,
  userRoles: ['teacher'],
  tenantId: TENANT,
  organizationScope: SCOPE,
  ...patch,
});

/** The typed domain code of a rejection, or undefined. */
export async function codeOf(
  promise: Promise<unknown>,
): Promise<string | undefined> {
  try {
    await promise;
  } catch (err) {
    const e = err as { code?: string; getResponse?: () => unknown };
    if (e.code) return e.code;
    const body = e.getResponse?.() as { code?: string } | undefined;
    return body?.code ?? (err as Error).constructor.name;
  }
  throw new Error('expected a refusal, but the operation succeeded');
}

/** The details object of a DomainException rejection. */
export async function detailsOf(promise: Promise<unknown>): Promise<Row> {
  try {
    await promise;
  } catch (err) {
    return (err as { response?: { details?: Row } }).response?.details ?? {};
  }
  throw new Error('expected a refusal, but the operation succeeded');
}

/** Every write that would complete the placement. */
export function completionWrites(w: World): unknown[] {
  const writes: unknown[] = [];
  for (const [args] of w.prisma.industry_attachments.updateMany.mock.calls) {
    if (args?.data?.status === 'completed') writes.push(args);
  }
  for (const [args] of w.prisma.placement_outcomes.create.mock.calls) {
    if (args?.data?.outcome_kind === 'completed') writes.push(args);
  }
  return writes;
}

/** FR-017: nothing in the world finished the placement. */
export function expectNoCompletion(w: World): void {
  expect(completionWrites(w)).toEqual([]);
  expect(w.state.placement.status).not.toBe('completed');
  expect(w.state.outcomes.map((o) => o.outcome_kind)).not.toContain(
    'completed',
  );
}

/**
 * Every read and write the services sent carried the tenant predicate, every
 * stored row is in this tenant and school, and the placement was resolved
 * under the caller's leaf-school predicate (Prisma bypasses RLS).
 */
export function expectTenantAndSchoolScoped(w: World): void {
  for (const [model, methods] of Object.entries(w.prisma)) {
    if (model.startsWith('$') || model === 'tenants') continue;
    for (const [method, fn] of Object.entries(
      methods as Record<string, jest.Mock>,
    )) {
      for (const [args] of fn.mock.calls as Args[][]) {
        if (args?.where)
          expect({ model, method, tenant: args.where.tenant_id }).toEqual({
            model,
            method,
            tenant: TENANT,
          });
        const data = args?.data;
        for (const d of Array.isArray(data)
          ? data
          : data && method !== 'updateMany'
            ? [data]
            : []) {
          expect({ model, tenant: d.tenant_id }).toEqual({
            model,
            tenant: TENANT,
          });
          if ('organization_id' in d)
            expect({ model, org: d.organization_id }).toEqual({
              model,
              org: ORG,
            });
        }
      }
    }
  }
  const schoolFilters = [
    ...w.prisma.industry_attachments.findFirst.mock.calls.map(
      ([a]) => a?.where?.students,
    ),
    ...w.prisma.attachment_logbooks.findFirst.mock.calls.map(
      ([a]) => a?.where?.industry_attachments?.students,
    ),
  ].filter((f) => f !== undefined);
  expect(schoolFilters.length).toBeGreaterThan(0);
  for (const filter of schoolFilters)
    expect(filter).toEqual({ organization_id: { in: [ORG] } });
}

/** Collects denial log lines (operation and code only) and silences Nest logs. */
export function captureDenials() {
  const warn = jest
    .spyOn(Logger.prototype, 'warn')
    .mockImplementation(() => undefined);
  const log = jest
    .spyOn(Logger.prototype, 'log')
    .mockImplementation(() => undefined);
  return {
    lines: () => warn.mock.calls.map((c) => String(c[0])),
    restore: () => {
      warn.mockRestore();
      log.mockRestore();
    },
  };
}

/** Freeze server time far after the planned end date; the clock decides nothing. */
export function elapseFarPastPlannedEnd(): void {
  jest.useFakeTimers({
    now: new Date('2098-06-01T00:00:00.000Z'),
    doNotFake: [
      'nextTick',
      'queueMicrotask',
      'setImmediate',
      'setTimeout',
      'setInterval',
    ],
  });
}

/** The full passing submission of each required assessor role. */
export const SITE_FULL = {
  intent_id: 'intent-assess-site-01',
  schema_version: 2,
  role: 'site_supervisor',
  outcomes: [
    { component_key: 'practical_skill', outcome: '4' },
    { component_key: 'professional_conduct', outcome: 'competent' },
    { component_key: 'workplace_safety', outcome: 'competent' },
  ],
};
export const INSTITUTION_FULL = {
  intent_id: 'intent-assess-inst-01',
  schema_version: 2,
  role: 'institution_assessor',
  outcomes: [{ component_key: 'workplace_safety', outcome: 'competent' }],
};

export const outcomeInput = (
  kind: 'completed' | 'incomplete' | 'suspended' | 'terminated',
  baseVersion: number,
  patch: Row = {},
) => ({
  intent_id: `intent-outcome-${kind}-01`,
  base_version: baseVersion,
  outcome_kind: kind,
  reason: `Recorded ${kind} decision under the approved rule`,
  evidence_refs: [{ kind: 'log_entry' as const, id: ENTRY }],
  ...patch,
});

export const caseInput = (
  kind:
    | 'employer_outage'
    | 'changed_supervisor'
    | 'unsafe_placement'
    | 'disputed_entry'
    | 'device_loss'
    | 'early_termination',
  baseVersion: number,
  patch: Row = {},
) => ({
  intent_id: `intent-case-${kind}-01`,
  kind,
  base_version: baseVersion,
  owner_id: CASE_OWNER,
  reason: `Recovery case: ${kind}`,
  ...patch,
});

export const routeInput = (
  route:
    | 'emergency'
    | 'transfer'
    | 'review'
    | 'explicit_incomplete'
    | 'truthful_loss',
  baseCaseVersion: number,
  patch: Row = {},
) => ({
  intent_id: `intent-route-${route}-${baseCaseVersion}`,
  base_case_version: baseCaseVersion,
  route,
  reason: `Human authority chose ${route}`,
  ...patch,
});

export const attestInput = (
  entryVersion: number,
  intent = 'intent-attest-01',
) => ({
  entry_version: entryVersion,
  intent_id: intent,
  signature: 'I confirm this exact entry version',
});
