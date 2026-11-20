/**
 * BPB-LMS-VIDEO-PROVIDER FR-002 / US-72.2 behaviour spec (written, not run:
 * owner order 2026-11-10 - tests run only after the whole platform is coded).
 *
 * Drives the service against the sandbox provider test double and an
 * in-memory Prisma double. The release-profile projection and the grant table
 * are mocked open ONLY to reach the domain path; the first case proves the
 * real release-1 posture (nothing listed) denies before any domain read.
 */
import { Prisma } from '@prisma/client';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  JOIN_GRANT_MAX_TTL_SECONDS,
  hashCapability,
} from '../../common/graph-lms-video-provider-policy-helper';
import { SandboxVideoProviderAdapter } from '../../integrations/video-adapters/sandbox-video-provider.adapter';
import { LmsVideoLessonsService } from './lms-video-lessons.service';
import {
  LMS_VIDEO_OPERATION_KEY,
  LmsVideoIdempotencyKeyGuard,
  LmsVideoOperationGuard,
  type LmsVideoActor,
} from './lms-video-lessons.helper';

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

function contextFor(
  operation: string | undefined,
  headers: Row = {},
): ExecutionContext {
  const handler = () => undefined;
  if (operation)
    Reflect.defineMetadata(LMS_VIDEO_OPERATION_KEY, operation, handler);
  return {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ headers }) }),
  } as unknown as ExecutionContext;
}

function thrown(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('expected the call to throw');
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

describe('LmsVideoLessons FR-002 / US-72.2', () => {
  beforeEach(() => {
    mockGate.listed = new Set(['schedule', 'join']);
    mockGate.granted = true;
  });

  it('FR-002: with the release-1 profile (no video operation listed) every route denies before any domain read', () => {
    mockGate.listed = new Set();
    const guard = new LmsVideoOperationGuard(new Reflector());
    for (const op of ['schedule', 'join', undefined]) {
      expect(thrown(() => guard.canActivate(contextFor(op)))).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
      });
    }
  });

  it('FR-002: an effectful video route without an Idempotency-Key is refused', () => {
    const guard = new LmsVideoIdempotencyKeyGuard();
    expect(
      thrown(() => guard.canActivate(contextFor('schedule'))),
    ).toMatchObject({
      code: ErrorCode.VALIDATION_FIELD_REQUIRED,
    });
    expect(
      guard.canActivate(contextFor('schedule', { 'idempotency-key': 'k-1' })),
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0664-AC-001: Lose the provider room-creation response and repeat scheduling', async () => {
    const { service, adapter, prisma } = setup();
    adapter.scriptFault('create', 'timeout_after_create');

    const first = await service.schedule(
      actorOf(TEACHER),
      'key-1',
      scheduleDto(),
    );
    expect(first.meeting_state).toBe('creating'); // a timeout is indeterminate, never success
    expect(prisma.db.sessions[0].reconciliation_state).toBe('indeterminate');

    const repeat = await service.schedule(
      actorOf(TEACHER),
      'key-1',
      scheduleDto(),
    );
    expect(repeat.id).toBe(first.id);
    expect(repeat.meeting_state).toBe('ready');
    expect(adapter.createEffects).toBe(1); // exactly one room reconciled, no second room
    expect(adapter.roomCount()).toBe(1);
    expect(prisma.db.lessons).toHaveLength(1);
    expect(prisma.db.sessions).toHaveLength(1);
    expect(JSON.stringify(repeat)).not.toMatch(
      /sbx_room_|provider_session|join_url|password/,
    );

    // Each permitted participant gets a distinct, short-lived, participant-bound handoff.
    const a = await service.join(actorOf(LEARNER_A), first.id, joinDto(1));
    const b = await service.join(actorOf(LEARNER_B), first.id, joinDto(2));
    expect(a.handoff_token).not.toBe(b.handoff_token);
    expect(a.handoff_token).not.toMatch(/^https?:\/\//);
    for (const grant of prisma.db.grants) {
      expect(grant.capability_hash).toMatch(/^[0-9a-f]{64}$/);
      expect([
        hashCapability(a.handoff_token),
        hashCapability(b.handoff_token),
      ]).toContain(grant.capability_hash);
      expect(JSON.stringify(grant)).not.toContain(a.handoff_token);
      expect(
        grant.expires_at.getTime() - grant.issued_at.getTime(),
      ).toBeLessThanOrEqual(JOIN_GRANT_MAX_TTL_SECONDS * 1000);
    }
    expect(prisma.db.grants.map((g: Row) => g.participant_user_id)).toEqual([
      LEARNER_A,
      LEARNER_B,
    ]);

    // A delivery failure to one recipient creates no room and claims nothing.
    adapter.scriptFault('handoff', 'error');
    await expect(
      service.join(actorOf(LEARNER_A), first.id, joinDto(3)),
    ).rejects.toMatchObject({
      code: ErrorCode.NOTIFICATION_DELIVERY_FAILED,
    });
    expect(adapter.createEffects).toBe(1);
    expect(prisma.db.sessions[0].reconciliation_state).toBe('reconciled');
    expect(prisma.db.grants).toHaveLength(2);
  });

  it('US-72.2: a different Idempotency-Key for the same lesson version answers LESSON_ALREADY_SCHEDULED and creates nothing', async () => {
    const { service, adapter, prisma } = setup();
    const first = await service.schedule(
      actorOf(TEACHER),
      'key-1',
      scheduleDto(),
    );
    await expect(
      service.schedule(
        actorOf(TEACHER),
        'key-2',
        scheduleDto('33333333-3333-4333-8333-333333333333'),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_VIDEO_LESSON_ALREADY_SCHEDULED,
      details: { lesson_id: first.id },
    });
    await expect(
      service.schedule(actorOf(TEACHER), 'key-2', scheduleDto()),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_VIDEO_LESSON_ALREADY_SCHEDULED,
    });
    expect(prisma.db.lessons).toHaveLength(1);
    expect(adapter.createEffects).toBe(1);
  });

  it('US-72.2: A non-teacher or stale teacher cannot schedule and no provider call is made', async () => {
    const { service, adapter, prisma, audit } = setup();
    const createRoom = jest.spyOn(adapter, 'createRoom');
    await expect(
      service.schedule(actorOf(STALE_TEACHER), 'key-1', scheduleDto()),
    ).rejects.toMatchObject({
      code: ErrorCode.AUTH_ROLE_INSUFFICIENT,
    });
    expect(createRoom).not.toHaveBeenCalled();
    expect(prisma.db.lessons).toHaveLength(0);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: {
          event: 'lesson_schedule_denied',
          reason: 'assignment_not_current',
        },
      }),
    );
  });

  it('FR-002: with no capability grant (OWNER-GRANT-001 undecided) scheduling is denied', async () => {
    mockGate.granted = false;
    const { service, adapter } = setup();
    await expect(
      service.schedule(actorOf(TEACHER), 'key-1', scheduleDto()),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_VIDEO_CAPABILITY_NOT_GRANTED,
    });
    expect(adapter.createEffects).toBe(0);
  });

  it('US-72.2: join answers JOIN_DENIED for a non-member and 404 for a foreign school', async () => {
    const { service } = setup();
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
    await expect(
      service.join(actorOf(LEARNER_A, [FOREIGN_ORG]), lesson.id, joinDto(2)),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  });

  it('US-72.2: join is denied while the provider room is still indeterminate', async () => {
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

  it('US-72.2: a reused join intent is refused, never replayed from storage', async () => {
    const { service } = setup();
    const lesson = await service.schedule(
      actorOf(TEACHER),
      'key-1',
      scheduleDto(),
    );
    await service.join(actorOf(LEARNER_A), lesson.id, joinDto(1));
    await expect(
      service.join(actorOf(LEARNER_A), lesson.id, joinDto(1)),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_VIDEO_JOIN_DENIED,
      details: { reason: 'intent_already_used' },
    });
  });

  it('FR-002: the lesson list is scoped by assignment and never returns provider ids or join material', async () => {
    const { service } = setup();
    await service.schedule(actorOf(TEACHER), 'key-1', scheduleDto());
    const page = await service.list(actorOf(TEACHER), { limit: 100 });
    expect(page.data).toHaveLength(1);
    expect(page.meta.total).toBe(1);
    expect(page.data[0].meeting_state).toBe('ready');
    expect(Object.keys(page.data[0])).not.toEqual(
      expect.arrayContaining([
        'provider_session_ref',
        'idempotency_key',
        'handoff_token',
      ]),
    );
    const outsider = await service.list(actorOf(STALE_TEACHER), {});
    expect(outsider.data).toHaveLength(0);
    expect(outsider.meta.limit).toBe(25);
  });
});
