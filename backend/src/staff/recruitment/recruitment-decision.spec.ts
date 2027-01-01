import { randomUUID } from 'crypto';
import { AuditService } from '../../audit/audit.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import { RecruitmentAppealsService } from '../../recruitment/recruitment-appeals.service';
import { RecruitmentApplicationReviewService } from '../../recruitment/recruitment-application-review.service';
import type { RecordRecruitmentDecisionDto } from '../../recruitment/recruitment-decision.dto';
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

// D3 primitive anchors for BPA-RECRUITMENT (features/feature-32-recruitment.md,
// US-32.4 / FR-015..FR-018; BP-RECRUITMENT-HUMAN-DECISION-AC-001 and AC-002).
// Real review, decision and appeal services run against an in-memory store of
// the recruitment tables only. Offers, employment, staff, user_roles,
// notifications and every other table throw on access, so a decision that
// issued an offer, converted, granted or notified would fail the test.

const TENANT = 'tenant-1';
const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '0b000000-0000-4000-8000-00000000000b';
const REVIEWER = '1a000000-0000-4000-8000-0000000000a1';
const CONFLICTED = '1b000000-0000-4000-8000-0000000000b1';
const OUTSIDER = '1c000000-0000-4000-8000-0000000000c1';
const REQUISITION = '3e000000-0000-4000-8000-000000000003';
const APPLICATION = '6a000000-0000-4000-8000-000000000001';
const DECIDE_INTENT = '5a1e0000-0000-4000-8000-000000000401';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

const UNIQUE: Record<string, string[][]> = {
  recruitment_decisions: [
    ['tenant_id', 'intent_id'],
    ['tenant_id', 'application_id'],
  ],
  recruitment_appeals: [['tenant_id', 'intent_id']],
  recruitment_checks: [],
};

const READ_ONLY_TABLES = [
  'recruitment_requisitions',
  'recruitment_applications',
  'recruitment_policy_versions',
];

function createStore(seed: Record<string, Row[]>) {
  let state: Record<string, Row[]> = {
    ...Object.fromEntries(
      [...READ_ONLY_TABLES, ...Object.keys(UNIQUE)].map((name) => [name, []]),
    ),
    ...seed,
  };
  const queries: Array<{ table: string; where: Where }> = [];
  const writes: string[] = [];
  const touched: string[] = [];
  const matches = (row: Row, where: Where = {}) =>
    Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (value !== null && typeof value === 'object' && 'in' in value) {
        return (value as { in: unknown[] }).in.includes(row[key]);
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
    create: async ({ data }: { data: Row }) => {
      if (READ_ONLY_TABLES.includes(table)) {
        throw new Error(`decision path wrote to ${table}`);
      }
      for (const keys of UNIQUE[table] ?? []) {
        if (state[table].some((row) => keys.every((k) => row[k] === data[k]))) {
          throw unique();
        }
      }
      const row: Row = {
        id: randomUUID(),
        recorded_at: new Date('2026-11-11T10:00:00Z'),
        ...data,
      };
      state[table].push(row);
      writes.push(table);
      return row;
    },
    updateMany: async () => {
      throw new Error(`decision path updated ${table}`);
    },
  });
  const delegates: Record<string, unknown> = {};
  const tables: Record<string, unknown> = new Proxy(delegates, {
    get(target, prop) {
      if (typeof prop !== 'string') return undefined;
      if (prop === '$transaction') {
        return async (cb: (tx: unknown) => Promise<unknown>) => {
          const snapshot = structuredClone(state);
          const writeMark = writes.length;
          try {
            return await cb(tables);
          } catch (error) {
            state = snapshot;
            writes.length = writeMark;
            throw error;
          }
        };
      }
      if (prop in state) return (target[prop] ??= delegate(prop));
      if (prop === 'then' || prop === 'constructor') return undefined;
      touched.push(prop);
      throw new Error(`decision path touched a foreign table: ${prop}`);
    },
  });
  return {
    tables,
    queries,
    writes,
    touched,
    rows: (table: string) => state[table],
  };
}

function setup(conflicts: string[] = [CONFLICTED]) {
  const store = createStore({
    recruitment_requisitions: [
      {
        id: REQUISITION,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        status: 'published',
        revision: 3,
        reviewer_ids: [REVIEWER, CONFLICTED],
        conflict_declarations: conflicts,
        essential_criteria: ['Teaching certificate'],
      },
    ],
    recruitment_applications: [
      {
        id: APPLICATION,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        requisition_id: REQUISITION,
        requisition_revision: 3,
        version: 2,
        fields: {
          full_name: 'Applicant One',
          qualifications: 'B.Ed',
          availability: '',
        },
        contact_hash: null,
        duplicate_review_flag: false,
        status: 'corrected',
        submitted_at: new Date('2026-11-10T16:00:00Z'),
        withdrawn_at: null,
      },
    ],
    recruitment_policy_versions: [
      {
        id: randomUUID(),
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        version_no: 4,
        status: 'published',
        required_application_fields: [
          'full_name',
          'contact_email',
          'availability',
        ],
      },
    ],
  });
  const prisma: PrismaService = Object.create(PrismaService.prototype);
  for (const prop of [
    '$transaction',
    ...READ_ONLY_TABLES,
    ...Object.keys(UNIQUE),
  ]) {
    Object.defineProperty(prisma, prop, { get: () => store.tables[prop] });
  }
  const audit = { logAwait: jest.fn(async () => undefined) };
  const auditService: AuditService = Object.assign(
    Object.create(AuditService.prototype),
    audit,
  );
  const actor = (
    userId: string,
    organizationIds: string[] = [SCHOOL_A],
  ): RequisitionActor => ({
    tenantId: TENANT,
    userId,
    scope: { tenantWide: false, organizationIds },
  });
  return {
    store,
    audit,
    actor,
    review: new RecruitmentApplicationReviewService(prisma),
    decisions: new RecruitmentDecisionsService(prisma, auditService),
    appeals: new RecruitmentAppealsService(prisma, auditService),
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

const RANKING_KEYS = [
  'rank',
  'ranking',
  'score',
  'recommendation',
  'recommended',
  'decision',
  'outcome',
  'shortlisted',
  'rejected',
];

describe('US-32.4 human decision primitives (BP-RECRUITMENT-HUMAN-DECISION)', () => {
  it('primitive: BP-RECRUITMENT-HUMAN-DECISION-AC-001: A completeness or factual calculation cannot auto-rank, recommend', async () => {
    const { store, audit, actor, review } = setup();

    const screen = await review.completeness(actor(REVIEWER), APPLICATION);
    // Factual only: which declared minimum fields are missing.
    expect(screen).toEqual({
      application_id: APPLICATION,
      version: 2,
      policy_version_no: 4,
      required_fields: ['full_name', 'contact_email', 'availability'],
      missing: ['contact_email', 'availability'],
      complete: false,
    });
    const packet = await review.packet(actor(REVIEWER), APPLICATION);
    for (const result of [screen, packet]) {
      for (const key of RANKING_KEYS) {
        expect(result).not.toHaveProperty(key);
      }
    }

    // The calculation commits nothing: no decision row, no write, no audit.
    expect(store.rows('recruitment_decisions')).toHaveLength(0);
    expect(store.writes).toEqual([]);
    expect(audit.logAwait).not.toHaveBeenCalled();
    expect(store.touched).toEqual([]);

    // A missing published policy is a typed refusal, not a default screen.
    const unconfigured = setup();
    unconfigured.store.rows('recruitment_policy_versions').length = 0;
    expect(
      await codeOf(
        unconfigured.review.completeness(
          unconfigured.actor(REVIEWER),
          APPLICATION,
        ),
      ),
    ).toBe(ErrorCode.RECRUITMENT_POLICY_NOT_CONFIGURED);
  });

  it('primitive: BP-RECRUITMENT-HUMAN-DECISION-AC-002: An authorized conflict-checked reviewer records one decision and its source-linked reasons using', async () => {
    const { store, audit, actor, review, decisions, appeals } = setup();
    const packet = await review.packet(actor(REVIEWER), APPLICATION);
    const dto = (
      overrides: Partial<RecordRecruitmentDecisionDto> = {},
    ): RecordRecruitmentDecisionDto => ({
      intent_id: DECIDE_INTENT,
      application_version: 2,
      criteria_revision: 3,
      evidence_digest: packet.evidence_digest,
      outcome: 'proceed',
      reasons: [
        'Teaching certificate sighted (application v2, qualifications)',
      ],
      ...overrides,
    });

    // Stale evidence, stale application version and stale criteria refuse.
    for (const stale of [
      { evidence_digest: 'f'.repeat(64) },
      { application_version: 1 },
      { criteria_revision: 2 },
    ]) {
      expect(
        await codeOf(
          decisions.record(
            actor(REVIEWER),
            APPLICATION,
            dto({ intent_id: randomUUID(), ...stale }),
          ),
        ),
      ).toBe(ErrorCode.RECRUITMENT_DECISION_STALE_EVIDENCE);
    }
    // A conflicted reviewer and a non-reviewer refuse.
    expect(
      await codeOf(
        decisions.record(
          actor(CONFLICTED),
          APPLICATION,
          dto({ intent_id: randomUUID() }),
        ),
      ),
    ).toBe(ErrorCode.RECRUITMENT_DECISION_REVIEWER_CONFLICTED);
    expect(
      await codeOf(
        decisions.record(
          actor(OUTSIDER),
          APPLICATION,
          dto({ intent_id: randomUUID() }),
        ),
      ),
    ).toBe(ErrorCode.RECRUITMENT_DECISION_NOT_AUTHORIZED);
    // Another school's reviewer cannot see the application.
    expect(
      await codeOf(
        decisions.record(
          actor(REVIEWER, [SCHOOL_B]),
          APPLICATION,
          dto({ intent_id: randomUUID() }),
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(store.rows('recruitment_decisions')).toHaveLength(0);
    expect(audit.logAwait).not.toHaveBeenCalled();

    // The authorized, non-conflicted reviewer records one bound decision.
    const recorded = await decisions.record(
      actor(REVIEWER),
      APPLICATION,
      dto(),
    );
    expect(recorded).toMatchObject({
      application_id: APPLICATION,
      application_version: 2,
      criteria_revision: 3,
      evidence_digest: packet.evidence_digest,
      outcome: 'proceed',
      reasons: dto().reasons,
    });
    expect(store.rows('recruitment_decisions')[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      requisition_id: REQUISITION,
      reviewer_user_id: REVIEWER,
    });

    // A lost-response replay returns the same decision and writes nothing.
    const replay = await decisions.record(actor(REVIEWER), APPLICATION, dto());
    expect(replay).toEqual(recorded);
    expect(store.rows('recruitment_decisions')).toHaveLength(1);
    expect(audit.logAwait).toHaveBeenCalledTimes(1);

    // A concurrent second decision refuses without overwriting the first.
    expect(
      await codeOf(
        decisions.record(
          actor(REVIEWER),
          APPLICATION,
          dto({ intent_id: randomUUID(), outcome: 'decline' }),
        ),
      ),
    ).toBe(ErrorCode.RECRUITMENT_DECISION_CONCURRENT);
    expect(store.rows('recruitment_decisions')).toHaveLength(1);
    expect(store.rows('recruitment_decisions')[0].outcome).toBe('proceed');

    // An appeal is appended beside the decision and retains the original.
    const appeal = await appeals.record(actor(REVIEWER), recorded.id, {
      intent_id: randomUUID(),
      kind: 'appeal',
      statement: 'Please reconsider the classroom practice evidence.',
    });
    expect(appeal).toMatchObject({
      decision_id: recorded.id,
      original_retained: true,
      original_evidence_digest: packet.evidence_digest,
      original_outcome: 'proceed',
    });
    expect(store.rows('recruitment_decisions')).toHaveLength(1);
    expect(store.rows('recruitment_decisions')[0]).toMatchObject({
      outcome: 'proceed',
      evidence_digest: packet.evidence_digest,
    });

    // Recording issued no offer, conversion, grant or notification: only the
    // decision and the appeal were written, and no foreign table was touched.
    expect(store.writes).toEqual([
      'recruitment_decisions',
      'recruitment_appeals',
    ]);
    expect(store.touched).toEqual([]);
    expect(
      audit.logAwait.mock.calls.map(
        (call: unknown[]) => (call[0] as { resourceType: string }).resourceType,
      ),
    ).toEqual(['recruitment_decision', 'recruitment_appeal']);
    for (const { where } of store.queries) {
      expect(where.tenant_id).toBe(TENANT);
    }
  });
});
