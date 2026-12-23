import { runAlumniDispatchBatch } from '../alumni-consent-dispatch.helper';
import { submitEventFeedback } from '../alumni-event-feedback.helper';
import type { AlumniOecDeps } from '../alumni-onboarding-events-contribution.helper';
import type { AlumniJcDeps } from '../alumni-jobs-community.ports';
import { AlumniFeedbackGrantsService } from './feedback-grants.service';
import { prismaClientDouble } from '../../common/testing/prisma-double.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { auditOver } from '../alumni-doubles.spec-helper';
import { UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS } from '../alumni-jobs-community.ports';
import type { AlumniPolicyPorts } from './governed-policy.ports';
import {
  ACTOR,
  APPROVER,
  CHOICE,
  EVIDENCE,
  NOW,
  VALUES,
  fixture,
} from './governed-policy.spec-helper';
import { AlumniQuietHoursService } from './quiet-hours.service';

/** The two consumers of the governed lifecycles (feature-47 FR-007, feature-48 FR-013). */
const DAY = 86_400_000;
const OTHER_SCHOOL = '99999999-9999-4999-8999-999999999999';
const OTHER_TENANT = '88888888-8888-4888-8888-888888888888';

const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse(): { code: string } }).getResponse().code;
  }
  return 'resolved';
};

function feedbackWorld() {
  const f = fixture();
  const grants = new AlumniFeedbackGrantsService(f.deps);
  const deps: AlumniOecDeps & { policyPorts: AlumniPolicyPorts } = {
    prisma: f.prisma,
    audit: auditOver(f.audit.logAwait),
    policyPorts: f.ports,
  };
  const input = {
    tenantId: ACTOR.tenantId,
    organizationId: ACTOR.organizationId,
    principalId: ACTOR.userId,
    eventId: CHOICE.eventId,
    participantId: CHOICE.participantId,
    intentId: 'feedback-intent-0001',
    answers: [{ question_ref: 'q1', choice_ref: 'c1' }],
  };
  const give = () => grants.choose(ACTOR, CHOICE, NOW);
  const withdraw = () =>
    grants.choose(
      ACTOR,
      { ...CHOICE, intentId: 'idem-0009', granted: false, expectedVersion: 1 },
      NOW,
    );
  return { ...f, deps, input, give, withdraw };
}

describe('AC1 event feedback is validated and written under the current grant', () => {
  it('AC1 the current governed grant authorizes one response', async () => {
    const w = feedbackWorld();
    await w.give();
    await expect(
      submitEventFeedback(w.deps, w.input, NOW),
    ).resolves.toMatchObject({ audience: CHOICE.audience, version: 1 });
    expect(w.responses).toHaveLength(1);
    expect(w.db.$executeRaw).toHaveBeenCalled();
  });

  it('AC1 feedback after a withdrawal is refused and writes nothing', async () => {
    const w = feedbackWorld();
    await w.give();
    await w.withdraw();
    // The withdrawal is a receipt only; the grant row itself is untouched.
    expect(w.grants[0].withdrawn_at).toBeNull();
    expect(await codeOf(submitEventFeedback(w.deps, w.input, NOW))).toBe(
      'ALUMNI.CONSENT.MISSING',
    );
    expect(w.responses).toHaveLength(0);
  });

  it('AC1 a withdrawal committed after the first checks and before the write lock is refused', async () => {
    const w = feedbackWorld();
    await w.give();
    w.db.$executeRaw.mockImplementationOnce(() => {
      w.receipts.push({
        ...w.receipts[0],
        id: 'withdrawal',
        operation: 'FEEDBACK_WITHDRAW',
        version_no: 2,
      });
      return Promise.resolve(1);
    });
    expect(await codeOf(submitEventFeedback(w.deps, w.input, NOW))).toBe(
      'ALUMNI.CONSENT.MISSING',
    );
    expect(w.responses).toHaveLength(0);
  });

  it('AC1 without bound policy ports the submission is refused and writes nothing', async () => {
    const w = feedbackWorld();
    await w.give();
    const unbound = {
      prisma: w.deps.prisma,
      audit: w.deps.audit,
    };
    expect(await codeOf(submitEventFeedback(unbound, w.input, NOW))).toBe(
      'RELEASE.OPERATION.DISABLED',
    );
    expect(w.responses).toHaveLength(0);
  });
});

/** A school-published policy version through the real lifecycle. */
async function publish(
  f: ReturnType<typeof fixture>,
  n: number,
  startMinute: number,
  endMinute: number,
  effectiveFrom: Date,
) {
  const service = new AlumniQuietHoursService(f.deps);
  const draft = await service.propose(ACTOR, {
    ...EVIDENCE,
    ...VALUES,
    startMinute,
    endMinute,
    effectiveFrom: effectiveFrom.toISOString(),
    intentId: `draft-${n}`,
  });
  await service.publish(
    APPROVER,
    {
      ...EVIDENCE,
      intentId: `publish-${n}`,
      proposalId: draft.receipt.id,
      expectedVersion: n,
    },
    NOW,
  );
}

type Dispatch = Record<string, unknown>;

function dispatchWorld(
  f: ReturnType<typeof fixture>,
  rows: Dispatch[],
  ports: AlumniPolicyPorts | null = f.ports,
) {
  const inScope = (row: Dispatch, where: Dispatch) =>
    ['tenant_id', 'organization_id', 'status', 'id'].every(
      (k) => where[k] === undefined || row[k] === where[k],
    );
  const consent = jest.fn(({ where }: { where: { id: string } }) =>
    Promise.resolve<Dispatch>({
      id: where.id,
      purpose: 'EVENT_REMINDER',
      channel: 'EMAIL',
      max_per_period: 1,
      period: 'MONTH',
      withdrawn_at: null,
    }),
  );
  const delegates = {
    ...f.db,
    alumni_newsletter_dispatches: {
      findMany: jest.fn(({ where }: { where: Dispatch }) =>
        Promise.resolve(rows.filter((r) => inScope(r, where))),
      ),
      count: jest.fn(() => Promise.resolve(0)),
      updateMany: jest.fn(
        ({ where, data }: { where: Dispatch; data: Dispatch }) => {
          const found = rows.filter((r) => inScope(r, where));
          found.forEach((r) => Object.assign(r, data));
          return Promise.resolve({ count: found.length });
        },
      ),
    },
    alumni_purpose_consents: { findFirst: consent },
    alumni_cost_owner_approvals: {
      findFirst: jest.fn(() => Promise.resolve(null)),
    },
  };
  const prisma: PrismaService = prismaClientDouble({
    ...delegates,
    $transaction: (work: (tx: PrismaService) => unknown) =>
      Promise.resolve(work(prisma)),
  });
  const deliver = jest.fn<Promise<'SENT' | 'INDETERMINATE'>, []>(() =>
    Promise.resolve('SENT'),
  );
  const deps: AlumniJcDeps = {
    prisma,
    audit: auditOver(f.audit.logAwait),
    policyPorts: ports ?? undefined,
    ports: {
      ...UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS,
      flagEnabled: () => Promise.resolve(true),
      providerApproved: () => Promise.resolve(true),
      deliver,
    },
  };
  return { deps, deliver, consent };
}

const queued = (over: Dispatch = {}): Dispatch => ({
  id: 'd1',
  tenant_id: ACTOR.tenantId,
  organization_id: ACTOR.organizationId,
  alumni_id: 'alumnus-1',
  consent_id: 'consent-1',
  newsletter_id: null,
  purpose: 'EVENT_REMINDER',
  channel: 'EMAIL',
  urgent: false,
  emergency_authorized_by: null,
  status: 'QUEUED',
  ...over,
});

const job = {
  tenantId: ACTOR.tenantId,
  organizationId: ACTOR.organizationId,
  approverUserId: APPROVER.userId,
};

/** NOW is 13:00 in Nairobi; this window covers it and the night window does not. */
const MIDDAY = [720, 840] as const;
const NIGHT = [1320, 360] as const;
const LATER = new Date(NOW.getTime() + 3 * DAY);

describe('AC2 dispatch reads quiet hours through current()', () => {
  it('AC2 after a correction the superseded row is never used', async () => {
    const f = fixture();
    // Version 1 starts in two days; its correction starts earlier, in one day.
    await publish(f, 0, ...MIDDAY, new Date(NOW.getTime() + 2 * DAY));
    await publish(f, 1, ...NIGHT, new Date(NOW.getTime() + DAY));
    const rows = [queued()];
    const d = dispatchWorld(f, rows);
    await expect(
      runAlumniDispatchBatch(d.deps, job, LATER),
    ).resolves.toMatchObject({ sent: 1, dropped: 0 });
    expect(f.db.alumni_quiet_hours_policies.findFirst).not.toHaveBeenCalled();
  });

  it('AC2 with nothing published, or an expired version, the message is dropped as not configured', async () => {
    const none = fixture();
    const rows = [queued()];
    await runAlumniDispatchBatch(dispatchWorld(none, rows).deps, job, NOW);
    expect(rows[0]).toMatchObject({
      status: 'DROPPED',
      dropped_reason: 'quiet_hours_not_configured',
    });

    const expired = fixture();
    await publish(expired, 0, ...NIGHT, NOW);
    (expired.receipts[1].payload as Dispatch).effectiveUntil = new Date(
      NOW.getTime() + DAY,
    ).toISOString();
    const again = [queued()];
    await runAlumniDispatchBatch(
      dispatchWorld(expired, again).deps,
      job,
      LATER,
    );
    expect(again[0]).toMatchObject({
      dropped_reason: 'quiet_hours_not_configured',
    });
  });

  it('AC2 an unadmitted read leaves ordinary messages queued and does not hold back an emergency', async () => {
    const f = fixture();
    await publish(f, 0, ...NIGHT, NOW);
    const rows = [
      queued(),
      queued({
        id: 'd2',
        purpose: 'EMERGENCY',
        urgent: true,
        emergency_authorized_by: APPROVER.userId,
        consent_id: 'consent-2',
      }),
      queued({ id: 'd3', consent_id: 'consent-withdrawn' }),
    ];
    const d = dispatchWorld(f, rows, null);
    d.consent.mockImplementation(({ where }: { where: { id: string } }) =>
      Promise.resolve({
        id: where.id,
        purpose: where.id === 'consent-2' ? 'EMERGENCY' : 'EVENT_REMINDER',
        channel: 'EMAIL',
        max_per_period: 1,
        period: 'MONTH',
        withdrawn_at: where.id === 'consent-withdrawn' ? NOW : null,
      }),
    );
    await expect(
      runAlumniDispatchBatch(d.deps, job, NOW),
    ).resolves.toMatchObject({ sent: 1, dropped: 1, skipped: 1 });
    expect(rows.map((r) => r.status)).toEqual(['QUEUED', 'SENT', 'DROPPED']);
    expect(rows[2].dropped_reason).toBe('consent_withdrawn');
  });

  it('AC2 a stored policy that cannot be read fails the batch and decides no message', async () => {
    const f = fixture();
    await publish(f, 0, ...NIGHT, NOW);
    delete (f.receipts[1].payload as Dispatch).timezone;
    const rows = [queued()];
    expect(
      await codeOf(
        runAlumniDispatchBatch(dispatchWorld(f, rows).deps, job, NOW),
      ),
    ).toBe('ALUMNI_POLICY_VALUES_INVALID');
    expect(rows[0].status).toBe('QUEUED');
  });

  it('AC2 a database failure on the quiet-hours read surfaces and decides no message', async () => {
    const f = fixture();
    f.db.alumni_governed_policy_receipts.findFirst.mockRejectedValueOnce(
      new Error('database unavailable'),
    );
    const rows = [queued()];
    await expect(
      runAlumniDispatchBatch(dispatchWorld(f, rows).deps, job, NOW),
    ).rejects.toThrow('database unavailable');
    expect(rows[0].status).toBe('QUEUED');
  });
});

describe('AC4 tenant and school isolation for both consumers', () => {
  it.each([
    ['another school', { organizationId: OTHER_SCHOOL }],
    ['another tenant', { tenantId: OTHER_TENANT }],
  ])(
    'AC4 feedback from %s reads no grant and writes nothing',
    async (_, over) => {
      const w = feedbackWorld();
      await w.give();
      w.db.alumni_event_feedback_grants.findFirst.mockClear();
      w.db.alumni_governed_policy_receipts.findFirst.mockClear();
      expect(
        await codeOf(submitEventFeedback(w.deps, { ...w.input, ...over }, NOW)),
      ).toBe('RESOURCE.NOT_FOUND');
      expect(
        w.db.alumni_event_feedback_grants.findFirst,
      ).not.toHaveBeenCalled();
      expect(
        w.db.alumni_governed_policy_receipts.findFirst,
      ).not.toHaveBeenCalled();
      expect(w.responses).toHaveLength(0);
    },
  );

  it.each([
    ['another school', { organizationId: OTHER_SCHOOL }],
    ['another tenant', { tenantId: OTHER_TENANT }],
  ])(
    'AC4 a dispatch job of %s never uses this school policy or rows',
    async (_, over) => {
      const f = fixture();
      await publish(f, 0, ...NIGHT, NOW);
      const theirs = queued({
        id: 'theirs',
        tenant_id: over.tenantId ?? ACTOR.tenantId,
        organization_id: over.organizationId ?? ACTOR.organizationId,
      });
      const rows = [queued(), theirs];
      const d = dispatchWorld(f, rows);
      await expect(
        runAlumniDispatchBatch(d.deps, { ...job, ...over }, NOW),
      ).resolves.toMatchObject({ sent: 0, dropped: 1 });
      expect(rows[0].status).toBe('QUEUED');
      expect(theirs.dropped_reason).toBe('quiet_hours_not_configured');
      expect(d.deliver).not.toHaveBeenCalled();
    },
  );
});
