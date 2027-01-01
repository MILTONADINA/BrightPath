import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { CommModerationService } from './comm-moderation.service';
import { CommModerationController } from './comm-moderation.controller';
import {
  DenyAllCommCapabilityGrants,
  type CommCapabilityGrantSource,
  type CommCapabilityRequest,
} from '../outbox/comm-capability-grants';
import {
  atCaseSchool,
  withCaseSchool,
} from './comm-moderation-school.spec-helper';

/**
 * features/feature-09 FR-011 (BP-COMMS-MODERATION-TRIAGE-AC-001), FR-007
 * (BP-COMMS-MODERATE-AC-001) and FR-008 (BP-COMMS-MODERATION-APPEAL-AC-001). A report is not a finding; triage, decision, appeal and outcome
 * are separate append-only steps, each behind its own capability, with a conflict check;
 * an appeal is resolved by a reviewer who is not the deciding actor, and the original
 * report and decision survive it.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const REPORT = '22222222-2222-4222-8222-222222222222';
const REPORTER = '33333333-3333-4333-8333-333333333333';
const SENDER = '44444444-4444-4444-8444-444444444444';
const TRIAGER = '55555555-5555-4555-8555-555555555555';
const DECIDER = '66666666-6666-4666-8666-666666666666';
const REVIEWER = '77777777-7777-4777-8777-777777777777';
const MESSAGE = '88888888-8888-4888-8888-888888888888';
const INTENTS = Array.from(
  { length: 9 },
  (_, i) => `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa0${i}`,
);

type Row = Record<string, unknown>;

function harness(
  grantTo: (req: CommCapabilityRequest) => boolean = () => true,
) {
  const steps: Row[] = [];
  const audit: Row[] = [];
  const report = {
    id: REPORT,
    tenant_id: TENANT,
    purpose: 'abuse',
    reason_code: 'harassment',
    evidence_digest: 'd'.repeat(64),
    reporter_id: REPORTER,
    message_id: MESSAGE,
    conversation_id: 'conversation-1',
    status: 'open',
  };
  let raceOnCreate = false;
  const prisma = {
    comm_message_reports: {
      findFirst: jest.fn(async (args: { where: Row }) =>
        args.where.id === REPORT && args.where.tenant_id === TENANT
          ? report
          : null,
      ),
    },
    conversation_messages: {
      findFirst: jest.fn(async (args: { where: Row }) =>
        args.where.id === MESSAGE && args.where.tenant_id === TENANT
          ? { sender_id: SENDER }
          : null,
      ),
    },
    comm_moderation_steps: {
      findFirst: jest.fn(
        async (args: { where: Row }) =>
          steps.find(
            (s) =>
              s.tenant_id === args.where.tenant_id &&
              s.intent_id === args.where.intent_id,
          ) ?? null,
      ),
      findMany: jest.fn(async (args: { where: Row }) =>
        steps
          .filter(
            (s) =>
              s.report_id === args.where.report_id &&
              s.tenant_id === args.where.tenant_id,
          )
          .sort((a, b) => (a.seq as number) - (b.seq as number)),
      ),
      create: jest.fn(async (args: { data: Row }) => {
        if (raceOnCreate)
          throw Object.assign(new Error('unique'), { code: 'P2002' });
        const row = {
          id: `step-${steps.length + 1}`,
          created_at: new Date(),
          ...args.data,
        };
        steps.push(row);
        return row;
      }),
    },
    audit_logs: {
      create: jest.fn(async (args: { data: Row }) => {
        audit.push(args.data);
        return args.data;
      }),
    },
    $queryRaw: jest.fn(async () => []),
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn(prisma),
    ),
  };
  const grants: CommCapabilityGrantSource = {
    isGranted: async (req) => grantTo(req),
  };
  return {
    prisma,
    steps,
    audit,
    report,
    race: () => {
      raceOnCreate = true;
    },
    service: new CommModerationService(
      withCaseSchool(prisma) as never,
      atCaseSchool(grants),
    ),
  };
}

const reasoned = (i: number, outcome?: string) => ({
  intent_id: INTENTS[i],
  reasons: 'Reviewed the report',
  ...(outcome ? { outcome } : {}),
});

describe('FR-011 triage is a separate conflict-checked capability that makes no finding', () => {
  it('records a triage step and leaves the report and message untouched', async () => {
    const { service, steps, report, prisma } = harness();
    const before = { ...report };
    const result = await service.triage(
      TENANT,
      TRIAGER,
      REPORT,
      reasoned(0, 'accept') as never,
    );

    expect(result).toMatchObject({ seq: 1, kind: 'TRIAGE', outcome: 'accept' });
    expect(steps[0]).toMatchObject({
      capability: 'communication.moderation.triage',
      actor_id: TRIAGER,
    });
    expect(report).toEqual(before);
    expect(
      (prisma as { comm_message_reports: Record<string, unknown> })
        .comm_message_reports,
    ).not.toHaveProperty('update');
  });

  it('refuses without the triage capability, writing nothing, and by default (no grant source)', async () => {
    const { prisma, steps } = harness();
    const denied = new CommModerationService(
      prisma as never,
      new DenyAllCommCapabilityGrants(),
    );
    await expect(
      denied.triage(TENANT, TRIAGER, REPORT, reasoned(0, 'accept') as never),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');

    const onlyView = harness(
      (req) => req.capability === 'communication.moderation.view',
    );
    await expect(
      onlyView.service.triage(
        TENANT,
        TRIAGER,
        REPORT,
        reasoned(0, 'accept') as never,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(steps).toHaveLength(0);
    expect(onlyView.steps).toHaveLength(0);
  });

  it('refuses a conflicted actor (the reporter or the author) both to triage and to view the case', async () => {
    const { service, steps } = harness();
    for (const actor of [REPORTER, SENDER]) {
      await expect(
        service.triage(TENANT, actor, REPORT, reasoned(0, 'accept') as never),
      ).rejects.toThrow('MODERATION_ACTOR_CONFLICTED');
      await expect(service.view(TENANT, actor, REPORT)).rejects.toThrow(
        'MODERATION_ACTOR_CONFLICTED',
      );
    }
    expect(steps).toHaveLength(0);
  });

  it('shows minimum evidence only: the digest and reason, never the content or actor ids', async () => {
    const { service } = harness();
    await service.triage(
      TENANT,
      TRIAGER,
      REPORT,
      reasoned(0, 'accept') as never,
    );
    const view = await service.view(TENANT, TRIAGER, REPORT);

    expect(view).toMatchObject({
      state: 'triaged',
      reason_code: 'harassment',
      evidence_digest: 'd'.repeat(64),
    });
    expect(JSON.stringify(view)).not.toContain(TRIAGER);
    expect(view.steps).toHaveLength(1);
  });

  it('treats a case outside the tenant as unavailable', async () => {
    const { service } = harness();
    await expect(
      service.view('99999999-9999-4999-8999-999999999999', TRIAGER, REPORT),
    ).rejects.toThrow(new NotFoundException('MODERATION_CASE_UNAVAILABLE'));
  });
});

describe('FR-007 a decision is separate from the report and from triage', () => {
  it('refuses a decision before triage and records one after it', async () => {
    const { service } = harness();
    await expect(
      service.decide(
        TENANT,
        DECIDER,
        REPORT,
        reasoned(0, 'violation') as never,
      ),
    ).rejects.toThrow(new ConflictException('MODERATION_STEP_NOT_ALLOWED'));
    await service.triage(
      TENANT,
      TRIAGER,
      REPORT,
      reasoned(1, 'accept') as never,
    );
    const decided = await service.decide(
      TENANT,
      DECIDER,
      REPORT,
      reasoned(2, 'violation') as never,
    );
    expect(decided).toMatchObject({
      seq: 2,
      kind: 'DECISION',
      outcome: 'violation',
    });
  });

  it('needs its own decide capability: a triage grant does not decide', async () => {
    const triageOnly = harness(
      (req) => req.capability === 'communication.moderation.triage',
    );
    await triageOnly.service.triage(
      TENANT,
      TRIAGER,
      REPORT,
      reasoned(0, 'accept') as never,
    );
    await expect(
      triageOnly.service.decide(
        TENANT,
        TRIAGER,
        REPORT,
        reasoned(1, 'violation') as never,
      ),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
  });

  it('refuses a conflicted decider and a no-violation decision closes the case without an appeal', async () => {
    const { service } = harness();
    await service.triage(
      TENANT,
      TRIAGER,
      REPORT,
      reasoned(0, 'accept') as never,
    );
    await expect(
      service.decide(TENANT, SENDER, REPORT, reasoned(1, 'violation') as never),
    ).rejects.toThrow('MODERATION_ACTOR_CONFLICTED');
    await service.decide(
      TENANT,
      DECIDER,
      REPORT,
      reasoned(2, 'no_violation') as never,
    );
    expect((await service.view(TENANT, DECIDER, REPORT)).state).toBe('closed');
    await expect(
      service.appeal(TENANT, SENDER, REPORT, reasoned(3) as never),
    ).rejects.toThrow('MODERATION_STEP_NOT_ALLOWED');
  });

  it('replays a reused intent, refuses a different step under it, and maps a concurrent step to a conflict', async () => {
    const h = harness();
    const first = await h.service.triage(
      TENANT,
      TRIAGER,
      REPORT,
      reasoned(0, 'accept') as never,
    );
    const replay = await h.service.triage(
      TENANT,
      TRIAGER,
      REPORT,
      reasoned(0, 'accept') as never,
    );
    expect(replay.id).toBe(first.id);
    expect(h.steps).toHaveLength(1);
    await expect(
      h.service.triage(
        TENANT,
        TRIAGER,
        REPORT,
        reasoned(0, 'decline') as never,
      ),
    ).rejects.toThrow('MODERATION_INTENT_REUSED');
    await expect(
      h.service.triage(TENANT, DECIDER, REPORT, reasoned(0, 'accept') as never),
    ).rejects.toThrow('MODERATION_INTENT_REUSED');

    const racing = harness();
    racing.race();
    await expect(
      racing.service.triage(
        TENANT,
        TRIAGER,
        REPORT,
        reasoned(0, 'accept') as never,
      ),
    ).rejects.toThrow('MODERATION_CONCURRENT_STEP');
  });
});

describe('FR-008 an appeal is resolved by an independent reviewer and keeps the original evidence', () => {
  async function decided() {
    const h = harness();
    await h.service.triage(
      TENANT,
      TRIAGER,
      REPORT,
      reasoned(0, 'accept') as never,
    );
    await h.service.decide(
      TENANT,
      DECIDER,
      REPORT,
      reasoned(1, 'violation') as never,
    );
    return h;
  }

  it('lets only the author of the decided message file an appeal, without a reviewer capability', async () => {
    const h = await decided();
    await expect(
      h.service.appeal(TENANT, REPORTER, REPORT, reasoned(2) as never),
    ).rejects.toThrow('MODERATION_APPEAL_NOT_PARTY');
    await expect(
      h.service.appeal(TENANT, DECIDER, REPORT, reasoned(2) as never),
    ).rejects.toThrow('MODERATION_APPEAL_NOT_PARTY');
    const none = harness(() => false);
    none.steps.push(
      {
        tenant_id: TENANT,
        report_id: REPORT,
        seq: 1,
        kind: 'TRIAGE',
        outcome: 'accept',
        actor_id: TRIAGER,
        reasons: 'r',
        created_at: new Date(),
        id: 's1',
        intent_id: INTENTS[7],
        request_digest: 'x',
      },
      {
        tenant_id: TENANT,
        report_id: REPORT,
        seq: 2,
        kind: 'DECISION',
        outcome: 'violation',
        actor_id: DECIDER,
        reasons: 'r',
        created_at: new Date(),
        id: 's2',
        intent_id: INTENTS[8],
        request_digest: 'x',
      },
    );
    await expect(
      none.service.appeal(TENANT, SENDER, REPORT, reasoned(2) as never),
    ).resolves.toMatchObject({ seq: 3, kind: 'APPEAL', outcome: 'filed' });
  });

  it('refuses the deciding actor and a conflicted actor as reviewer, and accepts an independent one', async () => {
    const h = await decided();
    await h.service.appeal(TENANT, SENDER, REPORT, reasoned(2) as never);

    await expect(
      h.service.resolveAppeal(
        TENANT,
        DECIDER,
        REPORT,
        reasoned(3, 'overturned') as never,
      ),
    ).rejects.toThrow('MODERATION_REVIEWER_NOT_INDEPENDENT');
    await expect(
      h.service.resolveAppeal(
        TENANT,
        REPORTER,
        REPORT,
        reasoned(3, 'overturned') as never,
      ),
    ).rejects.toThrow('MODERATION_ACTOR_CONFLICTED');
    const outcome = await h.service.resolveAppeal(
      TENANT,
      REVIEWER,
      REPORT,
      reasoned(4, 'overturned') as never,
    );

    expect(outcome).toMatchObject({
      seq: 4,
      kind: 'OUTCOME',
      outcome: 'overturned',
    });
    expect(h.steps.map((s) => s.kind)).toEqual([
      'TRIAGE',
      'DECISION',
      'APPEAL',
      'OUTCOME',
    ]);
    // The original decision step and report are untouched: the outcome is a new step.
    expect(h.steps[1]).toMatchObject({
      kind: 'DECISION',
      outcome: 'violation',
      actor_id: DECIDER,
    });
    expect(h.report.status).toBe('open');
  });

  it('needs the appeal-resolve capability and refuses a second outcome', async () => {
    const h = await decided();
    await h.service.appeal(TENANT, SENDER, REPORT, reasoned(2) as never);
    const noResolve = new CommModerationService(
      h.prisma as never,
      atCaseSchool({
        isGranted: async (r) =>
          r.capability !== 'communication.moderation.appeal.resolve',
      }),
    );
    await expect(
      noResolve.resolveAppeal(
        TENANT,
        REVIEWER,
        REPORT,
        reasoned(3, 'upheld') as never,
      ),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
    await h.service.resolveAppeal(
      TENANT,
      REVIEWER,
      REPORT,
      reasoned(4, 'upheld') as never,
    );
    await expect(
      h.service.resolveAppeal(
        TENANT,
        REVIEWER,
        REPORT,
        reasoned(5, 'overturned') as never,
      ),
    ).rejects.toThrow('MODERATION_STEP_NOT_ALLOWED');
    expect((await h.service.view(TENANT, REVIEWER, REPORT)).state).toBe(
      'appeal_resolved',
    );
  });

  it('writes one audit row per step in the same transaction', async () => {
    const h = await decided();
    expect(h.audit.map((a) => a.resource_type)).toEqual([
      'comm_moderation_step',
      'comm_moderation_step',
    ]);
    expect(h.prisma.$transaction).toHaveBeenCalledTimes(2);
  });
});

describe('moderation routes take the actor from the session', () => {
  it('passes tenant and subject to the service and ignores any body identity', async () => {
    const service = {
      triage: jest.fn(async () => ({})),
      view: jest.fn(async () => ({})),
    };
    const controller = new CommModerationController(service as never);
    const req = { user: { sub: TRIAGER, tenant_id: TENANT } };

    await controller.triage(
      REPORT,
      { ...reasoned(0, 'accept'), actor_id: SENDER } as never,
      req as never,
    );
    await controller.view(REPORT, req as never);

    expect(service.triage).toHaveBeenCalledWith(
      TENANT,
      TRIAGER,
      REPORT,
      expect.anything(),
      undefined,
      null,
    );
    expect(service.view).toHaveBeenCalledWith(TENANT, TRIAGER, REPORT);
  });
});
