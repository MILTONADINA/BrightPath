/**
 * Feature 72 US-72.3 (BP-BLUEPRINT-0665-AC-001) behaviour spec: participation
 * callbacks are evidence, not attendance; forged, replayed and wrongly
 * correlated callbacks are rejected; callbacks held for a session that has
 * not reconciled are released once the FR-002 reconcile path observes it
 * `reconciled` (Failure Modes: "Webhook replay or reorder: idempotent
 * application; held until the session exists").
 * Written per the 2026-11-10 owner order; NOT run until the platform is coded.
 */
import { HttpException, Logger } from '@nestjs/common';
import { LmsVideoWebhookController } from '../../integrations/lms-video-webhook.controller';
import { LmsVideoWebhookService } from '../../integrations/lms-video-webhook.service';
import {
  type LmsVideoCallbackAccount,
  SANDBOX_SIGNATURE_HEADER,
  SANDBOX_TIMESTAMP_HEADER,
  sandboxCallbackMac,
} from '../../integrations/lms-video-webhook.helper';
import { participantKey } from '../video/lms-video-join.helper';
import {
  LMS_VIDEO_RELEASE_SIGNALS,
  releaseAccountFor,
  releaseHeldAfterReconcile,
} from '../video/lms-video-release-held.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '55555555-5555-4555-8555-555555555555';
const LESSON = '33333333-3333-4333-8333-333333333333';
const OTHER_LESSON = '44444444-4444-4444-8444-444444444444';
const ACCOUNT_REF = 'acct_sandbox_0001';
const SECRET = 'current-secret-value';
const LEARNER = '77777777-7777-4777-8777-777777777777';
const SESSION = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const LATE_SESSION = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ROOM = 'room-1';
const LATE_ROOM = 'room-late';

type Row = Record<string, unknown>;

function fakePrisma() {
  const evidence: Row[] = [];
  const holds: Row[] = [];
  const sessions: Row[] = [
    {
      id: SESSION,
      provider_session_ref: ROOM,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      lesson_id: LESSON,
      provider_account_ref: ACCOUNT_REF,
      reconciliation_state: 'reconciled',
    },
  ];
  const grants: Row[] = [
    {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      session_id: SESSION,
      participant_user_id: LEARNER,
    },
  ];
  const attendance = {
    create: jest.fn(),
    update: jest.fn(),
    upsert: jest.fn(),
    createMany: jest.fn(),
    updateMany: jest.fn(),
  };
  const matches = (row: Row, where: Row) =>
    Object.entries(where).every(([k, v]) => row[k] === v);
  const unique = (rows: Row[], data: Row) => {
    if (rows.some((r) => r.provider_event_id === data.provider_event_id)) {
      throw Object.assign(new Error('unique'), { code: 'P2002' });
    }
  };
  const client = {
    lms_participation_evidence: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          evidence.find((r) => matches(r, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        unique(evidence, data);
        const row = { id: `ev-${evidence.length + 1}`, ...data };
        evidence.push(row);
        return { id: row.id };
      }),
    },
    lms_video_callback_holds: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          holds.find((r) => matches(r, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        unique(holds, data);
        const row = { id: `hold-${holds.length + 1}`, ...data };
        holds.push(row);
        return { id: row.id };
      }),
      findMany: jest.fn(
        async ({ where, take }: { where: Row; take?: number }) =>
          holds.filter((r) => matches(r, where)).slice(0, take ?? holds.length),
      ),
      updateMany: jest.fn(
        async ({ where, data }: { where: Row; data: Row }) => {
          const hit = holds.filter((r) => matches(r, where));
          hit.forEach((r) => Object.assign(r, data));
          return { count: hit.length };
        },
      ),
    },
    lms_provider_sessions: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          sessions.find((r) => matches(r, where)) ?? null,
      ),
    },
    lms_join_grants: {
      findMany: jest.fn(async ({ where }: { where: Row }) =>
        grants.filter((r) => matches(r, where)),
      ),
    },
    attendance_records: attendance,
    attendance: attendance,
  };
  const prisma = {
    ...client,
    $transaction: jest.fn(async (fn: (tx: typeof client) => Promise<unknown>) =>
      fn(client),
    ),
  };
  return { prisma, evidence, holds, sessions, grants, attendance };
}

const account = (
  over: Partial<LmsVideoCallbackAccount> = {},
): LmsVideoCallbackAccount => ({
  tenantId: TENANT,
  organizationId: SCHOOL,
  accountRef: ACCOUNT_REF,
  enabled: true,
  secrets: { current: SECRET, previous: null },
  ...over,
});

function build(inRoster = true) {
  const db = fakePrisma();
  const audit = { log: jest.fn(), logAwait: jest.fn(async () => undefined) };
  const accounts = { resolve: jest.fn(async () => account()) };
  const roster = { isCurrentParticipant: jest.fn(async () => inRoster) };
  const service = new LmsVideoWebhookService(
    db.prisma as never,
    audit as never,
    accounts,
    roster,
  );
  const controller = new LmsVideoWebhookController(service);
  const logger = { log: jest.fn(), warn: jest.fn() } as unknown as Logger;
  return { ...db, audit, accounts, roster, service, controller, logger };
}

const nowSeconds = () => Math.floor(Date.now() / 1000);

function event(over: Row = {}): Row {
  return {
    event_id: 'evt-1',
    event_type: 'participant.joined',
    provider_session_ref: ROOM,
    lesson_ref: LESSON,
    participant_ref: participantKey(SESSION, LEARNER),
    occurred_at: '2026-11-12T08:00:00.000Z',
    ...over,
  };
}

function signed(body: Row, secret = SECRET) {
  const raw = Buffer.from(JSON.stringify(body));
  const ts = nowSeconds();
  return {
    headers: {
      [SANDBOX_SIGNATURE_HEADER]: sandboxCallbackMac(secret, raw, ts),
      [SANDBOX_TIMESTAMP_HEADER]: String(ts),
    },
    body: raw,
  };
}

async function rejection(
  p: Promise<unknown>,
): Promise<{ status: number; body: unknown }> {
  try {
    await p;
  } catch (err) {
    if (err instanceof HttpException)
      return { status: err.getStatus(), body: err.getResponse() };
    throw err;
  }
  throw new Error('expected a rejection');
}

/** A late session row as the FR-002 reconcile path leaves it, plus its join grant. */
function addLateSession(
  t: ReturnType<typeof build>,
  state: string,
  organizationId = SCHOOL,
) {
  const row: Row = {
    id: LATE_SESSION,
    provider_session_ref: LATE_ROOM,
    tenant_id: TENANT,
    organization_id: organizationId,
    lesson_id: LESSON,
    provider_account_ref: ACCOUNT_REF,
    reconciliation_state: state,
  };
  t.sessions.push(row);
  t.grants.push({
    tenant_id: TENANT,
    organization_id: organizationId,
    session_id: LATE_SESSION,
    participant_user_id: LEARNER,
  });
  return row;
}

const lateEvent = (over: Row = {}) =>
  event({
    provider_session_ref: LATE_ROOM,
    participant_ref: participantKey(LATE_SESSION, LEARNER),
    ...over,
  });

const reconcileScope = {
  id: LATE_SESSION,
  tenant_id: TENANT,
  organization_id: SCHOOL,
};

describe('US-72.3 participation is evidence, not attendance', () => {
  it('BP-BLUEPRINT-0665-AC-001: signed join and leave for a roster-changed participant are stored as evidence, never attendance', async () => {
    const t = build(false); // removed from the class roster during the lesson
    const leave = event({
      event_id: 'evt-leave',
      event_type: 'participant.left',
      occurred_at: '2026-11-12T08:40:00.000Z',
    });
    const join = event({
      event_id: 'evt-join',
      occurred_at: '2026-11-12T08:01:00.000Z',
    });
    const a = await t.controller.receive(ACCOUNT_REF, signed(leave));
    const b = await t.controller.receive(ACCOUNT_REF, signed(join));

    expect([a.outcome, b.outcome]).toEqual(['accepted', 'accepted']);
    expect(
      t.evidence.map((r) => [
        r.provider_event_id,
        r.event_kind,
        r.correlation_state,
      ]),
    ).toEqual([
      ['evt-leave', 'leave', 'participant_not_in_roster'],
      ['evt-join', 'join', 'participant_not_in_roster'],
    ]);
    for (const row of t.evidence) {
      expect(row).not.toHaveProperty('display_name');
      expect(row).not.toHaveProperty('participant_ref');
    }
    for (const fn of Object.values(t.attendance))
      expect(fn).not.toHaveBeenCalled();
    for (const ack of [a, b]) expect(ack.attendance_effect).toBe('none');
  });

  it('US-72.3: forged, replayed and wrongly correlated callbacks are rejected with no new effect', async () => {
    const t = build();
    await t.controller.receive(ACCOUNT_REF, signed(event()));

    const forged = await rejection(
      t.controller.receive(
        ACCOUNT_REF,
        signed(event({ event_id: 'evt-f' }), 'forger'),
      ),
    );
    const replay = await t.controller.receive(ACCOUNT_REF, signed(event()));
    const wrongLesson = await rejection(
      t.controller.receive(
        ACCOUNT_REF,
        signed(event({ event_id: 'evt-w1', lesson_ref: OTHER_LESSON })),
      ),
    );
    const wrongParticipant = await rejection(
      t.controller.receive(
        ACCOUNT_REF,
        signed(
          event({
            event_id: 'evt-w2',
            participant_ref: participantKey(LATE_SESSION, LEARNER),
          }),
        ),
      ),
    );

    expect(forged.status).toBe(401);
    expect(wrongLesson).toEqual(forged);
    expect(wrongParticipant).toEqual(forged);
    expect(replay.outcome).toBe('replay');
    expect(t.evidence).toHaveLength(1);
    for (const fn of Object.values(t.attendance))
      expect(fn).not.toHaveBeenCalled();
  });
});

describe('US-72.3 held callbacks are released once the session reconciles', () => {
  it('Failure Modes: a callback for a not-yet-reconciled session is held, then applied exactly once on reconcile', async () => {
    const t = build();
    const session = addLateSession(t, 'indeterminate');

    const ack = await t.controller.receive(
      ACCOUNT_REF,
      signed(lateEvent({ event_id: 'evt-early' })),
    );
    expect(ack.outcome).toBe('held');
    expect(t.evidence).toHaveLength(0);

    // While the session is still indeterminate the reconcile helper releases nothing.
    await expect(
      releaseHeldAfterReconcile(
        t.prisma as never,
        t.audit as never,
        t.service,
        t.logger,
        reconcileScope,
      ),
    ).resolves.toBe(0);
    expect(t.holds[0].state).toBe('held');

    session.reconciliation_state = 'reconciled';
    await expect(
      releaseHeldAfterReconcile(
        t.prisma as never,
        t.audit as never,
        t.service,
        t.logger,
        reconcileScope,
      ),
    ).resolves.toBe(1);
    expect(t.holds[0].state).toBe('applied');
    expect(t.evidence.map((r) => [r.provider_event_id, r.session_id])).toEqual([
      ['evt-early', LATE_SESSION],
    ]);
    expect(t.logger.log).toHaveBeenCalledWith(
      expect.stringContaining(LMS_VIDEO_RELEASE_SIGNALS.released),
    );

    // A later reconcile pass is idempotent: nothing held, nothing new applied.
    await expect(
      releaseHeldAfterReconcile(
        t.prisma as never,
        t.audit as never,
        t.service,
        t.logger,
        reconcileScope,
      ),
    ).resolves.toBe(0);
    expect(t.evidence).toHaveLength(1);
    for (const fn of Object.values(t.attendance))
      expect(fn).not.toHaveBeenCalled();
  });

  it('Failure Modes: a held callback replayed after release has no new effect', async () => {
    const t = build();
    const session = addLateSession(t, 'pending');
    await t.controller.receive(
      ACCOUNT_REF,
      signed(lateEvent({ event_id: 'evt-r' })),
    );
    session.reconciliation_state = 'reconciled';
    await releaseHeldAfterReconcile(
      t.prisma as never,
      t.audit as never,
      t.service,
      t.logger,
      reconcileScope,
    );

    const replay = await t.controller.receive(
      ACCOUNT_REF,
      signed(lateEvent({ event_id: 'evt-r' })),
    );
    expect(replay.outcome).toBe('replay');
    expect(t.evidence).toHaveLength(1);
  });

  it('Failure Modes: a held callback that correlates to the wrong lesson is settled rejected, never applied', async () => {
    const t = build();
    const session = addLateSession(t, 'indeterminate');
    await t.controller.receive(
      ACCOUNT_REF,
      signed(lateEvent({ event_id: 'evt-x', lesson_ref: OTHER_LESSON })),
    );
    session.reconciliation_state = 'reconciled';

    await expect(
      releaseHeldAfterReconcile(
        t.prisma as never,
        t.audit as never,
        t.service,
        t.logger,
        reconcileScope,
      ),
    ).resolves.toBe(0);
    expect(t.holds[0].state).toBe('rejected');
    expect(t.evidence).toHaveLength(0);
  });

  it('Tenant isolation: the release account is server-derived from the reconciled session row', async () => {
    const t = build();
    const releaser = { releaseHeld: jest.fn(async () => 0) };
    addLateSession(t, 'reconciled');

    await releaseHeldAfterReconcile(
      t.prisma as never,
      t.audit as never,
      releaser,
      t.logger,
      reconcileScope,
    );
    expect(t.prisma.lms_provider_sessions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: LATE_SESSION,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          reconciliation_state: 'reconciled',
        },
      }),
    );
    expect(releaser.releaseHeld).toHaveBeenCalledWith(
      {
        tenantId: TENANT,
        organizationId: SCHOOL,
        accountRef: ACCOUNT_REF,
        enabled: true,
        secrets: null,
      },
      LATE_ROOM,
    );
    expect(
      releaseAccountFor({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        provider_account_ref: ACCOUNT_REF,
      }).secrets,
    ).toBeNull();
  });

  it('Tenant isolation: a session of another school is never found, so its holds are not released by this scope', async () => {
    const t = build();
    addLateSession(t, 'reconciled', OTHER_SCHOOL);
    const releaser = { releaseHeld: jest.fn(async () => 0) };
    await expect(
      releaseHeldAfterReconcile(
        t.prisma as never,
        t.audit as never,
        releaser,
        t.logger,
        reconcileScope,
      ),
    ).resolves.toBe(0);
    expect(releaser.releaseHeld).not.toHaveBeenCalled();
  });

  it('Failure Modes: a release failure is recorded for retry, never thrown, and the holds stay held', async () => {
    const t = build();
    const session = addLateSession(t, 'indeterminate');
    await t.controller.receive(
      ACCOUNT_REF,
      signed(lateEvent({ event_id: 'evt-retry' })),
    );
    session.reconciliation_state = 'reconciled';
    const failing = {
      releaseHeld: jest.fn(async () => {
        throw new Error('db unavailable');
      }),
    };

    await expect(
      releaseHeldAfterReconcile(
        t.prisma as never,
        t.audit as never,
        failing,
        t.logger,
        reconcileScope,
      ),
    ).resolves.toBeNull();
    expect(t.holds[0].state).toBe('held');
    expect(t.logger.warn).toHaveBeenCalledWith(
      expect.stringContaining(LMS_VIDEO_RELEASE_SIGNALS.releaseRetry),
    );
    expect(t.audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        schoolId: SCHOOL,
        resourceType: 'LmsProviderSession',
        resourceId: LATE_SESSION,
        changes: {
          event: 'held_callback_release_failed',
          retry: 'next_reconcile_pass',
        },
      }),
    );
    expect(JSON.stringify(t.audit.log.mock.calls)).not.toMatch(
      /db unavailable|room-late|acct_sandbox/,
    );

    // The next reconcile pass retries and applies the hold.
    await expect(
      releaseHeldAfterReconcile(
        t.prisma as never,
        t.audit as never,
        t.service,
        t.logger,
        reconcileScope,
      ),
    ).resolves.toBe(1);
    expect(t.holds[0].state).toBe('applied');
  });
});
