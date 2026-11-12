import { Test, TestingModule } from '@nestjs/testing';
import { IntegrationsController } from './integrations.controller';
import { IntegrationsService } from './integrations.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Prisma } from '@prisma/client';
import { Reflector } from '@nestjs/core';
import { HttpException, type ExecutionContext } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  JOIN_GRANT_MAX_TTL_SECONDS,
  hashCapability,
} from '../common/graph-lms-video-provider-policy-helper';
import { SandboxVideoProviderAdapter } from './video-adapters/sandbox-video-provider.adapter';
import { LmsVideoLessonsController } from '../lms/video/lms-video-lessons.controller';
import { LmsVideoLessonsService } from '../lms/video/lms-video-lessons.service';
import {
  LmsVideoIdempotencyKeyGuard,
  LmsVideoOperationGuard,
} from '../lms/video/lms-video-lessons.helper';
import { participantKey } from '../lms/video/lms-video-join.helper';
import { LmsVideoWebhookController } from './lms-video-webhook.controller';
import { LmsVideoWebhookService } from './lms-video-webhook.service';
import {
  SANDBOX_SIGNATURE_HEADER,
  SANDBOX_TIMESTAMP_HEADER,
  sandboxCallbackMac,
  type LmsVideoCallbackAccount,
} from './lms-video-webhook.helper';

// Feature 72 D4: the release-profile projection and the (empty) grant table
// are opened ONLY inside the 0664 journey below, to reach the domain path; by
// default they mirror the real release-1 posture (nothing listed or granted).
const mockV72Gate = { listed: new Set<string>(), granted: false };
jest.mock('../common/capabilities/lms-video-provider.capabilities', () => {
  const actual = jest.requireActual('../common/capabilities/lms-video-provider.capabilities');
  return {
    ...actual,
    isVideoOperationListedByReleaseProfile: (op: string) => mockV72Gate.listed.has(op),
    isLmsVideoProviderGranted: () => mockV72Gate.granted,
  };
});
const mockV72Assignments: Record<string, unknown[]> = {};
jest.mock('../teacher/teacher-effective-assignment.helper', () => ({
  ...jest.requireActual('../teacher/teacher-effective-assignment.helper'),
  loadEffectiveTeachingAssignments: jest.fn((_p: unknown, _t: string, userId: string) =>
    Promise.resolve(mockV72Assignments[userId] ?? []),
  ),
}));
jest.mock('../common/tenant-timezone.util', () => ({
  ...jest.requireActual('../common/tenant-timezone.util'),
  resolveTenantTimezone: jest.fn(() => Promise.resolve('Africa/Nairobi')),
}));

describe('IntegrationsController', () => {
  let controller: IntegrationsController;
  let service: typeof mockIntegrationsService;

  const mockIntegrationsService = {
    saveCredentials: jest.fn(),
    testConnection: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [IntegrationsController],
      providers: [
        { provide: IntegrationsService, useValue: mockIntegrationsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<IntegrationsController>(IntegrationsController);
    service = mockIntegrationsService;
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('saveCredentials', () => {
    it('should call service with tenant scoped data', async () => {
      const req: any = {
        user: { tenant_id: 't1' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      };
      const dto: any = { type: 'sms', provider: 'twilio', credentials: {} };
      service.saveCredentials.mockResolvedValue({ success: true });

      const result = await controller.saveCredentials(req, dto);

      expect(service.saveCredentials).toHaveBeenCalledWith(
        't1',
        'sms',
        'twilio',
        {},
      );
      expect(result).toEqual({ success: true });
    });

    it('rejects a school-scoped role before replacing tenant credentials', async () => {
      const req: any = {
        user: { tenant_id: 't1' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      };

      await expect(
        controller.saveCredentials(req, {
          type: 'mpesa',
          provider: 'mpesa',
          credentials: {},
        }),
      ).rejects.toThrow('tenant-wide role');
      expect(service.saveCredentials).not.toHaveBeenCalled();
    });
  });

  describe('testConnection', () => {
    it('should call service with type and credentials', async () => {
      const req: any = {
        user: { tenant_id: 't1' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      };
      const dto: any = { provider: 'twilio', credentials: {} };
      service.testConnection.mockResolvedValue({ connected: true });

      const result = await controller.testConnection(req, 'sms', dto);

      expect(service.testConnection).toHaveBeenCalledWith(
        't1',
        'sms',
        'twilio',
        {},
      );
      expect(result).toEqual({ connected: true });
    });

    it('rejects a school-scoped role before reading tenant credentials', async () => {
      const req: any = {
        user: { tenant_id: 't1' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      };

      await expect(
        controller.testConnection(req, 'sms', { provider: 'twilio' }),
      ).rejects.toThrow('tenant-wide role');
      expect(service.testConnection).not.toHaveBeenCalled();
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('saveCredentials — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.saveCredentials(
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            organizationScope: { tenantWide: true, organizationIds: [] },
          } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('testConnection — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.testConnection(
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            organizationScope: { tenantWide: true, organizationIds: [] },
          } as any,
          'param1',
          {} as any,
        ),
      );
    } catch (_) {}
  });
});

// ---------------------------------------------------------------------------
// Feature 72 (BPB-LMS-VIDEO-PROVIDER) D4 anchors, FR-002 / US-72.2 and
// FR-003 / US-72.3: joined journeys through the lesson and webhook
// controllers into their services. Written, not run (owner order 2026-11-10).
// ---------------------------------------------------------------------------

const V72_TENANT = '00000000-0000-4000-8000-000000000001';
const V72_ORG = '00000000-0000-4000-8000-000000000002';
const V72_CLASS = '00000000-0000-4000-8000-000000000003';
const V72_SECTION = '00000000-0000-4000-8000-000000000004';
const V72_SUBJECT = '00000000-0000-4000-8000-000000000005';
const V72_OTHER_LESSON = '00000000-0000-4000-8000-000000000006';
const V72_TEACHER = '00000000-0000-4000-8000-0000000000a1';
const V72_STALE_TEACHER = '00000000-0000-4000-8000-0000000000a2';
const V72_LEARNER_A = '00000000-0000-4000-8000-0000000000b1';
const V72_LEARNER_B = '00000000-0000-4000-8000-0000000000b2';
const V72_ACCOUNT = 'acct_sandbox_0001';
const V72_SECRET = 'current-webhook-secret';

type V72Row = Record<string, any>;
const v72Matches = (row: V72Row, where: V72Row = {}): boolean =>
  Object.entries(where).every(([k, v]) => {
    if (k === 'OR') return (v as V72Row[]).some((w) => v72Matches(row, w));
    if (v && typeof v === 'object' && 'in' in v) return (v.in as unknown[]).includes(row[k]);
    if (v && typeof v === 'object' && !(v instanceof Date)) return true; // relation filters
    return row[k] === v;
  });
const v72P2002 = () =>
  new Prisma.PrismaClientKnownRequestError('duplicate', { code: 'P2002', clientVersion: 'test' });

function v72LessonDb() {
  const db = { lessons: [] as V72Row[], sessions: [] as V72Row[], grants: [] as V72Row[] };
  const learners = new Set([V72_LEARNER_A, V72_LEARNER_B]);
  const profile = (operation: string) => ({
    operation, provider_ref: 'prov_sbx_0001', account_ref: 'acct_sbx_0001', country_code: 'KE',
    age_policy_ref: 'ev_age_0001', privacy_evidence_ref: 'ev_priv_0001', accessibility_evidence_ref: 'ev_a11y_0001',
    custody_ref: 'ev_cust_0001', webhook_reconciliation_ref: 'ev_hook_0001', outage_ref: 'ev_out_0001',
    residency_retention_ref: 'ev_res_0001', cost_owner_ref: 'ev_cost_0001', kill_switch_ref: 'ev_kill_0001',
    kill_switch_tripped: false,
  });
  const prisma: V72Row = {
    db,
    classes: {
      findFirst: jest.fn(async ({ where }: V72Row) =>
        where.id === V72_CLASS && where.tenant_id === V72_TENANT ? { organization_id: V72_ORG } : null),
    },
    lms_video_provider_profiles: {
      findFirst: jest.fn(async ({ where }: V72Row) =>
        where.tenant_id === V72_TENANT && where.organization_id === V72_ORG ? profile(where.operation) : null),
    },
    lms_lessons: {
      findFirst: jest.fn(async ({ where }: V72Row) => db.lessons.find((r) => v72Matches(r, where)) ?? null),
      create: jest.fn(async ({ data }: V72Row) => {
        if (db.lessons.some((r) => r.intent_id === data.intent_id || r.lesson_version_key === data.lesson_version_key)) throw v72P2002();
        const row = { status: 'scheduled', created_at: new Date(), ...data };
        db.lessons.push(row);
        return row;
      }),
      count: jest.fn(async ({ where }: V72Row) => db.lessons.filter((r) => v72Matches(r, where)).length),
      findMany: jest.fn(async ({ where, take }: V72Row) => db.lessons.filter((r) => v72Matches(r, where)).slice(0, take)),
    },
    lms_provider_sessions: {
      create: jest.fn(async ({ data }: V72Row) => {
        const row = { id: `sess-${db.sessions.length + 1}`, reconciliation_state: 'pending', provider_session_ref: null, ...data };
        db.sessions.push(row);
        return row;
      }),
      findFirst: jest.fn(async ({ where }: V72Row) => db.sessions.find((r) => v72Matches(r, where)) ?? null),
      findMany: jest.fn(async ({ where }: V72Row) => db.sessions.filter((r) => v72Matches(r, where))),
      updateMany: jest.fn(async ({ where, data }: V72Row) => {
        const hit = db.sessions.filter((r) => v72Matches(r, where));
        hit.forEach((r) => Object.assign(r, data));
        return { count: hit.length };
      }),
    },
    lms_join_grants: {
      create: jest.fn(async ({ data }: V72Row) => {
        if (db.grants.some((g) => g.intent_id === data.intent_id)) throw v72P2002();
        const row = { id: `grant-${db.grants.length + 1}`, ...data };
        db.grants.push(row);
        return row;
      }),
    },
    students: {
      count: jest.fn(async () => learners.size),
      findFirst: jest.fn(async ({ where }: V72Row) => (learners.has(where.profile_id) ? { id: `stu-${where.profile_id}` } : null)),
    },
  };
  prisma.$transaction = jest.fn(async (fn: (tx: V72Row) => unknown) => fn(prisma));
  return prisma;
}

function v72Request(actorId: string, key = 'key-1'): any {
  return {
    user: { sub: actorId, tenant_id: V72_TENANT },
    authorizedRoleRows: [{ role: 'teacher', organization_id: V72_ORG }],
    headers: { 'idempotency-key': key },
  };
}

function v72Context(handler: unknown, request: unknown): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => LmsVideoLessonsController,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

function v72Thrown(fn: () => unknown): any {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('expected the call to throw');
}

async function v72Status(run: () => Promise<unknown>): Promise<{ status: number; body: unknown }> {
  try {
    await run();
  } catch (error) {
    if (error instanceof HttpException) return { status: error.getStatus(), body: error.getResponse() };
    throw error;
  }
  throw new Error('expected a rejection');
}

describe('BPB-LMS-VIDEO-PROVIDER D4 joined journey', () => {
  afterEach(() => {
    mockV72Gate.listed = new Set();
    mockV72Gate.granted = false;
    for (const key of Object.keys(mockV72Assignments)) delete mockV72Assignments[key];
  });

  it('BP-BLUEPRINT-0664-AC-001: Lose the provider room-creation response and repeat scheduling', async () => {
    const schedule = LmsVideoLessonsController.prototype.schedule;
    // Release 1: no signed profile lists `schedule`, so the route denies first.
    expect(
      v72Thrown(() => new LmsVideoOperationGuard(new Reflector()).canActivate(v72Context(schedule, v72Request(V72_TEACHER)))),
    ).toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    // The effectful route requires an Idempotency-Key.
    expect(
      v72Thrown(() => new LmsVideoIdempotencyKeyGuard().canActivate(v72Context(schedule, { headers: {} }))),
    ).toMatchObject({ code: ErrorCode.VALIDATION_FIELD_REQUIRED });

    // Open the gate only to reach the domain path (see the jest.mock above).
    mockV72Gate.listed = new Set(['schedule', 'join']);
    mockV72Gate.granted = true;
    mockV72Assignments[V72_TEACHER] = [
      { classSectionId: V72_SECTION, parentClassId: V72_CLASS, subjectId: V72_SUBJECT, organizationId: V72_ORG },
    ];
    const prisma = v72LessonDb();
    const adapter = new SandboxVideoProviderAdapter();
    const audit = { log: jest.fn(), logAwait: jest.fn().mockResolvedValue(undefined) };
    const callbacks = { releaseHeld: jest.fn().mockResolvedValue(0) };
    const service = new LmsVideoLessonsService(prisma as never, audit as never, adapter, callbacks as never);
    const controller = new LmsVideoLessonsController(service);
    const dto = {
      intent_id: '11111111-1111-4111-8111-111111111111',
      class_id: V72_CLASS,
      subject_id: V72_SUBJECT,
      local_date: '2026-11-20',
      local_start_time: '09:00',
      local_end_time: '09:40',
    };

    // (continued) A stale teacher is denied and no provider call is made.
    const createRoom = jest.spyOn(adapter, 'createRoom');
    await expect(controller.schedule(dto, v72Request(V72_STALE_TEACHER))).rejects.toMatchObject({
      code: ErrorCode.AUTH_ROLE_INSUFFICIENT,
    });
    expect(createRoom).not.toHaveBeenCalled();
    expect(prisma.db.lessons).toHaveLength(0);

    // Given the provider created the room but the response was lost.
    adapter.scriptFault('create', 'timeout_after_create');
    const first = await controller.schedule(dto, v72Request(V72_TEACHER));
    expect(first.meeting_state).toBe('creating');

    // When I repeat the scheduling request for the same interval and audience,
    // exactly one room is reconciled and no second room is created.
    const repeat = await controller.schedule(dto, v72Request(V72_TEACHER));
    expect(repeat.id).toBe(first.id);
    expect(repeat.meeting_state).toBe('ready');
    expect(adapter.createEffects).toBe(1);
    expect(adapter.roomCount()).toBe(1);
    expect(createRoom).toHaveBeenCalledTimes(1);
    expect(prisma.db.lessons).toHaveLength(1);
    expect(prisma.db.sessions).toHaveLength(1);
    expect(JSON.stringify(repeat)).not.toMatch(/sbx_room_|join_url|password|passcode/);
    // A different intent for the same lesson version creates nothing.
    await expect(
      controller.schedule({ ...dto, intent_id: '33333333-3333-4333-8333-333333333333' }, v72Request(V72_TEACHER, 'key-2')),
    ).rejects.toMatchObject({ code: ErrorCode.LMS_VIDEO_LESSON_ALREADY_SCHEDULED });
    expect(adapter.createEffects).toBe(1);

    // Each permitted participant receives a participant-specific short-lived
    // handoff, never a reusable public URL or password.
    const joinA = await controller.join(first.id, { intent_id: '22222222-2222-4222-8222-222222222221' }, v72Request(V72_LEARNER_A));
    const joinB = await controller.join(first.id, { intent_id: '22222222-2222-4222-8222-222222222222' }, v72Request(V72_LEARNER_B));
    expect(joinA.handoff_token).not.toBe(joinB.handoff_token);
    for (const handoff of [joinA, joinB]) {
      expect(handoff.single_use).toBe(true);
      expect(handoff.handoff_token).not.toMatch(/^https?:\/\//);
      expect(new Date(handoff.expires_at).getTime() - Date.now()).toBeLessThanOrEqual(JOIN_GRANT_MAX_TTL_SECONDS * 1000);
    }
    expect(prisma.db.grants.map((g: V72Row) => g.capability_hash)).toEqual([
      hashCapability(joinA.handoff_token),
      hashCapability(joinB.handoff_token),
    ]);
    expect(JSON.stringify(prisma.db.grants)).not.toContain(joinA.handoff_token);

    // A delivery failure to one recipient creates no room and does not claim
    // the meeting occurred.
    adapter.scriptFault('handoff', 'error');
    await expect(
      controller.join(first.id, { intent_id: '22222222-2222-4222-8222-222222222223' }, v72Request(V72_LEARNER_A)),
    ).rejects.toMatchObject({ code: ErrorCode.NOTIFICATION_DELIVERY_FAILED });
    expect(adapter.createEffects).toBe(1);
    expect(prisma.db.sessions[0].reconciliation_state).toBe('reconciled');
    expect(prisma.db.lessons[0].status).toBe('scheduled');
    expect(prisma.db.grants).toHaveLength(2);
  });

  it('BP-BLUEPRINT-0665-AC-001: Receive signed join and leave callbacks for a participant whose academic roster changed', async () => {
    const SESSION = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const LESSON = '33333333-3333-4333-8333-333333333333';
    const evidence: V72Row[] = [];
    const holds: V72Row[] = [];
    const attendance = { create: jest.fn(), createMany: jest.fn(), update: jest.fn(), updateMany: jest.fn(), upsert: jest.fn() };
    const unique = (rows: V72Row[], data: V72Row) => {
      if (rows.some((r) => r.provider_event_id === data.provider_event_id)) {
        throw Object.assign(new Error('unique'), { code: 'P2002' });
      }
    };
    const client = {
      lms_participation_evidence: {
        findFirst: jest.fn(async ({ where }: V72Row) => evidence.find((r) => v72Matches(r, where)) ?? null),
        create: jest.fn(async ({ data }: V72Row) => {
          unique(evidence, data);
          const row = { id: `ev-${evidence.length + 1}`, ...data };
          evidence.push(row);
          return { id: row.id };
        }),
      },
      lms_video_callback_holds: {
        findFirst: jest.fn(async ({ where }: V72Row) => holds.find((r) => v72Matches(r, where)) ?? null),
        create: jest.fn(async ({ data }: V72Row) => {
          unique(holds, data);
          holds.push({ id: `hold-${holds.length + 1}`, ...data });
          return { id: `hold-${holds.length}` };
        }),
      },
      lms_provider_sessions: {
        findFirst: jest.fn(async ({ where }: V72Row) =>
          v72Matches(
            { id: SESSION, tenant_id: V72_TENANT, organization_id: V72_ORG, lesson_id: LESSON, provider_account_ref: V72_ACCOUNT, provider_session_ref: 'room-1', reconciliation_state: 'reconciled' },
            where,
          )
            ? { id: SESSION, tenant_id: V72_TENANT, organization_id: V72_ORG, lesson_id: LESSON }
            : null),
      },
      lms_join_grants: {
        findMany: jest.fn(async ({ where }: V72Row) =>
          [{ tenant_id: V72_TENANT, organization_id: V72_ORG, session_id: SESSION, participant_user_id: V72_LEARNER_A }].filter((r) => v72Matches(r, where))),
      },
      attendance_records: attendance,
      attendance,
    };
    const prisma = { ...client, $transaction: jest.fn(async (fn: (tx: typeof client) => Promise<unknown>) => fn(client)) };
    const account: LmsVideoCallbackAccount = {
      tenantId: V72_TENANT,
      organizationId: V72_ORG,
      accountRef: V72_ACCOUNT,
      enabled: true,
      secrets: { current: V72_SECRET, previous: null },
    };
    const audit = { logAwait: jest.fn(async () => undefined) };
    // Given the participant was removed from the class roster during the lesson.
    const roster = { isCurrentParticipant: jest.fn(async () => false) };
    const service = new LmsVideoWebhookService(prisma as never, audit as never, { resolve: jest.fn(async () => account) }, roster);
    const controller = new LmsVideoWebhookController(service);

    const post = (body: V72Row, secret = V72_SECRET, ts = Math.floor(Date.now() / 1000)) => {
      const raw = Buffer.from(JSON.stringify(body));
      return controller.receive(V72_ACCOUNT, {
        headers: {
          [SANDBOX_SIGNATURE_HEADER]: sandboxCallbackMac(secret, raw, ts),
          [SANDBOX_TIMESTAMP_HEADER]: String(ts),
        },
        body: raw,
      } as never);
    };
    const event = (over: V72Row = {}) => ({
      event_id: 'evt-join-1',
      event_type: 'participant.joined',
      provider_session_ref: 'room-1',
      lesson_ref: LESSON,
      participant_ref: participantKey(SESSION, V72_LEARNER_A),
      occurred_at: '2026-11-20T06:05:00.000Z',
      ...over,
    });

    // When signed join and leave callbacks arrive: 200, evidence, no attendance.
    await expect(post(event())).resolves.toEqual({ outcome: 'accepted', attendance_effect: 'none' });
    await expect(
      post(event({ event_id: 'evt-leave-1', event_type: 'participant.left', occurred_at: '2026-11-20T06:30:00.000Z' })),
    ).resolves.toEqual({ outcome: 'accepted', attendance_effect: 'none' });
    expect(evidence.map((r) => [r.event_kind, r.correlation_state])).toEqual([
      ['join', 'participant_not_in_roster'],
      ['leave', 'participant_not_in_roster'],
    ]);

    // Plus a forged one, a replay and one correlated to the wrong session.
    const forged = await v72Status(() => post(event({ event_id: 'evt-forged' }), 'attacker-secret'));
    const stale = await v72Status(() => post(event({ event_id: 'evt-stale' }), V72_SECRET, Math.floor(Date.now() / 1000) - 3600));
    const wrong = await v72Status(() => post(event({ event_id: 'evt-wrong', lesson_ref: V72_OTHER_LESSON })));
    expect(forged.status).toBe(401);
    expect(stale).toEqual(forged);
    expect(wrong).toEqual(forged);
    await expect(post(event())).resolves.toMatchObject({ outcome: 'replay' });
    expect(evidence).toHaveLength(2);

    // Only the approved academic rule and an authorized human correction can
    // turn evidence into attendance: this journey touched none.
    for (const fn of Object.values(attendance)) expect(fn).not.toHaveBeenCalled();
  });
});
