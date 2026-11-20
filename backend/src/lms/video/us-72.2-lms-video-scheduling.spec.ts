/**
 * BPB-LMS-VIDEO-PROVIDER US-72.2 (BP-BLUEPRINT-0664-AC-001) behaviour spec:
 * "Schedule one lesson room and hand out private joins".
 *
 * Written per the 2026-11-10 owner order; NOT run until the platform is coded.
 * The release-profile projection and grant table are mocked open ONLY to
 * reach the domain path (release 1 lists no video operation).
 */
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  JOIN_GRANT_MAX_TTL_SECONDS,
  hashCapability,
} from '../../common/graph-lms-video-provider-policy-helper';
import { SandboxVideoProviderAdapter } from '../../integrations/video-adapters/sandbox-video-provider.adapter';
import { LmsVideoLessonsService } from './lms-video-lessons.service';
import type { LmsVideoActor } from './lms-video-lessons.helper';

const mockGate = { listed: new Set<string>(), granted: true };
jest.mock('../../common/capabilities/lms-video-provider.capabilities', () => {
  const actual = jest.requireActual(
    '../../common/capabilities/lms-video-provider.capabilities',
  );
  return {
    ...actual,
    isVideoOperationListedByReleaseProfile: (op: string) =>
      mockGate.listed.has(op),
    isLmsVideoProviderGranted: () => mockGate.granted,
  };
});

const TENANT = '00000000-0000-4000-8000-000000000001';
const ORG = '00000000-0000-4000-8000-000000000002';
const FOREIGN_ORG = '00000000-0000-4000-8000-000000000009';
const CLASS = '00000000-0000-4000-8000-000000000003';
const SECTION = '00000000-0000-4000-8000-000000000004';
const SUBJECT = '00000000-0000-4000-8000-000000000005';
const TEACHER = '00000000-0000-4000-8000-0000000000a1';
const STALE_TEACHER = '00000000-0000-4000-8000-0000000000a2';
const LEARNER_A = '00000000-0000-4000-8000-0000000000b1';
const LEARNER_B = '00000000-0000-4000-8000-0000000000b2';
const OUTSIDER = '00000000-0000-4000-8000-0000000000c1';

const mockAssignments: Record<string, unknown[]> = {
  [TEACHER]: [
    {
      classSectionId: SECTION,
      parentClassId: CLASS,
      subjectId: SUBJECT,
      organizationId: ORG,
    },
  ],
};
jest.mock('../../teacher/teacher-effective-assignment.helper', () => ({
  loadEffectiveTeachingAssignments: jest.fn(
    (_p: unknown, _t: string, userId: string) =>
      Promise.resolve(mockAssignments[userId] ?? []),
  ),
}));
jest.mock('../../common/tenant-timezone.util', () => ({
  ...jest.requireActual('../../common/tenant-timezone.util'),
  resolveTenantTimezone: jest.fn(() => Promise.resolve('Africa/Nairobi')),
}));

type Row = Record<string, any>;
const matches = (row: Row, where: Row = {}): boolean =>
  Object.entries(where).every(([k, v]) => {
    if (k === 'OR') return (v as Row[]).some((w) => matches(row, w));
    if (v && typeof v === 'object' && 'in' in v)
      return (v.in as unknown[]).includes(row[k]);
    if (v && typeof v === 'object' && !(v instanceof Date)) return true; // relation filters
    return row[k] === v;
  });
const p2002 = () =>
  new Prisma.PrismaClientKnownRequestError('duplicate', {
    code: 'P2002',
    clientVersion: 'test',
  });

function prismaDouble() {
  const db = {
    lessons: [] as Row[],
    sessions: [] as Row[],
    grants: [] as Row[],
  };
  const learners = new Set([LEARNER_A, LEARNER_B]);
  const fullProfile = (operation: string) => ({
    operation,
    provider_ref: 'prov_sbx_0001',
    account_ref: 'acct_sbx_0001',
    country_code: 'KE',
    age_policy_ref: 'ev_age_0001',
    privacy_evidence_ref: 'ev_priv_0001',
    accessibility_evidence_ref: 'ev_a11y_0001',
    custody_ref: 'ev_cust_0001',
    webhook_reconciliation_ref: 'ev_hook_0001',
    outage_ref: 'ev_out_0001',
    residency_retention_ref: 'ev_res_0001',
    cost_owner_ref: 'ev_cost_0001',
    kill_switch_ref: 'ev_kill_0001',
    kill_switch_tripped: false,
  });
  const prisma: Row = {
    db,
    reads: 0,
    classes: {
      findFirst: jest.fn(async ({ where }: Row) => {
        prisma.reads++;
        return where.id === CLASS &&
          where.tenant_id === TENANT &&
          (!where.organization_id || where.organization_id.in.includes(ORG))
          ? { organization_id: ORG }
          : null;
      }),
    },
    lms_video_provider_profiles: {
      findFirst: jest.fn(async ({ where }: Row) => {
        prisma.reads++;
        return where.tenant_id === TENANT && where.organization_id === ORG
          ? fullProfile(where.operation)
          : null;
      }),
    },
    lms_lessons: {
      findFirst: jest.fn(async ({ where }: Row) => {
        prisma.reads++;
        return db.lessons.find((r) => matches(r, where)) ?? null;
      }),
      create: jest.fn(async ({ data }: Row) => {
        if (
          db.lessons.some(
            (r) =>
              r.intent_id === data.intent_id ||
              r.lesson_version_key === data.lesson_version_key,
          )
        )
          throw p2002();
        const row = { status: 'scheduled', created_at: new Date(), ...data };
        db.lessons.push(row);
        return row;
      }),
      count: jest.fn(
        async ({ where }: Row) =>
          db.lessons.filter((r) => matches(r, where)).length,
      ),
      findMany: jest.fn(async ({ where, take }: Row) =>
        db.lessons.filter((r) => matches(r, where)).slice(0, take),
      ),
    },
    lms_provider_sessions: {
      create: jest.fn(async ({ data }: Row) => {
        const row = {
          id: `sess-${db.sessions.length + 1}`,
          reconciliation_state: 'pending',
          provider_session_ref: null,
          ...data,
        };
        db.sessions.push(row);
        return row;
      }),
      findFirst: jest.fn(
        async ({ where }: Row) =>
          db.sessions.find((r) => matches(r, where)) ?? null,
      ),
      findMany: jest.fn(async ({ where }: Row) =>
        db.sessions.filter((r) => matches(r, where)),
      ),
      updateMany: jest.fn(async ({ where, data }: Row) => {
        const hit = db.sessions.filter((r) => matches(r, where));
        hit.forEach((r) => Object.assign(r, data));
        return { count: hit.length };
      }),
    },
    lms_join_grants: {
      create: jest.fn(async ({ data }: Row) => {
        if (db.grants.some((g) => g.intent_id === data.intent_id))
          throw p2002();
        const row = { id: `grant-${db.grants.length + 1}`, ...data };
        db.grants.push(row);
        return row;
      }),
    },
    students: {
      count: jest.fn(async () => learners.size),
      findFirst: jest.fn(async ({ where }: Row) =>
        learners.has(where.profile_id)
          ? { id: `stu-${where.profile_id}` }
          : null,
      ),
    },
    $transaction: jest.fn(async (fn: (tx: Row) => unknown) => fn(prisma)),
  };
  return prisma;
}

const actorOf = (actorId: string, organizationIds = [ORG]): LmsVideoActor => ({
  tenantId: TENANT,
  actorId,
  roleRows: organizationIds.map((organization_id) => ({
    role: 'teacher',
    organization_id,
  })),
  scope: { tenantWide: false, organizationIds },
});
const scheduleDto = (intent_id = '11111111-1111-4111-8111-111111111111') => ({
  intent_id,
  class_id: CLASS,
  subject_id: SUBJECT,
  local_date: '2026-11-20',
  local_start_time: '09:00',
  local_end_time: '09:40',
});
const joinDto = (n: number) => ({
  intent_id: `22222222-2222-4222-8222-22222222222${n}`,
});

function setup() {
  const prisma = prismaDouble();
  const adapter = new SandboxVideoProviderAdapter();
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  const callbacks = { releaseHeld: jest.fn().mockResolvedValue(0) };
  const service = new LmsVideoLessonsService(
    prisma as never,
    audit as never,
    adapter,
    callbacks as never,
  );
  return { prisma, adapter, audit, service, callbacks };
}

// Pin only Date so the fixed 2026-11-20 lesson is always in the future of the code under test's clock
// (lms-video-lessons.service.ts reads new Date() for the join window). Timers stay real.
const PINNED_NOW = new Date('2026-11-20T06:00:00Z');
const PIN_ALL_BUT_DATE = [
  'hrtime',
  'nextTick',
  'performance',
  'queueMicrotask',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
  'setImmediate',
  'clearImmediate',
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
] as const;
beforeEach(() =>
  jest.useFakeTimers({ now: PINNED_NOW, doNotFake: [...PIN_ALL_BUT_DATE] }),
);
afterEach(() => jest.useRealTimers());

describe('US-72.2 Schedule one lesson room and hand out private joins', () => {
  beforeEach(() => {
    mockGate.listed = new Set(['schedule', 'join']);
    mockGate.granted = true;
  });

  it('BP-BLUEPRINT-0664-AC-001: Lose the provider room-creation response and repeat scheduling', async () => {
    const { service, adapter, prisma } = setup();
    // Given the provider created a room but the response was lost.
    adapter.scriptFault('create', 'timeout_after_create');
    const lost = await service.schedule(
      actorOf(TEACHER),
      'key-1',
      scheduleDto(),
    );
    expect(lost.meeting_state).toBe('creating'); // the timeout stays indeterminate

    // When the teacher repeats the request for the same interval and audience.
    const repeat = await service.schedule(
      actorOf(TEACHER),
      'key-1',
      scheduleDto(),
    );

    // Then exactly one room is reconciled and no second room is created.
    expect(repeat.id).toBe(lost.id);
    expect(repeat.meeting_state).toBe('ready');
    expect(adapter.createEffects).toBe(1);
    expect(adapter.roomCount()).toBe(1);
    expect(prisma.db.sessions).toHaveLength(1);

    // And each permitted participant receives a participant-specific short-lived handoff.
    const a = await service.join(actorOf(LEARNER_A), lost.id, joinDto(1));
    const b = await service.join(actorOf(LEARNER_B), lost.id, joinDto(2));
    expect(a.handoff_token).not.toBe(b.handoff_token);
    for (const handoff of [a, b]) {
      expect(handoff.single_use).toBe(true);
      expect(handoff.handoff_token).not.toMatch(/^https?:\/\/|password/i);
      expect(
        new Date(handoff.expires_at).getTime() - Date.now(),
      ).toBeLessThanOrEqual(JOIN_GRANT_MAX_TTL_SECONDS * 1000);
    }
    const grants = prisma.db.grants as Row[];
    expect(grants.map((g) => g.participant_user_id)).toEqual([
      LEARNER_A,
      LEARNER_B,
    ]);
    expect(grants.map((g) => g.capability_hash)).toEqual([
      hashCapability(a.handoff_token),
      hashCapability(b.handoff_token),
    ]);
    for (const grant of grants)
      expect(JSON.stringify(grant)).not.toContain(a.handoff_token);

    // And a delivery failure to one recipient creates no room and claims no meeting.
    adapter.scriptFault('handoff', 'error');
    await expect(
      service.join(actorOf(LEARNER_A), lost.id, joinDto(3)),
    ).rejects.toMatchObject({
      code: ErrorCode.NOTIFICATION_DELIVERY_FAILED,
    });
    expect(adapter.createEffects).toBe(1);
    expect(adapter.roomCount()).toBe(1);
    expect(prisma.db.grants).toHaveLength(2);
    expect(prisma.db.lessons[0].status).toBe('scheduled');
    expect(prisma.db.sessions[0].reconciliation_state).toBe('reconciled');
  });

  it('US-72.2: the delivery failure to one recipient does not stop another recipient joining the same room', async () => {
    const { service, adapter } = setup();
    const lesson = await service.schedule(
      actorOf(TEACHER),
      'key-1',
      scheduleDto(),
    );
    adapter.scriptFault('handoff', 'error');
    await expect(
      service.join(actorOf(LEARNER_A), lesson.id, joinDto(1)),
    ).rejects.toMatchObject({
      code: ErrorCode.NOTIFICATION_DELIVERY_FAILED,
    });
    const b = await service.join(actorOf(LEARNER_B), lesson.id, joinDto(2));
    expect(b.lesson_id).toBe(lesson.id);
    expect(adapter.createEffects).toBe(1);
  });

  it('US-72.2: A non-teacher or stale teacher cannot schedule (no provider call is made)', async () => {
    const { service, adapter, prisma, audit } = setup();
    const createRoom = jest.spyOn(adapter, 'createRoom');
    for (const who of [OUTSIDER, STALE_TEACHER]) {
      await expect(
        service.schedule(actorOf(who), 'key-1', scheduleDto()),
      ).rejects.toMatchObject({
        code: ErrorCode.AUTH_ROLE_INSUFFICIENT,
      });
    }
    expect(createRoom).not.toHaveBeenCalled();
    expect(prisma.db.lessons).toHaveLength(0);
    expect(prisma.db.sessions).toHaveLength(0);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: {
          event: 'lesson_schedule_denied',
          reason: 'assignment_not_current',
        },
      }),
    );
  });

  it('US-72.2: a teacher of a foreign school cannot schedule this class', async () => {
    const { service, adapter } = setup();
    await expect(
      service.schedule(actorOf(TEACHER, [FOREIGN_ORG]), 'key-1', scheduleDto()),
    ).rejects.toBeDefined();
    expect(adapter.createEffects).toBe(0);
  });

  it('US-72.2: a join capability is bound to its participant; a non-participant is denied', async () => {
    const { service, prisma } = setup();
    const lesson = await service.schedule(
      actorOf(TEACHER),
      'key-1',
      scheduleDto(),
    );
    await expect(
      service.join(actorOf(OUTSIDER), lesson.id, joinDto(1)),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_VIDEO_JOIN_DENIED,
    });
    expect(prisma.db.grants).toHaveLength(0);
  });

  it('US-72.2: while the room is still indeterminate nobody receives a join', async () => {
    const { service, adapter } = setup();
    adapter.scriptFault('create', 'timeout_after_create');
    const lesson = await service.schedule(
      actorOf(TEACHER),
      'key-1',
      scheduleDto(),
    );
    await expect(
      service.join(actorOf(LEARNER_A), lesson.id, joinDto(1)),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_VIDEO_JOIN_DENIED,
      details: { reason: 'not_available' },
    });
  });
});
