import { randomUUID } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { RecruitmentAppealsService } from './recruitment-appeals.service';
import { RecruitmentApplicationReviewService } from './recruitment-application-review.service';
import { RecruitmentChecksService } from './recruitment-checks.service';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

// The live grant read under the school lock and the evidence row are proved
// through the routes (recruitment-write-authority and whole-way specs).
jest.mock('./recruitment-live-grant.helper', () => ({
  ...jest.requireActual<object>('./recruitment-live-grant.helper'),
  assertRecruitmentGrantNow: jest.fn(() => Promise.resolve()),
  recruitmentGrantHeldNow: jest.fn(() => Promise.resolve(true)),
}));

// Spec: features/feature-32-recruitment.md FR-006 (consent or legal basis, verified
// source, restricted audience, a disputed source stays out of decisions until the
// process allows it) and FR-018 (an appeal retains the original decision and
// evidence). The in-memory store implements only the recruitment tables the
// services use, so a stray write to any other table fails loudly.

const TENANT = 'tenant-1';
const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '0b000000-0000-4000-8000-00000000000b';
const ACTOR = '5c000000-0000-4000-8000-00000000000c';
const REQUISITION = '3e000000-0000-4000-8000-000000000003';
const APPLICATION = '6a000000-0000-4000-8000-000000000006';
const OTHER_APPLICATION = '6a000000-0000-4000-8000-000000000007';
const DECISION = 'd1000000-0000-4000-8000-000000000001';
const DECISION_DIGEST = 'e'.repeat(64);

const RECORD_INTENT = 'c0000000-0000-4000-8000-000000000001';
const DISPUTE_INTENT = 'c0000000-0000-4000-8000-000000000002';
const RESOLVE_INTENT = 'c0000000-0000-4000-8000-000000000003';
const SECOND_INTENT = 'c0000000-0000-4000-8000-000000000004';
const APPEAL_INTENT = 'c0000000-0000-4000-8000-000000000005';
const OTHER_APPEAL_INTENT = 'c0000000-0000-4000-8000-000000000006';

type Row = Record<string, unknown>;

const FIELDS = { full_name: 'Applicant One', qualifications: 'Diploma' };

function createStore(decisionSchool = SCHOOL_A) {
  let state = {
    applications: [
      {
        id: APPLICATION,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        requisition_id: REQUISITION,
        requisition_revision: 3,
        version: 1,
        fields: { ...FIELDS },
        duplicate_review_flag: false,
        status: 'submitted',
        submitted_at: new Date('2026-11-10T16:00:00Z'),
      },
    ] as Row[],
    requisitions: [
      {
        id: REQUISITION,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        revision: 3,
      },
    ] as Row[],
    checks: [] as Row[],
    checkIntents: [] as Row[],
    decisions: [
      {
        id: DECISION,
        tenant_id: TENANT,
        organization_id: decisionSchool,
        application_id: APPLICATION,
        evidence_digest: DECISION_DIGEST,
        outcome: 'decline',
      },
    ] as Row[],
    appeals: [] as Row[],
  };
  const matches = (row: Row, where: Row = {}): boolean =>
    Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (value !== null && typeof value === 'object') {
        const op = value as { in?: unknown[] };
        if (op.in) return op.in.includes(row[key]);
      }
      return row[key] === value;
    });
  const unique = () =>
    Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
  const insertUnique = (table: Row[], data: Row, extra: Row = {}) => {
    if (
      table.some(
        (row) =>
          row.tenant_id === data.tenant_id && row.intent_id === data.intent_id,
      )
    ) {
      throw unique();
    }
    const row = { id: randomUUID(), ...extra, ...data };
    table.push(row);
    return row;
  };
  const tables = {
    recruitment_applications: {
      findFirst: async ({ where }: { where: Row }) =>
        state.applications.find((row) => matches(row, where)) ?? null,
    },
    recruitment_requisitions: {
      findFirst: async ({ where }: { where: Row }) =>
        state.requisitions.find((row) => matches(row, where)) ?? null,
    },
    recruitment_checks: {
      findFirst: async ({ where }: { where: Row }) =>
        state.checks.find((row) => matches(row, where)) ?? null,
      findMany: async ({ where, take }: { where: Row; take: number }) =>
        state.checks.filter((row) => matches(row, where)).slice(0, take),
      create: async ({ data }: { data: Row }) => {
        const row = {
          id: randomUUID(),
          dispute_state: 'none',
          audience: 'restricted',
          recorded_at: new Date('2026-11-10T17:00:00Z'),
          dispute_changed_at: null,
          ...data,
        };
        state.checks.push(row);
        return row;
      },
      updateMany: async ({ where, data }: { where: Row; data: Row }) => {
        const found = state.checks.filter((row) => matches(row, where));
        found.forEach((row) => Object.assign(row, data));
        return { count: found.length };
      },
    },
    recruitment_check_intents: {
      findFirst: async ({ where }: { where: Row }) =>
        state.checkIntents.find((row) => matches(row, where)) ?? null,
      create: async ({ data }: { data: Row }) =>
        insertUnique(state.checkIntents, data),
    },
    recruitment_decisions: {
      findFirst: async ({ where }: { where: Row }) =>
        state.decisions.find((row) => matches(row, where)) ?? null,
    },
    recruitment_appeals: {
      findFirst: async ({ where }: { where: Row }) =>
        state.appeals.find((row) => matches(row, where)) ?? null,
      findMany: async ({ where, take }: { where: Row; take: number }) =>
        state.appeals.filter((row) => matches(row, where)).slice(0, take),
      create: async ({ data }: { data: Row }) =>
        insertUnique(state.appeals, data, {
          recorded_at: new Date('2026-11-10T18:00:00Z'),
        }),
    },
    $transaction: async (cb: (tx: unknown) => Promise<unknown>) => {
      const snapshot = structuredClone(state);
      try {
        return await cb(tables);
      } catch (error) {
        state = snapshot;
        throw error;
      }
    },
  };
  return {
    tables,
    checks: () => state.checks,
    appeals: () => state.appeals,
    decisions: () => state.decisions,
    applications: () => state.applications,
  };
}

function setup(decisionSchool = SCHOOL_A) {
  const store = createStore(decisionSchool);
  const prisma: PrismaService = Object.assign(
    Object.create(PrismaService.prototype),
    store.tables,
  );
  const audit = { logAwait: jest.fn(async () => undefined) };
  const auditService: AuditService = Object.assign(
    Object.create(AuditService.prototype),
    audit,
  );
  const actor: RequisitionActor = {
    tenantId: TENANT,
    userId: ACTOR,
    scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
  };
  return {
    store,
    audit,
    actor,
    checks: new RecruitmentChecksService(prisma, auditService),
    appeals: new RecruitmentAppealsService(prisma, auditService),
    review: new RecruitmentApplicationReviewService(prisma),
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

const CHECK = {
  intent_id: RECORD_INTENT,
  kind: 'reference' as const,
  basis: 'consent' as const,
  source_ref: 'Previous head teacher',
  verified_source: true,
  relevance_note: 'Taught the same subject for six years',
};

describe('BPA-RECRUITMENT checks (FR-006) and appeals (FR-018)', () => {
  describe('FR-006: basis, verified source, restricted audience, dispute exclusion', () => {
    it('FR-006: records a check with a legal basis in the restricted audience, once per intent, with one audit row', async () => {
      const { checks, store, audit, actor } = setup();

      const first = await checks.record(actor, APPLICATION, CHECK);
      const replay = await checks.record(actor, APPLICATION, CHECK);

      expect(first).toMatchObject({
        audience: 'restricted',
        dispute_state: 'none',
        usable_for_decision: true,
      });
      expect(replay.id).toBe(first.id);
      expect(store.checks()).toHaveLength(1);
      expect(audit.logAwait).toHaveBeenCalledTimes(1);
    });

    it('FR-006: refuses a check with no consent or other legal basis and stores nothing', async () => {
      const { checks, store, audit, actor } = setup();

      const code = await codeOf(
        checks.record(actor, APPLICATION, { ...CHECK, basis: undefined }),
      );

      expect(code).toBe(ErrorCode.RECRUITMENT_CHECK_BASIS_REQUIRED);
      expect(store.checks()).toHaveLength(0);
      expect(audit.logAwait).not.toHaveBeenCalled();
    });

    it('FR-006: an unverified source is recorded but never informs a decision', async () => {
      const { checks, review, actor } = setup();

      const unverified = await checks.record(actor, APPLICATION, {
        ...CHECK,
        verified_source: false,
      });
      const packet = await review.packet(actor, APPLICATION);

      expect(unverified.usable_for_decision).toBe(false);
      expect(packet.checks).toEqual([]);
      expect(packet.excluded_check_count).toBe(1);
    });

    it('FR-006: a disputed source leaves the decision packet and changes its evidence digest until the process allows it', async () => {
      const { checks, review, actor } = setup();
      const check = await checks.record(actor, APPLICATION, CHECK);
      const before = await review.packet(actor, APPLICATION);
      expect(before.checks).toEqual([{ id: check.id, kind: 'reference' }]);

      const disputed = await checks.dispute(actor, APPLICATION, check.id, {
        intent_id: DISPUTE_INTENT,
      });
      const during = await review.packet(actor, APPLICATION);

      expect(disputed).toMatchObject({
        dispute_state: 'open',
        usable_for_decision: false,
      });
      expect(during.checks).toEqual([]);
      expect(during.excluded_check_count).toBe(1);
      expect(during.evidence_digest).not.toBe(before.evidence_digest);

      const allowed = await checks.resolve(actor, APPLICATION, check.id, {
        intent_id: RESOLVE_INTENT,
        outcome: 'allow',
      });
      const after = await review.packet(actor, APPLICATION);
      expect(allowed.dispute_state).toBe('resolved_allowed');
      expect(after.checks).toEqual([{ id: check.id, kind: 'reference' }]);
      expect(after.evidence_digest).toBe(before.evidence_digest);
    });

    it('FR-006: an upheld dispute keeps the source excluded, and a resolution needs an open dispute', async () => {
      const { checks, actor } = setup();
      const check = await checks.record(actor, APPLICATION, CHECK);

      const early = await codeOf(
        checks.resolve(actor, APPLICATION, check.id, {
          intent_id: RESOLVE_INTENT,
          outcome: 'allow',
        }),
      );
      expect(early).toBe(ErrorCode.RECRUITMENT_CHECK_STATE_CONFLICT);

      await checks.dispute(actor, APPLICATION, check.id, {
        intent_id: DISPUTE_INTENT,
      });
      const upheld = await checks.resolve(actor, APPLICATION, check.id, {
        intent_id: SECOND_INTENT,
        outcome: 'uphold',
      });
      expect(upheld).toMatchObject({
        dispute_state: 'upheld',
        usable_for_decision: false,
      });
      const again = await codeOf(
        checks.dispute(actor, APPLICATION, check.id, {
          intent_id: OTHER_APPEAL_INTENT,
        }),
      );
      expect(again).toBe(ErrorCode.RECRUITMENT_CHECK_STATE_CONFLICT);
    });

    it('FR-006: a check cannot be reached through another application or another school', async () => {
      const { checks, store, actor } = setup();
      const check = await checks.record(actor, APPLICATION, CHECK);

      const wrongApplication = await codeOf(
        checks.dispute(actor, OTHER_APPLICATION, check.id, {
          intent_id: DISPUTE_INTENT,
        }),
      );
      store.checks()[0].organization_id = SCHOOL_B;
      const otherSchool = await codeOf(
        checks.dispute(actor, APPLICATION, check.id, {
          intent_id: DISPUTE_INTENT,
        }),
      );

      expect(wrongApplication).toBe(ErrorCode.RESOURCE_NOT_FOUND);
      expect(otherSchool).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    });

    it('FR-006: an intent reused for a different check conflicts; the check list is bounded and scoped', async () => {
      const { checks, store, actor } = setup();
      await checks.record(actor, APPLICATION, CHECK);

      const code = await codeOf(
        checks.record(actor, APPLICATION, { ...CHECK, source_ref: 'Other' }),
      );
      const page = await checks.list(actor, APPLICATION, { limit: 100 });

      expect(code).toBe(ErrorCode.RECRUITMENT_INTENT_CONFLICT);
      expect(store.checks()).toHaveLength(1);
      expect(page.data).toHaveLength(1);
      expect(page.has_more).toBe(false);
    });

    it('FR-006: a withdrawn application takes no new check', async () => {
      const { checks, store, actor } = setup();
      store.applications()[0].status = 'withdrawn';

      const code = await codeOf(checks.record(actor, APPLICATION, CHECK));

      expect(code).toBe(ErrorCode.RECRUITMENT_APPLICATION_WITHDRAWN);
      expect(store.checks()).toHaveLength(0);
    });
  });

  describe('FR-018: an appeal retains the original decision and evidence', () => {
    const APPEAL = {
      intent_id: APPEAL_INTENT,
      kind: 'appeal' as const,
      statement: 'The reference used was inaccurate.',
    };

    it('FR-018: records an appeal beside the decision and leaves the decision untouched, with one audit row', async () => {
      const { appeals, store, audit, actor } = setup();
      const decisionBefore = structuredClone(store.decisions());

      const appeal = await appeals.record(actor, DECISION, APPEAL);

      expect(appeal).toMatchObject({
        decision_id: DECISION,
        original_retained: true,
        original_evidence_digest: DECISION_DIGEST,
        original_outcome: 'decline',
      });
      expect(store.decisions()).toEqual(decisionBefore);
      expect(store.appeals()).toHaveLength(1);
      expect(audit.logAwait).toHaveBeenCalledTimes(1);
      expect(audit.logAwait.mock.calls[0][0]).toMatchObject({
        resourceType: 'recruitment_appeal',
      });
    });

    it('FR-018: replay returns the same appeal; an intent reused for a different appeal conflicts', async () => {
      const { appeals, store, actor } = setup();
      const first = await appeals.record(actor, DECISION, APPEAL);

      const replay = await appeals.record(actor, DECISION, APPEAL);
      const conflict = await codeOf(
        appeals.record(actor, DECISION, { ...APPEAL, statement: 'Different' }),
      );

      expect(replay.id).toBe(first.id);
      expect(conflict).toBe(ErrorCode.RECRUITMENT_INTENT_CONFLICT);
      expect(store.appeals()).toHaveLength(1);
    });

    it('FR-018: a second appeal appends and the list is bounded and scoped to the decision', async () => {
      const { appeals, actor } = setup();
      await appeals.record(actor, DECISION, APPEAL);
      await appeals.record(actor, DECISION, {
        ...APPEAL,
        intent_id: OTHER_APPEAL_INTENT,
        kind: 'correction',
      });

      const page = await appeals.list(actor, DECISION, { limit: 100 });

      expect(page.data.map((row) => row.kind)).toEqual([
        'appeal',
        'correction',
      ]);
      expect(page.has_more).toBe(false);
    });

    it('FR-018: a decision of another school is not found and nothing is appended', async () => {
      const { appeals, store, actor } = setup(SCHOOL_B);

      const code = await codeOf(appeals.record(actor, DECISION, APPEAL));

      expect(code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
      expect(store.appeals()).toHaveLength(0);
    });
  });
});

describe('BP-RECRUITMENT-ASSESSMENT-RIGHTS-001 check proof rows (features/feature-32-recruitment.md)', () => {
  it('BP-RECRUITMENT-ASSESSMENT-RIGHTS-001 FR-006: a check needs a legal basis and a verified source to inform a decision, is restricted-audience, and a disputed source is excluded until the dispute process allows it', async () => {
    const { checks, review, store, actor } = setup();

    expect(
      await codeOf(
        checks.record(actor, APPLICATION, { ...CHECK, basis: undefined }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_CHECK_BASIS_REQUIRED);
    expect(store.checks()).toHaveLength(0);

    const unverified = await checks.record(actor, APPLICATION, {
      ...CHECK,
      intent_id: SECOND_INTENT,
      verified_source: false,
    });
    expect(unverified.usable_for_decision).toBe(false);

    const check = await checks.record(actor, APPLICATION, CHECK);
    expect(check).toMatchObject({
      audience: 'restricted',
      usable_for_decision: true,
    });
    const baseline = await review.packet(actor, APPLICATION);
    expect(baseline.checks).toEqual([{ id: check.id, kind: 'reference' }]);

    await checks.dispute(actor, APPLICATION, check.id, {
      intent_id: DISPUTE_INTENT,
    });
    const disputed = await review.packet(actor, APPLICATION);
    expect(disputed.checks).toEqual([]);
    expect(disputed.evidence_digest).not.toBe(baseline.evidence_digest);

    await checks.resolve(actor, APPLICATION, check.id, {
      intent_id: RESOLVE_INTENT,
      outcome: 'allow',
    });
    const allowed = await review.packet(actor, APPLICATION);
    expect(allowed.checks).toEqual([{ id: check.id, kind: 'reference' }]);
  });
});
