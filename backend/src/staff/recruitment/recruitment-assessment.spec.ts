import { randomUUID } from 'crypto';
import { AuditService } from '../../audit/audit.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import { RecruitmentAccommodationsService } from '../../recruitment/recruitment-accommodations.service';
import { RecruitmentApplicationReviewService } from '../../recruitment/recruitment-application-review.service';
import { RecruitmentAssessmentsService } from '../../recruitment/recruitment-assessments.service';
import { RecruitmentChecksService } from '../../recruitment/recruitment-checks.service';
import { RecruitmentDecisionsService } from '../../recruitment/recruitment-decisions.service';
import type { RequisitionActor } from '../../recruitment/recruitment-requisition-model.helper';

// The live grant re-read and the second-person rule are proved through the routes
// in recruitment-second-person.route.http.spec.ts; this file is about the rest.
jest.mock('../../recruitment/recruitment-live-grant.helper', () => ({
  assertRecruitmentGrantNow: jest.fn(),
  refuseOwnRecord: jest.fn(),
  refuseOwnRequisition: jest.fn(),
  refuseOwnCase: jest.fn(),
}));

// D3 primitive anchor for BPA-RECRUITMENT (features/feature-32-recruitment.md,
// US-32.3 / FR-005, FR-006; BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001).
// Real assessment, accommodation, check, review and decision services run
// against an in-memory store of the recruitment tables only; any other table
// access throws.

const TENANT = 'tenant-1';
const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
const INTERVIEWER_A = '1a000000-0000-4000-8000-0000000000a1';
const INTERVIEWER_B = '1b000000-0000-4000-8000-0000000000b1';
const COORDINATOR = '1c000000-0000-4000-8000-0000000000c1';
const REQUISITION = '3e000000-0000-4000-8000-000000000003';
const APPLICATION = '6a000000-0000-4000-8000-000000000001';
const CRITERIA = ['Teaching certificate', 'Classroom practice'];
const SCORES = { 'Teaching certificate': 4, 'Classroom practice': 3 };

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

/** Unique keys per table (what the database enforces with P2002). */
const UNIQUE: Record<string, string[][]> = {
  recruitment_assessments: [
    ['tenant_id', 'intent_id'],
    ['tenant_id', 'application_id', 'interviewer_user_id'],
  ],
  recruitment_accommodations: [['tenant_id', 'intent_id']],
  recruitment_checks: [],
  recruitment_check_intents: [['tenant_id', 'intent_id']],
  recruitment_decisions: [
    ['tenant_id', 'intent_id'],
    ['tenant_id', 'application_id'],
  ],
};

const DEFAULTS: Record<string, () => Row> = {
  recruitment_checks: () => ({
    dispute_state: 'none',
    audience: 'restricted',
    dispute_changed_at: null,
  }),
};

function createStore(seed: Record<string, Row[]>) {
  let state: Record<string, Row[]> = {
    recruitment_requisitions: [],
    recruitment_applications: [],
    recruitment_policy_versions: [],
    ...Object.fromEntries(Object.keys(UNIQUE).map((name) => [name, []])),
    ...seed,
  };
  const queries: Array<{ table: string; where: Where }> = [];
  const touched: string[] = [];
  const matches = (row: Row, where: Where = {}) =>
    Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (
        value !== null &&
        typeof value === 'object' &&
        !(value instanceof Date)
      ) {
        if ('in' in value)
          return (value as { in: unknown[] }).in.includes(row[key]);
        if ('not' in value) return row[key] !== (value as { not: unknown }).not;
      }
      return row[key] === value;
    });
  const unique = () =>
    Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
  const delegate = (table: string) => ({
    findFirst: async ({ where }: { where: Where }) => {
      queries.push({ table, where });
      return state[table].find((row) => matches(row, where)) ?? null;
    },
    findMany: async ({ where, take }: { where: Where; take?: number }) => {
      queries.push({ table, where });
      const rows = state[table].filter((row) => matches(row, where));
      return take === undefined ? rows : rows.slice(0, take);
    },
    count: async ({ where }: { where: Where }) => {
      queries.push({ table, where });
      return state[table].filter((row) => matches(row, where)).length;
    },
    create: async ({ data }: { data: Row }) => {
      for (const keys of UNIQUE[table] ?? []) {
        if (state[table].some((row) => keys.every((k) => row[k] === data[k]))) {
          throw unique();
        }
      }
      const row: Row = {
        id: randomUUID(),
        recorded_at: new Date('2026-11-11T09:00:00Z'),
        ...(DEFAULTS[table]?.() ?? {}),
        ...data,
      };
      state[table].push(row);
      return row;
    },
    updateMany: async ({ where, data }: { where: Where; data: Row }) => {
      queries.push({ table, where });
      const hits = state[table].filter((row) => matches(row, where));
      for (const hit of hits) Object.assign(hit, data);
      return { count: hits.length };
    },
  });
  const delegates: Record<string, unknown> = {};
  const tables: Record<string, unknown> = new Proxy(delegates, {
    get(target, prop) {
      if (typeof prop !== 'string') return undefined;
      if (prop === '$transaction') {
        return async (cb: (tx: unknown) => Promise<unknown>) => {
          const snapshot = structuredClone(state);
          try {
            return await cb(tables);
          } catch (error) {
            state = snapshot;
            throw error;
          }
        };
      }
      if (prop in state) return (target[prop] ??= delegate(prop));
      if (prop === 'then' || prop === 'constructor') return undefined;
      touched.push(prop);
      throw new Error(`assessment path touched a foreign table: ${prop}`);
    },
  });
  return { tables, queries, touched, rows: (table: string) => state[table] };
}

function setup() {
  const store = createStore({
    recruitment_requisitions: [
      {
        id: REQUISITION,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        status: 'published',
        revision: 3,
        reviewer_ids: [INTERVIEWER_A, INTERVIEWER_B],
        conflict_declarations: [],
        essential_criteria: CRITERIA,
      },
    ],
    recruitment_applications: [
      {
        id: APPLICATION,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        requisition_id: REQUISITION,
        requisition_revision: 3,
        version: 1,
        fields: { full_name: 'Applicant One', qualifications: 'B.Ed' },
        contact_hash: null,
        duplicate_review_flag: false,
        status: 'submitted',
        submitted_at: new Date('2026-11-10T16:00:00Z'),
        withdrawn_at: null,
      },
    ],
  });
  const prisma: PrismaService = Object.create(PrismaService.prototype);
  for (const prop of [
    '$transaction',
    'recruitment_requisitions',
    'recruitment_applications',
    'recruitment_policy_versions',
    ...Object.keys(UNIQUE),
  ]) {
    Object.defineProperty(prisma, prop, { get: () => store.tables[prop] });
  }
  const audit = { logAwait: jest.fn(async () => undefined) };
  const auditService: AuditService = Object.assign(
    Object.create(AuditService.prototype),
    audit,
  );
  const actor = (userId: string): RequisitionActor => ({
    tenantId: TENANT,
    userId,
    scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
  });
  return {
    store,
    audit,
    actor,
    assessments: new RecruitmentAssessmentsService(prisma, auditService),
    accommodations: new RecruitmentAccommodationsService(prisma, auditService),
    checks: new RecruitmentChecksService(prisma, auditService),
    review: new RecruitmentApplicationReviewService(prisma),
    decisions: new RecruitmentDecisionsService(prisma, auditService),
  };
}

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainException) return error.code;
    throw error;
  }
  throw new Error('expected a refusal');
}

describe('US-32.3 assessment primitives (BP-RECRUITMENT-ASSESSMENT-RIGHTS)', () => {
  it('primitive: BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001: Interviewers use the same approved criterion version and minimized notes', async () => {
    const {
      store,
      audit,
      actor,
      assessments,
      accommodations,
      checks,
      review,
      decisions,
    } = setup();

    // A scorecard against a different criterion version is refused, unwritten.
    expect(
      await codeOf(
        assessments.record(actor(INTERVIEWER_B), APPLICATION, {
          intent_id: randomUUID(),
          criterion_version: 2,
          scores: SCORES,
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_ASSESSMENT_CRITERION_MISMATCH);
    expect(store.rows('recruitment_assessments')).toHaveLength(0);
    expect(audit.logAwait).not.toHaveBeenCalled();

    // A score outside the approved essential criteria is refused.
    expect(
      await codeOf(
        assessments.record(actor(INTERVIEWER_A), APPLICATION, {
          intent_id: randomUUID(),
          criterion_version: 3,
          scores: { ...SCORES, 'Cultural fit': 5 },
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_ASSESSMENT_SCORES_INCOMPLETE);

    // Only a named interviewer may score.
    expect(
      await codeOf(
        assessments.record(actor(COORDINATOR), APPLICATION, {
          intent_id: randomUUID(),
          criterion_version: 3,
          scores: SCORES,
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_ASSESSMENT_NOT_AUTHORIZED);

    // Both interviewers score against the same approved version 3.
    const a = await assessments.record(actor(INTERVIEWER_A), APPLICATION, {
      intent_id: randomUUID(),
      criterion_version: 3,
      scores: SCORES,
      notes: 'Clear lesson plan demonstrated.',
    });
    const b = await assessments.record(actor(INTERVIEWER_B), APPLICATION, {
      intent_id: randomUUID(),
      criterion_version: 3,
      scores: { 'Teaching certificate': 5, 'Classroom practice': 4 },
    });
    expect(a.criterion_version).toBe(3);
    expect(b.criterion_version).toBe(3);
    expect(Object.keys(a).sort()).toEqual(
      [
        'application_id',
        'criterion_version',
        'id',
        'notes',
        'recorded_at',
        'scores',
      ].sort(),
    );

    // An accommodation lives in its own table and audience; the response echoes
    // no note and no scorecard carries it.
    const accommodation = await accommodations.record(
      actor(COORDINATOR),
      APPLICATION,
      { intent_id: randomUUID(), note: 'Step-free interview room' },
    );
    expect(accommodation).not.toHaveProperty('note');
    expect(store.rows('recruitment_accommodations')).toHaveLength(1);
    for (const scorecard of store.rows('recruitment_assessments')) {
      expect(JSON.stringify(scorecard)).not.toContain('Step-free');
      expect(scorecard).not.toHaveProperty('accommodation');
    }
    const packet = await review.packet(actor(INTERVIEWER_A), APPLICATION);
    expect(JSON.stringify(packet)).not.toContain('Step-free');

    // A disputed check is excluded from the decision evidence.
    const kept = await checks.record(actor(COORDINATOR), APPLICATION, {
      intent_id: randomUUID(),
      kind: 'reference',
      basis: 'consent',
      source_ref: 'ref-1',
      verified_source: true,
      relevance_note: 'Former head teacher',
    });
    const disputed = await checks.record(actor(COORDINATOR), APPLICATION, {
      intent_id: randomUUID(),
      kind: 'reference',
      basis: 'consent',
      source_ref: 'ref-2',
      verified_source: true,
      relevance_note: 'Former deputy',
    });
    const before = await review.packet(actor(INTERVIEWER_A), APPLICATION);
    expect(before.checks.map((c) => c.id).sort()).toEqual(
      [kept.id, disputed.id].sort(),
    );
    await checks.dispute(actor(COORDINATOR), APPLICATION, disputed.id, {
      intent_id: randomUUID(),
    });
    const after = await review.packet(actor(INTERVIEWER_A), APPLICATION);
    expect(after.checks.map((c) => c.id)).toEqual([kept.id]);
    expect(after.excluded_check_count).toBe(1);
    expect(after.evidence_digest).not.toBe(before.evidence_digest);

    // A decision reviewed on the pre-dispute evidence is refused as stale.
    expect(
      await codeOf(
        decisions.record(actor(INTERVIEWER_A), APPLICATION, {
          intent_id: randomUUID(),
          application_version: 1,
          criteria_revision: 3,
          evidence_digest: before.evidence_digest,
          outcome: 'proceed',
          reasons: ['Meets essential criteria'],
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_DECISION_STALE_EVIDENCE);
    expect(store.rows('recruitment_decisions')).toHaveLength(0);

    // Every read and write is tenant- and school-predicated (intent lookups are
    // tenant-unique by design).
    for (const { where } of store.queries) {
      expect(where.tenant_id).toBe(TENANT);
    }
    for (const { where } of store.queries) {
      if (where.intent_id !== undefined) continue;
      expect(where.organization_id).toBeDefined();
    }
    expect(store.touched).toEqual([]);
  });
});
