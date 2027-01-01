import { randomUUID } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { RecruitmentDecisionsService } from './recruitment-decisions.service';
import { RecruitmentAppealsService } from './recruitment-appeals.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  applicationEvidenceDigest,
  decisionIntentDigest,
} from './recruitment-decision-model.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';
import type { RecordRecruitmentDecisionDto } from './recruitment-decision.dto';

// The live grant re-read and the second-person rule are proved through the routes
// in recruitment-second-person.route.http.spec.ts; this file is about the rest.
jest.mock('./recruitment-live-grant.helper', () => ({
  assertRecruitmentGrantNow: jest.fn(),
  refuseOwnRecord: jest.fn(),
  refuseOwnRequisition: jest.fn(),
  refuseOwnCase: jest.fn(),
}));

// Spec: features/feature-32-recruitment.md FR-015 (a calculation or missing
// field never commits a decision), FR-016 (only an authorized, conflict-checked
// human records one decision with source-linked reasons against the exact
// application version, evidence and criteria) and FR-017 (stale evidence or
// criteria, an unauthorized or conflicted reviewer and a concurrent decision
// refuse without overwriting the prior record; replay returns the same result).
// Acceptance: BP-RECRUITMENT-HUMAN-DECISION-AC-001 and AC-002.

const TENANT = 'tenant-1';
const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '0b000000-0000-4000-8000-00000000000b';
const REVIEWER = '5c000000-0000-4000-8000-00000000000c';
const OTHER_REVIEWER = '5c000000-0000-4000-8000-0000000000dd';
const CONFLICTED = '5c000000-0000-4000-8000-0000000000ee';
const REQUISITION = '3e000000-0000-4000-8000-000000000003';
const APPLICATION = '4a000000-0000-4000-8000-000000000001';
const OTHER_SCHOOL_APPLICATION = '4a000000-0000-4000-8000-000000000002';
const RECORD_INTENT = '5a1e0000-0000-4000-8000-000000000301';
const SECOND_INTENT = '5a1e0000-0000-4000-8000-000000000302';
const THIRD_INTENT = '5a1e0000-0000-4000-8000-000000000303';

type Row = Record<string, unknown>;

const FIELDS = {
  full_name: 'Applicant One',
  contact_email: 'applicant.one@example.test',
  qualifications: 'Diploma in Education',
};

const CURRENT_EVIDENCE_DIGEST = applicationEvidenceDigest({
  version: 1,
  fields: FIELDS,
});

function requisition(overrides: Row = {}): Row {
  return {
    id: REQUISITION,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    status: 'published',
    revision: 3,
    reviewer_ids: [REVIEWER],
    conflict_declarations: [] as string[],
    ...overrides,
  };
}

function application(overrides: Row = {}): Row {
  return {
    id: APPLICATION,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    requisition_id: REQUISITION,
    requisition_revision: 3,
    version: 1,
    fields: { ...FIELDS },
    contact_hash: null,
    duplicate_review_flag: false,
    status: 'submitted',
    submitted_by_user_id: REVIEWER,
    submitted_at: new Date('2026-11-10T16:00:00Z'),
    ...overrides,
  };
}

function createStore(
  applications: Row[] = [application()],
  requisitions: Row[] = [requisition()],
  checks: Row[] = [],
) {
  let state = {
    applications,
    requisitions,
    checks,
    decisions: [] as Row[],
    appeals: [] as Row[],
  };
  const matches = (row: Row, where: Row = {}) =>
    Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (value !== null && typeof value === 'object' && 'in' in value) {
        return (value as { in: unknown[] }).in.includes(row[key]);
      }
      return row[key] === value;
    });
  const uniqueError = () =>
    Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });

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
      findMany: async ({ where }: { where: Row }) =>
        state.checks.filter((row) => matches(row, where)),
    },
    recruitment_decisions: {
      findFirst: async ({ where }: { where: Row }) =>
        state.decisions.find((row) => matches(row, where)) ?? null,
      create: async ({ data }: { data: Row }) => {
        const clash = state.decisions.some(
          (row) =>
            (row.tenant_id === data.tenant_id &&
              row.intent_id === data.intent_id) ||
            (row.tenant_id === data.tenant_id &&
              row.organization_id === data.organization_id &&
              row.application_id === data.application_id),
        );
        if (clash) throw uniqueError();
        const row: Row = {
          id: randomUUID(),
          recorded_at: new Date('2026-11-10T16:30:00Z'),
          ...data,
        };
        state.decisions.push(row);
        return row;
      },
    },
    recruitment_appeals: {
      findFirst: async ({ where }: { where: Row }) =>
        state.appeals.find((row) => matches(row, where)) ?? null,
      create: async ({ data }: { data: Row }) => {
        const row: Row = {
          id: randomUUID(),
          recorded_at: new Date('2026-11-10T17:00:00Z'),
          ...data,
        };
        state.appeals.push(row);
        return row;
      },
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
    decisions: () => state.decisions,
    appeals: () => state.appeals,
    tableNames: () => Object.keys(tables),
    applications: () => state.applications,
  };
}

function setup(
  options: {
    applications?: Row[];
    requisitions?: Row[];
    checks?: Row[];
    actorOverrides?: Partial<RequisitionActor>;
  } = {},
) {
  const store = createStore(
    options.applications,
    options.requisitions,
    options.checks,
  );
  // Object.create keeps the real class type; only the methods the service calls are own properties.
  const prisma: PrismaService = Object.assign(
    Object.create(PrismaService.prototype),
    store.tables,
  );
  const audit = { logAwait: jest.fn(async () => undefined) };
  const auditService: AuditService = Object.assign(
    Object.create(AuditService.prototype),
    audit,
  );
  const service = new RecruitmentDecisionsService(prisma, auditService);
  const actor: RequisitionActor = {
    tenantId: TENANT,
    userId: REVIEWER,
    scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
    ...options.actorOverrides,
  };
  const appeals = new RecruitmentAppealsService(prisma, auditService);
  return { service, appeals, store, audit, actor };
}

function decision(
  overrides: Partial<RecordRecruitmentDecisionDto> = {},
): RecordRecruitmentDecisionDto {
  return {
    intent_id: RECORD_INTENT,
    application_version: 1,
    criteria_revision: 3,
    evidence_digest: CURRENT_EVIDENCE_DIGEST,
    outcome: 'proceed',
    reasons: ['Qualifications match essential criterion 2'],
    ...overrides,
  } as RecordRecruitmentDecisionDto;
}

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    return (error as { code?: string }).code ?? 'UNKNOWN';
  }
  throw new Error('expected a refusal');
}

describe('BPA-RECRUITMENT human decisions (FR-016, FR-017)', () => {
  it('FR-016 records one source-linked decision by an authorized, non-conflicted reviewer with one audit row', async () => {
    const { service, store, audit, actor } = setup();

    const recorded = await service.record(actor, APPLICATION, decision());

    expect(recorded.outcome).toBe('proceed');
    expect(recorded.application_version).toBe(1);
    expect(recorded.criteria_revision).toBe(3);
    expect(recorded.reasons).toEqual([
      'Qualifications match essential criterion 2',
    ]);
    expect(store.decisions()).toHaveLength(1);
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
    expect(audit.logAwait.mock.calls[0][0]).toMatchObject({
      action: 'CREATE',
      resourceType: 'recruitment_decision',
      resourceId: recorded.id,
    });
  });

  it('FR-017 refuses a reviewer who is not named on the requisition, and writes nothing', async () => {
    const { service, store, audit, actor } = setup({
      actorOverrides: { userId: OTHER_REVIEWER },
    });

    const code = await codeOf(service.record(actor, APPLICATION, decision()));

    expect(code).toBe('RECRUITMENT.DECISION.NOT_AUTHORIZED');
    expect(store.decisions()).toHaveLength(0);
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-017 refuses a conflicted reviewer even when named on the requisition', async () => {
    const { service, store, actor } = setup({
      requisitions: [
        requisition({
          reviewer_ids: [CONFLICTED],
          conflict_declarations: [CONFLICTED],
        }),
      ],
      actorOverrides: { userId: CONFLICTED },
    });

    const code = await codeOf(service.record(actor, APPLICATION, decision()));

    expect(code).toBe('RECRUITMENT.DECISION.REVIEWER_CONFLICTED');
    expect(store.decisions()).toHaveLength(0);
  });

  it('FR-017 refuses stale evidence (a changed digest) without a decision', async () => {
    const { service, store, actor } = setup();

    const code = await codeOf(
      service.record(
        actor,
        APPLICATION,
        decision({ evidence_digest: 'a'.repeat(64) }),
      ),
    );

    expect(code).toBe('RECRUITMENT.DECISION.STALE_EVIDENCE');
    expect(store.decisions()).toHaveLength(0);
  });

  it('FR-013 refuses a decision on a withdrawn application: processing stops and no decision is written', async () => {
    const { service, store, actor } = setup({
      applications: [application({ status: 'withdrawn' })],
    });

    const code = await codeOf(service.record(actor, APPLICATION, decision()));

    expect(code).toBe('RECRUITMENT.APPLICATION.WITHDRAWN');
    expect(store.decisions()).toHaveLength(0);
  });

  it('FR-006 a decision must quote evidence that includes a usable check, and a disputed check is no longer part of that evidence', async () => {
    const CHECK_ID = 'c4000000-0000-4000-8000-000000000001';
    const check = (disputeState: string): Row => ({
      id: CHECK_ID,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      application_id: APPLICATION,
      basis: 'consent',
      verified_source: true,
      relevance_note: 'Taught the same subject',
      dispute_state: disputeState,
    });
    const withCheck = applicationEvidenceDigest(
      { version: 1, fields: FIELDS },
      [CHECK_ID],
    );

    const usable = setup({ checks: [check('none')] });
    const staleCode = await codeOf(
      usable.service.record(usable.actor, APPLICATION, decision()),
    );
    expect(staleCode).toBe('RECRUITMENT.DECISION.STALE_EVIDENCE');
    const recorded = await usable.service.record(
      usable.actor,
      APPLICATION,
      decision({ evidence_digest: withCheck }),
    );
    expect(recorded.evidence_digest).toBe(withCheck);

    const disputed = setup({ checks: [check('open')] });
    const afterDispute = await disputed.service.record(
      disputed.actor,
      APPLICATION,
      decision(),
    );
    expect(afterDispute.evidence_digest).toBe(CURRENT_EVIDENCE_DIGEST);
    const quotedDisputed = await codeOf(
      setup({ checks: [check('open')] }).service.record(
        disputed.actor,
        APPLICATION,
        decision({ evidence_digest: withCheck, intent_id: THIRD_INTENT }),
      ),
    );
    expect(quotedDisputed).toBe('RECRUITMENT.DECISION.STALE_EVIDENCE');
  });

  it('FR-017 refuses a decision against stale criteria (an older requisition revision)', async () => {
    const { service, store, actor } = setup();

    const code = await codeOf(
      service.record(actor, APPLICATION, decision({ criteria_revision: 2 })),
    );

    expect(code).toBe('RECRUITMENT.DECISION.STALE_EVIDENCE');
    expect(store.decisions()).toHaveLength(0);
  });

  it('FR-015 and FR-016 refuse a decision with no reasons: a missing field never commits one', async () => {
    const { service, store, actor } = setup();

    const code = await codeOf(
      service.record(actor, APPLICATION, decision({ reasons: [] })),
    );

    expect(code).toBe('RECRUITMENT.DECISION.REASONS_REQUIRED');
    expect(store.decisions()).toHaveLength(0);
  });

  it('FR-017 keeps the first decision when a second, different decision is recorded', async () => {
    const { service, store, actor } = setup();
    const first = await service.record(actor, APPLICATION, decision());

    const code = await codeOf(
      service.record(
        actor,
        APPLICATION,
        decision({
          intent_id: SECOND_INTENT,
          outcome: 'decline',
          reasons: ['Different reading of the same evidence'],
        }),
      ),
    );

    expect(code).toBe('RECRUITMENT.DECISION.CONCURRENT');
    expect(store.decisions()).toHaveLength(1);
    expect(store.decisions()[0].id).toBe(first.id);
    expect(store.decisions()[0].outcome).toBe('proceed');
  });

  it('FR-017 replays the same intent to the same decision without a second row', async () => {
    const { service, store, audit, actor } = setup();
    const first = await service.record(actor, APPLICATION, decision());

    const replay = await service.record(actor, APPLICATION, decision());

    expect(replay.id).toBe(first.id);
    expect(store.decisions()).toHaveLength(1);
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
  });

  it('FR-017 refuses an intent reused for a different decision with an intent conflict', async () => {
    const { service, store, actor } = setup();
    await service.record(actor, APPLICATION, decision());

    const code = await codeOf(
      service.record(
        actor,
        APPLICATION,
        decision({ intent_id: RECORD_INTENT, outcome: 'decline' }),
      ),
    );

    expect(code).toBe('RECRUITMENT.INTENT.CONFLICT');
    expect(store.decisions()).toHaveLength(1);
  });

  it('FR-016 answers an application in another school as not found, with no decision', async () => {
    const { service, store, actor } = setup({
      applications: [
        application({
          id: OTHER_SCHOOL_APPLICATION,
          organization_id: SCHOOL_B,
        }),
      ],
      requisitions: [requisition({ organization_id: SCHOOL_B })],
    });

    const code = await codeOf(
      service.record(
        actor,
        OTHER_SCHOOL_APPLICATION,
        decision({ intent_id: THIRD_INTENT }),
      ),
    );

    expect(code).toBe('RESOURCE.NOT_FOUND');
    expect(store.decisions()).toHaveLength(0);
  });
});

describe('RecruitmentDecisionsService race and missing requisition', () => {
  const actor: RequisitionActor = {
    tenantId: TENANT,
    userId: REVIEWER,
    scope: { tenantWide: true, organizationIds: [] },
  };
  const dto = decision({ intent_id: 'idem-test-1' });
  const p2002 = Object.assign(new Error('unique'), { code: 'P2002' });

  it('rethrows a non-unique failure and a unique violation with no winner', async () => {
    const down = new RecruitmentDecisionsService(
      {
        $transaction: jest.fn().mockRejectedValue(new Error('db down')),
      } as never,
      { logAwait: jest.fn() } as never,
    );
    await expect(down.record(actor, APPLICATION, dto)).rejects.toThrow(
      'db down',
    );
    const lost = new RecruitmentDecisionsService(
      {
        $transaction: jest
          .fn()
          .mockRejectedValueOnce(p2002)
          .mockImplementation(function (
            this: unknown,
            work: (tx: unknown) => unknown,
          ) {
            return work(this);
          }),
        recruitment_decisions: { findFirst: jest.fn().mockResolvedValue(null) },
      } as never,
      { logAwait: jest.fn() } as never,
    );
    const error = await lost
      .record(actor, APPLICATION, dto)
      .catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.RECRUITMENT_DECISION_CONCURRENT,
    );
  });

  it('returns the winning decision and refuses a missing requisition', async () => {
    const digest = decisionIntentDigest(APPLICATION, {
      application_version: dto.application_version,
      criteria_revision: dto.criteria_revision,
      evidence_digest: dto.evidence_digest,
      outcome: dto.outcome,
      reasons: dto.reasons,
    });
    const recorded = new Date('2026-11-10T12:00:00.000Z');
    const winner = new RecruitmentDecisionsService(
      {
        $transaction: jest
          .fn()
          .mockRejectedValueOnce(p2002)
          .mockImplementation(function (
            this: unknown,
            work: (tx: unknown) => unknown,
          ) {
            return work(this);
          }),
        recruitment_decisions: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'dec-1',
            application_id: APPLICATION,
            reviewer_user_id: actor.userId,
            application_version: dto.application_version,
            criteria_revision: dto.criteria_revision,
            evidence_digest: dto.evidence_digest,
            outcome: dto.outcome,
            reasons: dto.reasons,
            digest,
            recorded_at: recorded,
          }),
        },
      } as never,
      { logAwait: jest.fn() } as never,
    );
    const out = await winner.record(actor, APPLICATION, dto);
    expect(out.id).toBe('dec-1');
    expect(out.recorded_at).toBe(recorded.toISOString());

    const tx = {
      recruitment_decisions: { findFirst: jest.fn().mockResolvedValue(null) },
      recruitment_applications: {
        findFirst: jest.fn().mockResolvedValue({
          id: APPLICATION,
          organization_id: SCHOOL_A,
          status: 'submitted',
          requisition_id: 'req-1',
        }),
      },
      recruitment_requisitions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const missing = new RecruitmentDecisionsService(
      {
        $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
      } as never,
      { logAwait: jest.fn() } as never,
    );
    const error = await missing
      .record(actor, APPLICATION, dto)
      .catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });
});

describe('BP-RECRUITMENT-HUMAN-DECISION-001 decision proof row (features/feature-32-recruitment.md)', () => {
  it('BP-RECRUITMENT-HUMAN-DECISION-001 FR-015: no decision exists until a human supplies an outcome with reasons, and the stored decision carries no calculated rank, score or recommendation', async () => {
    const { service, store, actor } = setup();

    expect(
      await codeOf(
        service.record(actor, APPLICATION, decision({ reasons: [] })),
      ),
    ).toBe('RECRUITMENT.DECISION.REASONS_REQUIRED');
    expect(store.decisions()).toHaveLength(0);

    const recorded = await service.record(actor, APPLICATION, decision());
    expect(recorded.outcome).toBe('proceed');
    expect(store.decisions()).toHaveLength(1);
    expect(Object.keys(store.decisions()[0]).join(' ')).not.toMatch(
      /rank|score|recommend|fit|auto/i,
    );
    expect(store.decisions()[0].reviewer_user_id).toBe(REVIEWER);
  });
});

describe('BP-RECRUITMENT-HUMAN-DECISION-001 FR-016..FR-018 proof rows (features/feature-32-recruitment.md)', () => {
  it('BP-RECRUITMENT-HUMAN-DECISION-001 FR-016: an authorized, conflict-checked reviewer records one decision bound to the exact application version, criteria revision and evidence digest with source-linked reasons', async () => {
    const { service, store, actor } = setup();

    const recorded = await service.record(actor, APPLICATION, decision());

    expect(store.decisions()).toHaveLength(1);
    expect(store.decisions()[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      application_id: APPLICATION,
      requisition_id: REQUISITION,
      application_version: 1,
      criteria_revision: 3,
      evidence_digest: CURRENT_EVIDENCE_DIGEST,
      reviewer_user_id: REVIEWER,
      outcome: 'proceed',
      reasons: ['Qualifications match essential criterion 2'],
    });
    expect(recorded.evidence_digest).toBe(CURRENT_EVIDENCE_DIGEST);
    // Not named on the requisition, or conflicted: no decision is possible.
    const outsider = setup({ actorOverrides: { userId: OTHER_REVIEWER } });
    expect(
      await codeOf(
        outsider.service.record(outsider.actor, APPLICATION, decision()),
      ),
    ).toBe('RECRUITMENT.DECISION.NOT_AUTHORIZED');
    const conflicted = setup({
      requisitions: [
        requisition({
          reviewer_ids: [CONFLICTED],
          conflict_declarations: [CONFLICTED],
        }),
      ],
      actorOverrides: { userId: CONFLICTED },
    });
    expect(
      await codeOf(
        conflicted.service.record(conflicted.actor, APPLICATION, decision()),
      ),
    ).toBe('RECRUITMENT.DECISION.REVIEWER_CONFLICTED');
    expect(outsider.store.decisions()).toHaveLength(0);
    expect(conflicted.store.decisions()).toHaveLength(0);
  });

  it('BP-RECRUITMENT-HUMAN-DECISION-001 FR-017: stale evidence or criteria, an unauthorized or conflicted reviewer and a conflicting concurrent decision refuse without overwriting the prior record, and replay returns the same result', async () => {
    const { service, store, actor } = setup();
    const first = await service.record(actor, APPLICATION, decision());
    const before = structuredClone(store.decisions());

    expect(
      await codeOf(
        service.record(
          actor,
          APPLICATION,
          decision({
            intent_id: SECOND_INTENT,
            evidence_digest: 'a'.repeat(64),
          }),
        ),
      ),
    ).toBe('RECRUITMENT.DECISION.STALE_EVIDENCE');
    expect(
      await codeOf(
        service.record(
          actor,
          APPLICATION,
          decision({ intent_id: SECOND_INTENT, criteria_revision: 2 }),
        ),
      ),
    ).toBe('RECRUITMENT.DECISION.STALE_EVIDENCE');
    expect(
      await codeOf(
        service.record(
          actor,
          APPLICATION,
          decision({
            intent_id: SECOND_INTENT,
            outcome: 'decline',
            reasons: ['Different reading of the same evidence'],
          }),
        ),
      ),
    ).toBe('RECRUITMENT.DECISION.CONCURRENT');
    expect(
      await codeOf(
        service.record(
          { ...actor, userId: OTHER_REVIEWER },
          APPLICATION,
          decision({ intent_id: THIRD_INTENT }),
        ),
      ),
    ).toBe('RECRUITMENT.DECISION.NOT_AUTHORIZED');
    expect(store.decisions()).toEqual(before);

    const replay = await service.record(actor, APPLICATION, decision());
    expect(replay).toEqual(first);
    expect(store.decisions()).toHaveLength(1);
  });

  it('BP-RECRUITMENT-HUMAN-DECISION-001 FR-018: an appeal or correction retains the original decision and evidence, and recording a decision or appeal touches no offer, employment, grant or notification', async () => {
    const { service, appeals, store, audit, actor } = setup();
    const recorded = await service.record(actor, APPLICATION, decision());
    const originalRow = structuredClone(store.decisions()[0]);

    const appeal = await appeals.record(actor, recorded.id, {
      intent_id: SECOND_INTENT,
      kind: 'appeal',
      statement: 'The evidence omitted my certificate.',
    } as never);
    const correction = await appeals.record(actor, recorded.id, {
      intent_id: THIRD_INTENT,
      kind: 'correction',
      statement: 'My surname is misspelled.',
    } as never);

    expect(appeal).toMatchObject({
      decision_id: recorded.id,
      original_retained: true,
      original_evidence_digest: CURRENT_EVIDENCE_DIGEST,
      original_outcome: 'proceed',
    });
    expect(correction.kind).toBe('correction');
    expect(store.decisions()).toEqual([originalRow]);
    expect(store.appeals()).toHaveLength(2);
    // The only writes are decision/appeal audit rows: no offer, conversion, grant or notice.
    expect(
      audit.logAwait.mock.calls.map(
        (call) =>
          (call as unknown as [{ resourceType: string }])[0].resourceType,
      ),
    ).toEqual([
      'recruitment_decision',
      'recruitment_appeal',
      'recruitment_appeal',
    ]);
    expect(
      store
        .tableNames()
        .filter((name) => /offer|employ|grant|notif/i.test(name)),
    ).toEqual([]);
  });
});
