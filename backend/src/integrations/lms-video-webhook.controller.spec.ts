/**
 * Feature 72 FR-003 / US-72.3 behaviour spec: provider join/leave callbacks
 * become minimized participation evidence and never mark attendance.
 * Written per the 2026-11-10 owner order; NOT run until the platform is coded.
 */
import { HttpException } from '@nestjs/common';
import { LmsVideoWebhookController } from './lms-video-webhook.controller';
import { LmsVideoWebhookService } from './lms-video-webhook.service';
import {
  type LmsVideoCallbackAccount,
  LMS_VIDEO_WEBHOOK_MAX_BODY_BYTES,
  NoCustodyLmsVideoCallbackAccounts,
  SANDBOX_SIGNATURE_HEADER,
  SANDBOX_TIMESTAMP_HEADER,
  sandboxCallbackMac,
} from './lms-video-webhook.helper';
import { participantKey } from '../lms/video/lms-video-join.helper';
import { LMS_OPERATION } from '../lms/lms-provenance-operations';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const LESSON = '33333333-3333-4333-8333-333333333333';
const OTHER_LESSON = '44444444-4444-4444-8444-444444444444';
const ACCOUNT_REF = 'acct_sandbox_0001';
const SECRET = 'current-secret-value';
const LEARNER = '77777777-7777-4777-8777-777777777777';
const SESSION = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const LEARNER_KEY = participantKey(SESSION, LEARNER);
const OLD_SECRET = 'previous-secret-value';

type Row = Record<string, unknown>;

function fakePrisma() {
  const evidence: Row[] = [];
  const holds: Row[] = [];
  const sessions: Row[] = [
    {
      id: SESSION,
      provider_session_ref: 'room-1',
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
      findMany: jest.fn(async ({ where }: { where: Row }) =>
        holds.filter((r) => matches(r, where)),
      ),
      updateMany: jest.fn(
        async ({ where, data }: { where: Row; data: Row }) => {
          holds
            .filter((r) => matches(r, where))
            .forEach((r) => Object.assign(r, data));
          return { count: 1 };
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

function build(acc: LmsVideoCallbackAccount | null, inRoster = true) {
  const db = fakePrisma();
  const audit = { logAwait: jest.fn(async () => undefined) };
  const accounts = { resolve: jest.fn(async () => acc) };
  const roster = { isCurrentParticipant: jest.fn(async () => inRoster) };
  const service = new LmsVideoWebhookService(
    db.prisma as never,
    audit as never,
    accounts,
    roster,
  );
  const controller = new LmsVideoWebhookController(service);
  return { ...db, audit, accounts, roster, service, controller };
}

const nowSeconds = () => Math.floor(Date.now() / 1000);

function event(over: Row = {}): Row {
  return {
    event_id: 'evt-1',
    event_type: 'participant.joined',
    provider_session_ref: 'room-1',
    lesson_ref: LESSON,
    participant_ref: LEARNER_KEY,
    occurred_at: '2026-11-12T08:00:00.000Z',
    ...over,
  };
}

function signed(
  body: Row | string,
  opts: { secret?: string; ts?: number; ref?: string } = {},
) {
  const raw = Buffer.from(
    typeof body === 'string' ? body : JSON.stringify(body),
  );
  const ts = opts.ts ?? nowSeconds();
  return {
    ref: opts.ref ?? ACCOUNT_REF,
    req: {
      headers: {
        [SANDBOX_SIGNATURE_HEADER]: sandboxCallbackMac(
          opts.secret ?? SECRET,
          raw,
          ts,
        ),
        [SANDBOX_TIMESTAMP_HEADER]: String(ts),
      },
      body: raw,
    },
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

describe('LmsVideoWebhookController FR-003', () => {
  it('FR-003: the default custody binding resolves no account, so every callback is rejected', async () => {
    await expect(
      new NoCustodyLmsVideoCallbackAccounts().resolve(),
    ).resolves.toBeNull();
    const t = build(null);
    const { ref, req } = signed(event());
    const out = await rejection(t.controller.receive(ref, req));
    expect(out.status).toBe(401);
    expect(t.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-003: unknown account, disabled account and bad signature answer the identical 401 body', async () => {
    const unknown = await rejection(
      build(null).controller.receive(signed(event()).ref, signed(event()).req),
    );
    const disabled = await rejection(
      build(account({ enabled: false })).controller.receive(
        ACCOUNT_REF,
        signed(event()).req,
      ),
    );
    const forged = build(account());
    const bad = await rejection(
      forged.controller.receive(
        ACCOUNT_REF,
        signed(event(), { secret: 'attacker' }).req,
      ),
    );
    const malformed = await rejection(
      build(account()).controller.receive('../x', signed(event()).req),
    );
    for (const r of [disabled, bad, malformed]) {
      expect(r).toEqual(unknown);
    }
    expect(unknown.status).toBe(401);
    expect(forged.prisma.$transaction).not.toHaveBeenCalled();
    expect(forged.evidence).toHaveLength(0);
  });

  it('FR-003: a timestamp outside the 5 minute tolerance is rejected even when correctly signed', async () => {
    const t = build(account());
    const out = await rejection(
      t.controller.receive(
        ACCOUNT_REF,
        signed(event(), { ts: nowSeconds() - 301 }).req,
      ),
    );
    expect(out.status).toBe(401);
    expect(t.evidence).toHaveLength(0);
  });

  it('FR-003: the previous secret is accepted only during a rotation overlap', async () => {
    const noOverlap = build(account());
    await rejection(
      noOverlap.controller.receive(
        ACCOUNT_REF,
        signed(event(), { secret: OLD_SECRET }).req,
      ),
    );
    expect(noOverlap.evidence).toHaveLength(0);

    const overlap = build(
      account({ secrets: { current: SECRET, previous: OLD_SECRET } }),
    );
    const ack = await overlap.controller.receive(
      ACCOUNT_REF,
      signed(event(), { secret: OLD_SECRET }).req,
    );
    expect(ack.outcome).toBe('accepted');
  });

  it('FR-003: a body over the size cap and a missing raw body are rejected without processing', async () => {
    const t = build(account());
    const big = 'x'.repeat(LMS_VIDEO_WEBHOOK_MAX_BODY_BYTES + 1);
    await rejection(t.controller.receive(ACCOUNT_REF, signed(big).req));
    const noRaw = { headers: signed(event()).req.headers, body: event() };
    await rejection(t.controller.receive(ACCOUNT_REF, noRaw));
    expect(t.accounts.resolve).not.toHaveBeenCalled();
  });

  it('FR-003: a replay of a recorded provider event id returns 200 with no new effect', async () => {
    const t = build(account());
    const first = await t.controller.receive(ACCOUNT_REF, signed(event()).req);
    const second = await t.controller.receive(ACCOUNT_REF, signed(event()).req);
    expect(first.outcome).toBe('accepted');
    expect(second.outcome).toBe('replay');
    expect(t.evidence).toHaveLength(1);
  });

  it('FR-003: a concurrent duplicate that loses the unique race is a replay', async () => {
    const t = build(account());
    t.prisma.$transaction.mockRejectedValueOnce(
      Object.assign(new Error('dup'), { code: 'P2002' }),
    );
    const ack = await t.controller.receive(ACCOUNT_REF, signed(event()).req);
    expect(ack.outcome).toBe('replay');
  });

  it('FR-003: an unknown session is held, not applied, and released once the session reconciles', async () => {
    const t = build(account());
    const ack = await t.controller.receive(
      ACCOUNT_REF,
      signed(event({ provider_session_ref: 'room-later' })).req,
    );
    expect(ack.outcome).toBe('held');
    expect(t.evidence).toHaveLength(0);
    expect(t.holds).toHaveLength(1);

    const LATER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    t.sessions.push({
      id: LATER,
      provider_session_ref: 'room-later',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      lesson_id: LESSON,
      provider_account_ref: ACCOUNT_REF,
      reconciliation_state: 'reconciled',
    });
    t.grants.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      session_id: LATER,
      participant_user_id: LEARNER,
    });
    t.holds[0].participant_ref = participantKey(LATER, LEARNER);
    await expect(t.service.releaseHeld(account(), 'room-later')).resolves.toBe(
      1,
    );
    expect(t.evidence).toHaveLength(1);
    expect(t.holds[0].state).toBe('applied');
  });

  it('FR-003: a callback correlated to another lesson is rejected with the identical 401', async () => {
    const t = build(account());
    const out = await rejection(
      t.controller.receive(
        ACCOUNT_REF,
        signed(event({ lesson_ref: OTHER_LESSON })).req,
      ),
    );
    expect(out.status).toBe(401);
    expect(t.evidence).toHaveLength(0);
  });

  it('FR-003: a session in another tenant or school is never found (account tenant and school predicates)', async () => {
    const foreignTenant = '99999999-9999-4999-8999-999999999999';
    const t = build(account({ tenantId: foreignTenant }));
    const ack = await t.controller.receive(ACCOUNT_REF, signed(event()).req);
    expect(ack.outcome).toBe('held');
    expect(t.prisma.lms_provider_sessions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: foreignTenant,
          organization_id: SCHOOL,
        }),
      }),
    );
    const s = build(
      account({ organizationId: '55555555-5555-4555-8555-555555555555' }),
    );
    expect(
      (await s.controller.receive(ACCOUNT_REF, signed(event()).req)).outcome,
    ).toBe('held');
    expect(t.evidence).toHaveLength(0);
    expect(s.evidence).toHaveLength(0);
  });

  it('FR-003: a participant key no join grant of this session produced is a wrong correlation', async () => {
    const t = build(account());
    const other = participantKey(
      'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      LEARNER,
    );
    const out = await rejection(
      t.controller.receive(
        ACCOUNT_REF,
        signed(event({ participant_ref: other })).req,
      ),
    );
    expect(out.status).toBe(401);
    expect(t.evidence).toHaveLength(0);
  });

  it('FR-003: evidence is minimized; unknown fields such as chat or device data are discarded', async () => {
    const t = build(account());
    await t.controller.receive(
      ACCOUNT_REF,
      signed(
        event({
          chat: 'hello',
          device: 'ios',
          ip: '1.2.3.4',
          display_name: 'Ama',
        }),
      ).req,
    );
    const stored = t.evidence[0];
    expect(Object.keys(stored).sort()).toEqual([
      // operation_id is server-side provenance (FR-004), never a provider field.
      'correlation_state',
      'event_kind',
      'id',
      'occurred_at',
      'operation_id',
      'organization_id',
      'participant_user_id',
      'provider_event_id',
      'session_id',
      'tenant_id',
    ]);
    expect(stored.operation_id).toBe(LMS_OPERATION.videoParticipationRecord);
    expect(stored.participant_user_id).toBe(LEARNER);
  });

  it('FR-003: an unsupported event type is rejected, not applied', async () => {
    const t = build(account());
    await rejection(
      t.controller.receive(
        ACCOUNT_REF,
        signed(event({ event_type: 'recording.started' })).req,
      ),
    );
    expect(t.evidence).toHaveLength(0);
  });

  it('FR-003: accepted and rejected callbacks are audited; accepted rows audit inside the transaction', async () => {
    const t = build(account());
    await t.controller.receive(ACCOUNT_REF, signed(event()).req);
    expect(t.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'LmsParticipationEvidence',
        changes: expect.objectContaining({
          outcome: 'accepted',
          attendance_effect: 'none',
        }),
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
    await rejection(
      t.controller.receive(
        ACCOUNT_REF,
        signed(event({ event_id: 'evt-x' }), { secret: 'bad' }).req,
      ),
    );
    expect(t.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'LmsVideoCallback',
        changes: { outcome: 'rejected', reason: 'bad_signature' },
      }),
    );
  });
});

describe('LmsVideoWebhookController US-72.3', () => {
  it('BP-BLUEPRINT-0665-AC-001: Receive signed join and leave callbacks for a participant whose academic roster changed', async () => {
    // The participant has left the lesson audience since the room was scheduled.
    const t = build(account(), false);
    const leave = event({
      event_id: 'evt-leave',
      event_type: 'participant.left',
      occurred_at: '2026-11-12T08:40:00.000Z',
    });
    const join = event({
      event_id: 'evt-join',
      event_type: 'participant.joined',
      occurred_at: '2026-11-12T08:01:00.000Z',
    });

    // Reordered delivery: leave arrives before join.
    const a = await t.controller.receive(ACCOUNT_REF, signed(leave).req);
    const b = await t.controller.receive(ACCOUNT_REF, signed(join).req);
    expect([a.outcome, b.outcome]).toEqual(['accepted', 'accepted']);

    // Forged, replayed and wrongly correlated callbacks.
    const forged = await rejection(
      t.controller.receive(
        ACCOUNT_REF,
        signed(event({ event_id: 'evt-forged' }), { secret: 'forger' }).req,
      ),
    );
    const replay = await t.controller.receive(ACCOUNT_REF, signed(join).req);
    const wrong = await rejection(
      t.controller.receive(
        ACCOUNT_REF,
        signed(event({ event_id: 'evt-wrong', lesson_ref: OTHER_LESSON })).req,
      ),
    );
    expect(forged.status).toBe(401);
    expect(wrong).toEqual(forged);
    expect(replay.outcome).toBe('replay');

    // Authentic evidence retained in minimized form, labelled with the roster change.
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

    // Attendance is never touched by any callback.
    for (const fn of Object.values(t.attendance))
      expect(fn).not.toHaveBeenCalled();
    for (const ack of [a, b, replay])
      expect(ack.attendance_effect).toBe('none');
  });

  it('US-72.3: a current audience member is recorded as accepted evidence and still has no attendance effect', async () => {
    const t = build(account(), true);
    const ack = await t.controller.receive(ACCOUNT_REF, signed(event()).req);
    expect(ack).toEqual({ outcome: 'accepted', attendance_effect: 'none' });
    expect(t.evidence[0].correlation_state).toBe('accepted');
    for (const fn of Object.values(t.attendance))
      expect(fn).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0665-001 FR-003 trace', () => {
  it('BP-BLUEPRINT-0665-001 FR-003: forged, replayed and wrongly correlated callbacks are rejected; accepted ones are evidence only', async () => {
    const t = build(account());
    const forged = await rejection(
      t.controller.receive(
        ACCOUNT_REF,
        signed(event(), { secret: 'attacker' }).req,
      ),
    );
    expect(forged.status).toBe(401);
    expect(t.evidence).toHaveLength(0);
    const wrongLesson = await rejection(
      t.controller.receive(
        ACCOUNT_REF,
        signed(event({ lesson_ref: OTHER_LESSON })).req,
      ),
    );
    expect(wrongLesson.status).toBe(401);
    expect(t.evidence).toHaveLength(0);
    const stale = await rejection(
      t.controller.receive(
        ACCOUNT_REF,
        signed(event(), { ts: nowSeconds() - 301 }).req,
      ),
    );
    expect(stale.status).toBe(401);
    expect(t.evidence).toHaveLength(0);
    const first = await t.controller.receive(ACCOUNT_REF, signed(event()).req);
    const replay = await t.controller.receive(ACCOUNT_REF, signed(event()).req);
    expect(first.outcome).toBe('accepted');
    expect(first.attendance_effect).toBe('none');
    expect(replay.outcome).toBe('replay');
    expect(t.evidence).toHaveLength(1);
    expect(t.evidence[0].correlation_state).toBe('accepted');
    for (const fn of Object.values(t.attendance))
      expect(fn).not.toHaveBeenCalled();
  });
});
