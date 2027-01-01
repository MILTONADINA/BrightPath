import { CommModerationService } from '../moderation/comm-moderation.service';
import {
  MODERATION_ACTOR_CONFLICTED,
  MODERATION_REVIEWER_NOT_INDEPENDENT,
  isConflictedActor,
  isDecisionActor,
} from '../moderation/comm-moderation-rules.helper';
import type { CommCapabilityGrantSource } from '../outbox/comm-capability-grants';
import {
  atCaseSchool,
  withCaseSchool,
} from '../moderation/comm-moderation-school.spec-helper';

/**
 * features/feature-09 FR-019 (BP-COMMS-VERIFICATION-001) with FR-007, FR-008, FR-011:
 * moderation conflicts. The reporter and the author of the reported message may never
 * view, triage, decide or resolve the appeal of their own case, and the deciding actor
 * may never review the appeal of its own decision, even while holding every reviewer
 * capability. A refused step writes nothing. Mutation proof: drop isConflictedActor or
 * isDecisionActor from the step path and the matrix fails. Written, not run.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const REPORT = '22222222-2222-4222-8222-222222222222';
const REPORTER = '33333333-3333-4333-8333-333333333333';
const AUTHOR = '44444444-4444-4444-8444-444444444444';
const TRIAGER = '55555555-5555-4555-8555-555555555555';
const DECIDER = '66666666-6666-4666-8666-666666666666';
const MESSAGE = '88888888-8888-4888-8888-888888888888';
let seq = 0;
const nextIntent = () =>
  `efefefef-efef-4fef-8fef-${String(++seq).padStart(12, '0')}`;

type Row = Record<string, unknown>;

function harness() {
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
          ? { sender_id: AUTHOR }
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
  // Every reviewer capability is granted: only the conflict rules can refuse.
  const grants: CommCapabilityGrantSource = { isGranted: async () => true };
  return {
    steps,
    audit,
    service: new CommModerationService(
      withCaseSchool(prisma) as never,
      atCaseSchool(grants),
    ),
  };
}

const reasoned = (outcome?: string) => ({
  intent_id: nextIntent(),
  reasons: 'Reviewed the report',
  ...(outcome ? { outcome } : {}),
});

type H = ReturnType<typeof harness>;

async function triaged(h: H) {
  await h.service.triage(TENANT, TRIAGER, REPORT, reasoned('accept') as never);
}
async function appealed(h: H) {
  await triaged(h);
  await h.service.decide(
    TENANT,
    DECIDER,
    REPORT,
    reasoned('violation') as never,
  );
  await h.service.appeal(TENANT, AUTHOR, REPORT, reasoned() as never);
}

async function expectRefusedWithoutWrite(
  h: H,
  attempt: () => Promise<unknown>,
  code: string,
) {
  const before = { steps: h.steps.length, audit: h.audit.length };
  await expect(attempt()).rejects.toThrow(code);
  expect(h.steps).toHaveLength(before.steps);
  expect(h.audit).toHaveLength(before.audit);
}

describe('FR-019 moderation conflicts: reporter and author', () => {
  describe.each([
    ['the reporter', REPORTER],
    ['the author', AUTHOR],
  ])('%s', (_label, actor) => {
    it('cannot view the case', async () => {
      const h = harness();
      await expectRefusedWithoutWrite(
        h,
        () => h.service.view(TENANT, actor, REPORT),
        MODERATION_ACTOR_CONFLICTED,
      );
    });

    it('cannot triage the case', async () => {
      const h = harness();
      await expectRefusedWithoutWrite(
        h,
        () =>
          h.service.triage(TENANT, actor, REPORT, reasoned('accept') as never),
        MODERATION_ACTOR_CONFLICTED,
      );
    });

    it('cannot decide the case', async () => {
      const h = harness();
      await triaged(h);
      await expectRefusedWithoutWrite(
        h,
        () =>
          h.service.decide(
            TENANT,
            actor,
            REPORT,
            reasoned('violation') as never,
          ),
        MODERATION_ACTOR_CONFLICTED,
      );
    });

    it('cannot resolve the appeal', async () => {
      const h = harness();
      await appealed(h);
      await expectRefusedWithoutWrite(
        h,
        () =>
          h.service.resolveAppeal(
            TENANT,
            actor,
            REPORT,
            reasoned('upheld') as never,
          ),
        MODERATION_ACTOR_CONFLICTED,
      );
    });
  });
});

describe('FR-019 moderation conflicts: decider as reviewer', () => {
  it('the deciding actor cannot review the appeal of its own decision', async () => {
    const h = harness();
    await appealed(h);
    await expectRefusedWithoutWrite(
      h,
      () =>
        h.service.resolveAppeal(
          TENANT,
          DECIDER,
          REPORT,
          reasoned('upheld') as never,
        ),
      MODERATION_REVIEWER_NOT_INDEPENDENT,
    );
  });

  it('the conflict rules are pure and independent of capability', () => {
    const parties = { reporterId: REPORTER, senderId: AUTHOR };
    expect(isConflictedActor(REPORTER, parties)).toBe(true);
    expect(isConflictedActor(AUTHOR, parties)).toBe(true);
    expect(isConflictedActor(TRIAGER, parties)).toBe(false);
    const steps = [
      { kind: 'TRIAGE', actor_id: TRIAGER },
      { kind: 'DECISION', actor_id: DECIDER },
    ];
    expect(isDecisionActor(DECIDER, steps)).toBe(true);
    expect(isDecisionActor(TRIAGER, steps)).toBe(false);
  });
});
