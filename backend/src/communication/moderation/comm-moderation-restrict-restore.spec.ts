import { CommModerationService } from './comm-moderation.service';
import { CommModerationDecisionsController } from './comm-moderation-decisions.controller';
import { findActiveModerationRestriction } from './comm-moderation-restrict.helper';
import {
  DenyAllCommCapabilityGrants,
  type CommCapabilityRequest,
} from '../outbox/comm-capability-grants';
import {
  atCaseSchool,
  withCaseSchool,
} from './comm-moderation-school.spec-helper';

/**
 * features/feature-09 FR-010 (BP-COMMS-MODERATION-RESTRICT-AC-001), FR-009
 * (BP-COMMS-MODERATION-RESTORE-AC-001) and US-09.2. A restriction is a separate step on a
 * violation decision behind its own current capability, refused to the reporter and to
 * a triage actor, and refused when authority changes before the effect. A restoration
 * follows only a successful appeal, rechecks every remedy against current data, records
 * revoked access as not restored and never recreates it, and leaves every earlier step
 * intact.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const REPORT = '22222222-2222-4222-8222-222222222222';
const REPORTER = '33333333-3333-4333-8333-333333333333';
const SENDER = '44444444-4444-4444-8444-444444444444';
const TRIAGER = '55555555-5555-4555-8555-555555555555';
const DECIDER = '66666666-6666-4666-8666-666666666666';
const REVIEWER = '77777777-7777-4777-8777-777777777777';
const MESSAGE = '88888888-8888-4888-8888-888888888888';
const CONVO = '99999999-9999-4999-8999-999999999999';
const RESTRICTOR = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
const RESTORER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
const MEMBER_OK = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
const MEMBER_LEFT = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2';
const MEMBER_BLOCKED = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3';
const GUARDIAN_USER = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc4';
const FILE_LIVE = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1';
const FILE_DELETED = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd2';
const FILE_OTHER = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd3';
const LINK_ENDED = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1';
const GUARDIAN = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2';
const INTENT = (i: number) =>
  `aaaaaaaa-aaaa-4aaa-8aaa-${String(i).padStart(12, '0')}`;

type Row = Record<string, unknown>;

/** Minimal Prisma `where` matcher: equality, null, `in`, `gt`, `lte` and `OR`. */
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Row[]).some((w) => matches(row, w));
    if (cond === null) return row[key] === null || row[key] === undefined;
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as Row;
      if ('in' in c) return (c.in as unknown[]).includes(row[key]);
      if ('gt' in c) return (row[key] as Date) > (c.gt as Date);
      if ('lte' in c) return (row[key] as Date) <= (c.lte as Date);
    }
    return row[key] === cond;
  });
}

function table(rows: Row[], idPrefix: string) {
  return {
    rows,
    findFirst: jest.fn(
      async (a: { where: Row }) =>
        rows.find((r) => matches(r, a.where)) ?? null,
    ),
    findMany: jest.fn(async (a: { where: Row; orderBy?: Row }) => {
      const out = rows.filter((r) => matches(r, a.where));
      const key = a.orderBy ? Object.keys(a.orderBy)[0] : null;
      return key
        ? out.sort((x, y) => (x[key] as number) - (y[key] as number))
        : out;
    }),
    create: jest.fn(async (a: { data: Row }) => {
      const row = {
        id: `${idPrefix}-${rows.length + 1}`,
        created_at: new Date(),
        ...a.data,
      };
      rows.push(row);
      return row;
    }),
    createMany: jest.fn(async (a: { data: Row[] }) => {
      for (const d of a.data) {
        rows.push({ id: `${idPrefix}-${rows.length + 1}`, ...d });
      }
      return { count: a.data.length };
    }),
  };
}

/** Read-only table: exposes no write method, so any write attempt fails the test. */
function readOnly(rows: Row[]) {
  return {
    findFirst: jest.fn(
      async (a: { where: Row }) =>
        rows.find((r) => matches(r, a.where)) ?? null,
    ),
    findMany: jest.fn(async (a: { where: Row }) =>
      rows.filter((r) => matches(r, a.where)),
    ),
  };
}

function harness(
  grantTo: (req: CommCapabilityRequest) => boolean = () => true,
) {
  const report = {
    id: REPORT,
    tenant_id: TENANT,
    conversation_id: CONVO,
    message_id: MESSAGE,
    purpose: 'abuse',
    reason_code: 'harassment',
    evidence_digest: 'd'.repeat(64),
    reporter_id: REPORTER,
    status: 'open',
  };
  const participant = (user_id: string, left_at: Date | null) => ({
    tenant_id: TENANT,
    conversation_id: CONVO,
    user_id,
    left_at,
  });
  const steps = table([], 'step');
  const restrictions = table([], 'restriction');
  const remedies = table([], 'remedy');
  const audit = table([], 'audit');
  const participants = [
    participant(SENDER, null),
    participant(MEMBER_OK, null),
    participant(MEMBER_LEFT, new Date('2026-11-01T00:00:00Z')),
    participant(MEMBER_BLOCKED, null),
    participant(GUARDIAN_USER, null),
  ];
  const prisma = {
    comm_message_reports: readOnly([report]),
    conversation_messages: readOnly([
      {
        id: MESSAGE,
        tenant_id: TENANT,
        sender_id: SENDER,
        attachments: [{ fileId: FILE_LIVE }, { fileId: FILE_DELETED }],
      },
    ]),
    conversation_participants: readOnly(participants),
    comm_user_blocks: readOnly([
      {
        tenant_id: TENANT,
        blocker_id: MEMBER_BLOCKED,
        blockee_id: SENDER,
        state: 'active',
        id: 'block-1',
      },
    ]),
    comm_recipient_relationships: readOnly([
      {
        id: LINK_ENDED,
        tenant_id: TENANT,
        person_ref: GUARDIAN,
        purpose: 'guardian_messaging',
        state: 'revoked',
        effective_from: new Date('2026-01-01T00:00:00Z'),
        effective_to: new Date('2026-11-02T00:00:00Z'),
      },
    ]),
    guardians: readOnly([
      { id: GUARDIAN, tenant_id: TENANT, user_id: GUARDIAN_USER },
    ]),
    file_records: readOnly([
      { id: FILE_LIVE, tenant_id: TENANT, deleted_at: null },
      { id: FILE_DELETED, tenant_id: TENANT, deleted_at: new Date() },
    ]),
    comm_moderation_steps: steps,
    comm_moderation_restrictions: restrictions,
    comm_moderation_remedies: remedies,
    audit_logs: audit,
    $queryRaw: jest.fn(async () => []),
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn(prisma),
    ),
  };
  const grantCalls: CommCapabilityRequest[] = [];
  const grants = {
    isGranted: jest.fn(async (req: CommCapabilityRequest) => {
      grantCalls.push(req);
      return grantTo(req);
    }),
  };
  const service = new CommModerationService(
    withCaseSchool(prisma) as never,
    atCaseSchool(grants),
  );
  return {
    prisma,
    report,
    participants,
    steps: steps.rows,
    restrictions: restrictions.rows,
    remedies: remedies.rows,
    audit: audit.rows,
    grantCalls,
    service,
    decisionId: () =>
      steps.rows.find((s) => s.kind === 'DECISION')?.id as string,
  };
}

const reasoned = (i: number, outcome?: string) => ({
  intent_id: INTENT(i),
  reasons: 'Reviewed the case',
  ...(outcome ? { outcome } : {}),
});

const restrictDto = (i: number, extra: Row = {}) => ({
  intent_id: INTENT(i),
  reasons: 'Repeated harassment in the class group',
  scope: 'conversation_send',
  duration_hours: 72,
  conditions: 'No messages to this group for the duration',
  notice: 'You cannot post in this group for 72 hours. You may appeal.',
  ...extra,
});

async function decided(h: ReturnType<typeof harness>) {
  await h.service.triage(
    TENANT,
    TRIAGER,
    REPORT,
    reasoned(1, 'accept') as never,
  );
  await h.service.decide(
    TENANT,
    DECIDER,
    REPORT,
    reasoned(2, 'violation') as never,
  );
  return h.decisionId();
}

async function appealUpheld(h: ReturnType<typeof harness>, outcome = 'upheld') {
  const decision = await decided(h);
  await h.service.restrict(
    TENANT,
    RESTRICTOR,
    decision,
    restrictDto(3) as never,
  );
  await h.service.appeal(TENANT, SENDER, REPORT, reasoned(4) as never);
  await h.service.resolveAppeal(
    TENANT,
    REVIEWER,
    REPORT,
    reasoned(5, outcome) as never,
  );
  return decision;
}

describe('FR-010', () => {
  it('refuses the reporter and the author of the reported message as restrictor', async () => {
    const h = harness();
    const decision = await decided(h);
    await expect(
      h.service.restrict(TENANT, REPORTER, decision, restrictDto(3) as never),
    ).rejects.toThrow('MODERATION_ACTOR_CONFLICTED');
    await expect(
      h.service.restrict(TENANT, SENDER, decision, restrictDto(3) as never),
    ).rejects.toThrow('MODERATION_ACTOR_CONFLICTED');
    expect(h.restrictions).toHaveLength(0);
  });

  it('refuses a triage actor of the case even when the restrict capability is granted', async () => {
    const h = harness();
    const decision = await decided(h);
    await expect(
      h.service.restrict(TENANT, TRIAGER, decision, restrictDto(3) as never),
    ).rejects.toThrow('MODERATION_TRIAGE_ACTOR_CANNOT_RESTRICT');
    expect(h.steps.map((s) => s.kind)).toEqual(['TRIAGE', 'DECISION']);
  });

  it('needs the distinct restrict capability; the default grant source denies it', async () => {
    const h = harness(
      (r) => r.capability !== 'communication.moderation.restrict',
    );
    const decision = await decided(h);
    await expect(
      h.service.restrict(TENANT, RESTRICTOR, decision, restrictDto(3) as never),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
    const denyAll = new CommModerationService(
      h.prisma as never,
      new DenyAllCommCapabilityGrants(),
    );
    await expect(
      denyAll.restrict(TENANT, RESTRICTOR, decision, restrictDto(3) as never),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
    expect(h.restrictions).toHaveLength(0);
  });

  it('refuses the effect when authority changes between admission and the effect', async () => {
    let restrictAsks = 0;
    const h = harness((r) => {
      if (r.capability !== 'communication.moderation.restrict') return true;
      restrictAsks += 1;
      return restrictAsks === 1; // granted on admission, withdrawn at the effect
    });
    const decision = await decided(h);
    const auditBefore = h.audit.length;
    await expect(
      h.service.restrict(TENANT, RESTRICTOR, decision, restrictDto(3) as never),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
    expect(restrictAsks).toBe(2);
    expect(h.steps.map((s) => s.kind)).toEqual(['TRIAGE', 'DECISION']);
    expect(h.restrictions).toHaveLength(0);
    expect(h.audit).toHaveLength(auditBefore);
  });

  it('retains scope, reason, duration, conditions, notice and appeal, and lets the restricted party appeal', async () => {
    const h = harness();
    const decision = await decided(h);
    const out = await h.service.restrict(
      TENANT,
      RESTRICTOR,
      decision,
      restrictDto(3) as never,
    );
    expect(out.step).toMatchObject({
      seq: 3,
      kind: 'RESTRICTION',
      outcome: 'conversation_send',
      reasons: 'Repeated harassment in the class group',
    });
    expect(out.restriction).toMatchObject({
      scope: 'conversation_send',
      conditions: 'No messages to this group for the duration',
      notice: 'You cannot post in this group for 72 hours. You may appeal.',
      appeal_available: true,
    });
    expect(
      out.restriction.expires_at.getTime() -
        out.restriction.starts_at.getTime(),
    ).toBe(72 * 3_600_000);
    expect(h.restrictions[0]).toMatchObject({
      tenant_id: TENANT,
      subject_id: SENDER,
      decision_step_id: decision,
      conversation_id: CONVO,
      message_id: MESSAGE,
    });
    expect(h.audit[h.audit.length - 1]).toMatchObject({
      resource_type: 'comm_moderation_step',
      changes: expect.objectContaining({ kind: 'RESTRICTION' }),
    });
    await expect(
      h.service.appeal(TENANT, SENDER, REPORT, reasoned(4) as never),
    ).resolves.toMatchObject({ kind: 'APPEAL', seq: 4 });
  });

  it('applies only after a violation decision, addressed by that decision', async () => {
    const h = harness();
    await h.service.triage(
      TENANT,
      TRIAGER,
      REPORT,
      reasoned(1, 'accept') as never,
    );
    const triageId = h.steps[0].id as string;
    await expect(
      h.service.restrict(TENANT, RESTRICTOR, triageId, restrictDto(3) as never),
    ).rejects.toThrow('MODERATION_DECISION_UNAVAILABLE');
    await h.service.decide(
      TENANT,
      DECIDER,
      REPORT,
      reasoned(2, 'no_violation') as never,
    );
    await expect(
      h.service.restrict(
        TENANT,
        RESTRICTOR,
        h.decisionId(),
        restrictDto(3) as never,
      ),
    ).rejects.toThrow('MODERATION_STEP_NOT_ALLOWED');
    await expect(
      h.service.restrict(
        '00000000-0000-4000-8000-000000000000',
        RESTRICTOR,
        h.decisionId(),
        restrictDto(3) as never,
      ),
    ).rejects.toThrow('MODERATION_DECISION_UNAVAILABLE');
  });

  it('replays the same intent and refuses a reused intent with different terms', async () => {
    const h = harness();
    const decision = await decided(h);
    const first = await h.service.restrict(
      TENANT,
      RESTRICTOR,
      decision,
      restrictDto(3) as never,
    );
    const again = await h.service.restrict(
      TENANT,
      RESTRICTOR,
      decision,
      restrictDto(3) as never,
    );
    expect(again).toEqual(first);
    expect(h.restrictions).toHaveLength(1);
    await expect(
      h.service.restrict(
        TENANT,
        RESTRICTOR,
        decision,
        restrictDto(3, { duration_hours: 24 }) as never,
      ),
    ).rejects.toThrow('MODERATION_INTENT_REUSED');
  });
});

describe('FR-009', () => {
  it('needs the distinct restore capability, asked on admission and again at the effect', async () => {
    let restoreAsks = 0;
    const h = harness((r) => {
      if (r.capability !== 'communication.moderation.restore') return true;
      restoreAsks += 1;
      return restoreAsks === 1;
    });
    const decision = await appealUpheld(h);
    await expect(
      h.service.restore(TENANT, RESTORER, decision, {
        ...reasoned(6),
        remedies: [{ kind: 'message_visibility', target_ref: MEMBER_OK }],
      } as never),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
    expect(restoreAsks).toBe(2);
    expect(h.remedies).toHaveLength(0);
    expect(h.steps.map((s) => s.kind)).not.toContain('RESTORATION');
  });

  it('follows only a successful appeal', async () => {
    const h = harness();
    const decision = await appealUpheld(h, 'overturned');
    await expect(
      h.service.restore(TENANT, RESTORER, decision, {
        ...reasoned(6),
        remedies: [{ kind: 'message_visibility', target_ref: MEMBER_OK }],
      } as never),
    ).rejects.toThrow('MODERATION_APPEAL_NOT_SUCCESSFUL');

    const early = harness();
    const d2 = await decided(early);
    await expect(
      early.service.restore(TENANT, RESTORER, d2, {
        ...reasoned(6),
        remedies: [{ kind: 'message_visibility', target_ref: MEMBER_OK }],
      } as never),
    ).rejects.toThrow('MODERATION_STEP_NOT_ALLOWED');
  });

  it('FR-009 refuses a target that is not in the case list and writes nothing', async () => {
    const h = harness();
    const decision = await appealUpheld(h);
    await expect(
      h.service.restore(TENANT, RESTORER, decision, {
        ...reasoned(6),
        remedies: [{ kind: 'file_access', target_ref: FILE_OTHER }],
      } as never),
    ).rejects.toMatchObject({
      message: 'MODERATION_REMEDY_TARGET_UNKNOWN',
      provenNoEffect: true,
    });
    expect(h.remedies).toHaveLength(0);
    expect(h.steps.map((x) => x.kind)).not.toContain('RESTORATION');
  });

  it('rechecks every remedy, records revoked access as not restored and writes no access row', async () => {
    const h = harness();
    const decision = await appealUpheld(h);
    const out = await h.service.restore(TENANT, RESTORER, decision, {
      ...reasoned(6),
      remedies: [
        { kind: 'message_visibility', target_ref: MEMBER_OK },
        { kind: 'message_visibility', target_ref: MEMBER_LEFT },
        { kind: 'message_visibility', target_ref: MEMBER_BLOCKED },
        { kind: 'participant_access', target_ref: SENDER },
        { kind: 'file_access', target_ref: FILE_LIVE },
        { kind: 'file_access', target_ref: FILE_DELETED },
        {
          kind: 'recipient_relationship',
          target_ref: LINK_ENDED,
          purpose: 'guardian_messaging',
        },
      ],
    } as never);

    expect(out.step).toMatchObject({ kind: 'RESTORATION', seq: 6 });
    expect(out.remedies.map((r) => [r.target_ref, r.result])).toEqual([
      [MEMBER_OK, 'restored'],
      [MEMBER_LEFT, 'not_restored_access_revoked'],
      [MEMBER_BLOCKED, 'not_restored_access_revoked'],
      [SENDER, 'restored'],
      [FILE_LIVE, 'restored'],
      [FILE_DELETED, 'not_restored_access_revoked'],
      [LINK_ENDED, 'not_restored_access_revoked'],
    ]);
    expect(h.remedies).toHaveLength(7);
    // Revoked access is never recreated: the participant who left is still gone, and
    // the access tables expose no write method that could have been called.
    expect(
      h.participants.find((p) => p.user_id === MEMBER_LEFT)?.left_at,
    ).not.toBeNull();
    for (const t of [
      h.prisma.conversation_participants,
      h.prisma.comm_user_blocks,
      h.prisma.comm_recipient_relationships,
      h.prisma.file_records,
    ]) {
      expect(Object.keys(t)).toEqual(['findFirst', 'findMany']);
    }
  });

  it('preserves the original evidence and decisions and lifts the restriction', async () => {
    const h = harness();
    const decision = await appealUpheld(h);
    const before = h.steps.map((s) => ({ ...s }));
    const restrictionBefore = { ...h.restrictions[0] };
    await h.service.restore(TENANT, RESTORER, decision, {
      ...reasoned(6),
      remedies: [{ kind: 'participant_access', target_ref: SENDER }],
    } as never);
    expect(h.steps.slice(0, before.length)).toEqual(before);
    expect(h.restrictions).toEqual([restrictionBefore]);
    expect(h.report.status).toBe('open');
    expect(h.report.evidence_digest).toBe('d'.repeat(64));
    await expect(
      findActiveModerationRestriction(
        h.prisma as never,
        TENANT,
        REPORT,
        new Date(),
      ),
    ).resolves.toBeNull();
  });

  it('refuses duplicate remedies and a conflicted restorer', async () => {
    const h = harness();
    const decision = await appealUpheld(h);
    await expect(
      h.service.restore(TENANT, RESTORER, decision, {
        ...reasoned(6),
        remedies: [
          { kind: 'file_access', target_ref: FILE_LIVE },
          { kind: 'file_access', target_ref: FILE_LIVE },
        ],
      } as never),
    ).rejects.toThrow('MODERATION_REMEDY_DUPLICATE');
    await expect(
      h.service.restore(TENANT, SENDER, decision, {
        ...reasoned(7),
        remedies: [{ kind: 'participant_access', target_ref: SENDER }],
      } as never),
    ).rejects.toThrow('MODERATION_ACTOR_CONFLICTED');
  });

  it('replays a restoration intent with the same recorded remedies', async () => {
    const h = harness();
    const decision = await appealUpheld(h);
    const dto = {
      ...reasoned(6),
      remedies: [
        { kind: 'message_visibility', target_ref: MEMBER_LEFT },
        { kind: 'file_access', target_ref: FILE_LIVE },
      ],
    };
    const first = await h.service.restore(
      TENANT,
      RESTORER,
      decision,
      dto as never,
    );
    const again = await h.service.restore(
      TENANT,
      RESTORER,
      decision,
      dto as never,
    );
    expect(again.remedies.map((r) => r.result)).toEqual(
      first.remedies.map((r) => r.result),
    );
    expect(h.remedies).toHaveLength(2);
  });
});

describe('US-09.2', () => {
  it('denies a triage actor restricting, denies the original decider hearing the appeal, and restores without recreating revoked access', async () => {
    const h = harness();
    const decision = await decided(h);

    // As a triage actor try to restrict content: denied.
    await expect(
      h.service.restrict(TENANT, TRIAGER, decision, restrictDto(3) as never),
    ).rejects.toThrow('MODERATION_TRIAGE_ACTOR_CANNOT_RESTRICT');
    await h.service.restrict(
      TENANT,
      RESTRICTOR,
      decision,
      restrictDto(4) as never,
    );
    await h.service.appeal(TENANT, SENDER, REPORT, reasoned(5) as never);

    // As the original decider try to hear the appeal: denied.
    await expect(
      h.service.resolveAppeal(
        TENANT,
        DECIDER,
        REPORT,
        reasoned(6, 'upheld') as never,
      ),
    ).rejects.toThrow('MODERATION_REVIEWER_NOT_INDEPENDENT');
    await h.service.resolveAppeal(
      TENANT,
      REVIEWER,
      REPORT,
      reasoned(7, 'upheld') as never,
    );

    // Uphold the appeal; revoked participant and file access is rechecked, not recreated.
    const out = await h.service.restore(TENANT, RESTORER, decision, {
      ...reasoned(8),
      remedies: [
        { kind: 'message_visibility', target_ref: MEMBER_LEFT },
        { kind: 'file_access', target_ref: FILE_DELETED },
      ],
    } as never);
    expect(out.remedies.map((r) => r.result)).toEqual([
      'not_restored_access_revoked',
      'not_restored_access_revoked',
    ]);
    expect(h.steps.map((s) => s.kind)).toEqual([
      'TRIAGE',
      'DECISION',
      'RESTRICTION',
      'APPEAL',
      'OUTCOME',
      'RESTORATION',
    ]);
    expect((await h.service.view(TENANT, REVIEWER, REPORT)).state).toBe(
      'restored',
    );
  });

  it('routes take the actor from the session, never from the body', async () => {
    const service = {
      restrict: jest.fn(async () => ({})),
      restore: jest.fn(async () => ({})),
    };
    const controller = new CommModerationDecisionsController(service as never);
    const req = { user: { sub: RESTRICTOR, tenant_id: TENANT } };
    const decision = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
    await controller.restrict(
      decision,
      { ...restrictDto(1), actor_id: SENDER } as never,
      req as never,
    );
    await controller.restore(
      decision,
      { ...reasoned(2), remedies: [], actor_id: SENDER } as never,
      req as never,
    );
    expect(service.restrict).toHaveBeenCalledWith(
      TENANT,
      RESTRICTOR,
      decision,
      expect.anything(),
      undefined,
      null,
    );
    expect(service.restore).toHaveBeenCalledWith(
      TENANT,
      RESTRICTOR,
      decision,
      expect.anything(),
      undefined,
      null,
    );
  });
});

describe('feature-09 moderation acceptance scenarios', () => {
  it('BP-COMMS-MODERATE-AC-001 FR-007: a report, category or inference cannot restrict; the decider sees minimum evidence and the decision is versioned', async () => {
    const h = harness();
    // A report (with its category) exists but no step: nothing can be restricted.
    const missing = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
    await expect(
      h.service.restrict(TENANT, RESTRICTOR, missing, restrictDto(1) as never),
    ).rejects.toThrow('MODERATION_DECISION_UNAVAILABLE');
    // A triage step (the nearest thing to a model/category inference) is not a decision.
    await h.service.triage(
      TENANT,
      TRIAGER,
      REPORT,
      reasoned(2, 'accept') as never,
    );
    const triageId = h.steps[0].id as string;
    await expect(
      h.service.restrict(TENANT, RESTRICTOR, triageId, restrictDto(3) as never),
    ).rejects.toThrow('MODERATION_DECISION_UNAVAILABLE');
    expect(h.restrictions).toHaveLength(0);
    expect(h.steps.map((s) => s.kind)).toEqual(['TRIAGE']);

    // The authorized reviewer sees minimum evidence and records a versioned decision.
    const view = await h.service.view(TENANT, DECIDER, REPORT);
    expect(view).toMatchObject({
      reason_code: 'harassment',
      evidence_digest: 'd'.repeat(64),
    });
    expect(JSON.stringify(view)).not.toContain(REPORTER);
    expect(JSON.stringify(view)).not.toContain(SENDER);
    const viewJson = JSON.stringify(view);
    expect(viewJson).not.toContain('actor_id');
    expect(viewJson).not.toContain('reporter_id');
    const decision = await h.service.decide(
      TENANT,
      DECIDER,
      REPORT,
      reasoned(4, 'violation') as never,
    );
    expect(decision).toMatchObject({
      seq: 2,
      kind: 'DECISION',
      outcome: 'violation',
    });
    // Notice, appeal and restoration then follow under policy.
    await h.service.restrict(
      TENANT,
      RESTRICTOR,
      h.decisionId(),
      restrictDto(5) as never,
    );
    // State gate: a second restriction on the already restricted case is refused.
    await expect(
      h.service.restrict(
        TENANT,
        RESTRICTOR,
        h.decisionId(),
        restrictDto(7) as never,
      ),
    ).rejects.toThrow('MODERATION_STEP_NOT_ALLOWED');
    await expect(
      h.service.appeal(TENANT, SENDER, REPORT, reasoned(6) as never),
    ).resolves.toMatchObject({ kind: 'APPEAL', seq: 4 });
  });

  it('BP-COMMS-MODERATION-TRIAGE-AC-001 FR-011: triage makes no finding, cannot restrict or resolve an appeal, and a conflicted actor cannot view', async () => {
    const triageOnly = harness(
      (r) => r.capability === 'communication.moderation.triage',
    );
    const before = { ...triageOnly.report };
    await triageOnly.service.triage(
      TENANT,
      TRIAGER,
      REPORT,
      reasoned(1, 'accept') as never,
    );
    expect(triageOnly.report).toEqual(before);
    await expect(
      triageOnly.service.restrict(
        TENANT,
        TRIAGER,
        triageOnly.steps[0].id as string,
        restrictDto(2) as never,
      ),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
    await expect(
      triageOnly.service.resolveAppeal(
        TENANT,
        TRIAGER,
        REPORT,
        reasoned(3, 'upheld') as never,
      ),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
    // State gate: a second triage on the already triaged case is refused.
    await expect(
      triageOnly.service.triage(
        TENANT,
        TRIAGER,
        REPORT,
        reasoned(4, 'accept') as never,
      ),
    ).rejects.toThrow('MODERATION_STEP_NOT_ALLOWED');
    expect(triageOnly.steps.map((s) => s.kind)).toEqual(['TRIAGE']);
    expect(triageOnly.restrictions).toHaveLength(0);
    const full = harness();
    await expect(full.service.view(TENANT, REPORTER, REPORT)).rejects.toThrow(
      'MODERATION_ACTOR_CONFLICTED',
    );
  });

  it('BP-COMMS-MODERATION-RESTRICT-AC-001 FR-010: reporter and triage actor cannot restrict; terms are retained; changed authority refuses the effect', async () => {
    let restrictRevoked = false;
    const h = harness(
      (r) =>
        r.capability !== 'communication.moderation.restrict' ||
        !restrictRevoked,
    );
    const decision = await decided(h);
    await expect(
      h.service.restrict(TENANT, REPORTER, decision, restrictDto(3) as never),
    ).rejects.toThrow('MODERATION_ACTOR_CONFLICTED');
    await expect(
      h.service.restrict(TENANT, TRIAGER, decision, restrictDto(3) as never),
    ).rejects.toThrow('MODERATION_TRIAGE_ACTOR_CANNOT_RESTRICT');
    expect(h.restrictions).toHaveLength(0);
    const ok = await h.service.restrict(
      TENANT,
      RESTRICTOR,
      decision,
      restrictDto(3) as never,
    );
    expect(ok.restriction).toMatchObject({
      scope: 'conversation_send',
      conditions: 'No messages to this group for the duration',
      appeal_available: true,
    });
    expect(h.restrictions[0]).toMatchObject({ tenant_id: TENANT });
    restrictRevoked = true; // authority changes before the next effect
    await expect(
      h.service.restrict(
        TENANT,
        RESTRICTOR,
        decision,
        restrictDto(4, { scope: 'message' }) as never,
      ),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
  });

  it('BP-COMMS-MODERATION-APPEAL-AC-001 FR-008: the challenged decider cannot review its own appeal; an independent reviewer records a new step and evidence survives', async () => {
    const h = harness();
    const decision = await decided(h);
    await h.service.appeal(TENANT, SENDER, REPORT, reasoned(3) as never);
    const decisionRow = { ...h.steps.find((s) => s.id === decision) };
    await expect(
      h.service.resolveAppeal(
        TENANT,
        DECIDER,
        REPORT,
        reasoned(4, 'upheld') as never,
      ),
    ).rejects.toThrow('MODERATION_REVIEWER_NOT_INDEPENDENT');
    const outcome = await h.service.resolveAppeal(
      TENANT,
      REVIEWER,
      REPORT,
      reasoned(5, 'upheld') as never,
    );
    expect(outcome).toMatchObject({
      kind: 'OUTCOME',
      outcome: 'upheld',
      reasons: 'Reviewed the case',
    });
    expect(h.steps.find((s) => s.id === decision)).toEqual(decisionRow);
    expect(h.report.evidence_digest).toBe('d'.repeat(64));
    expect(h.steps.map((s) => s.kind)).toEqual([
      'TRIAGE',
      'DECISION',
      'APPEAL',
      'OUTCOME',
    ]);
  });

  it('BP-COMMS-MODERATION-RESTORE-AC-001 FR-009: a successful appeal does not recreate revoked participant or file access and keeps the original decisions', async () => {
    const h = harness();
    const decision = await appealUpheld(h);
    const stepsBefore = h.steps.map((s) => ({ ...s }));
    const out = await h.service.restore(TENANT, RESTORER, decision, {
      ...reasoned(6),
      remedies: [
        { kind: 'message_visibility', target_ref: MEMBER_LEFT },
        { kind: 'file_access', target_ref: FILE_DELETED },
        { kind: 'file_access', target_ref: FILE_LIVE },
      ],
    } as never);
    expect(out.remedies.map((r) => r.result)).toEqual([
      'not_restored_access_revoked',
      'not_restored_access_revoked',
      'restored',
    ]);
    expect(
      h.participants.find((p) => p.user_id === MEMBER_LEFT)?.left_at,
    ).not.toBeNull();
    expect(h.steps.slice(0, stepsBefore.length)).toEqual(stepsBefore);
    expect(h.remedies).toHaveLength(3);
  });
});
