/**
 * BPB-LMS-VIDEO-PROVIDER D5 acceptance anchors (Test Coverage Map):
 *   graph-lms-video-provider acceptance BP-BLUEPRINT-0663-AC-001 .. 0667-AC-001
 *
 * Each case walks one Gherkin scenario of features/feature-72-lms-video-provider.md
 * end to end through the feature-72 controllers and services, against
 * in-memory partitions and the sandbox provider adapter (no network, no keys).
 * The release-profile projection and the empty grant table are opened ONLY in
 * the 0664 case, to reach its domain path; every other case runs the real
 * release-1 posture (no video operation listed, no capability granted).
 *
 * Written per the 2026-11-10 owner order; NOT run by the coder.
 */
import { Prisma } from '@prisma/client';
import { Reflector } from '@nestjs/core';
import {
  HttpException,
  type CallHandler,
  type ExecutionContext,
} from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import {
  JOIN_GRANT_MAX_TTL_SECONDS,
  VIDEO_APPROVAL_INPUTS,
  VIDEO_OPERATIONS,
  hashCapability,
  type VideoProviderProfileFacts,
} from './graph-lms-video-provider-policy-helper';
import type { ActorOrganizationScope } from './organization-scope.helper';
import { SandboxVideoProviderAdapter } from '../integrations/video-adapters/sandbox-video-provider.adapter';
import { LmsVideoProviderController } from '../integrations/lms-video-provider.controller';
import { LmsVideoProviderProfileService } from '../integrations/lms-video-provider-profile.service';
import {
  LmsVideoCapabilityGuard,
  type LmsVideoRequest,
} from '../integrations/lms-video-provider.helper';
import { LmsVideoWebhookController } from '../integrations/lms-video-webhook.controller';
import { LmsVideoWebhookService } from '../integrations/lms-video-webhook.service';
import {
  SANDBOX_SIGNATURE_HEADER,
  SANDBOX_TIMESTAMP_HEADER,
  sandboxCallbackMac,
  type LmsVideoCallbackAccount,
} from '../integrations/lms-video-webhook.helper';
import { LmsVideoLessonsController } from '../lms/video/lms-video-lessons.controller';
import { LmsVideoLessonsService } from '../lms/video/lms-video-lessons.service';
import { LmsVideoOperationGuard } from '../lms/video/lms-video-lessons.helper';
import {
  participantKey,
  persistJoinGrant,
} from '../lms/video/lms-video-join.helper';
import {
  NoAdmittedRecordingOperation,
  NoVideoRecordingCapabilityGrants,
  VideoRecordingAuthority,
} from '../lms/video-recording/video-recording-authority.helper';
import { VideoRecordingConsentController } from '../lms/video-recording/video-recording-consent.controller';
import { VideoRecordingConsentService } from '../lms/video-recording/video-recording-consent.service';
import { VideoRecordingController } from '../lms/video-recording/video-recording.controller';
import {
  quarantineAcceptedBytes,
  recordingAccessForAbsentLearner,
} from '../lms/video-recording/video-recording-quarantine.helper';
import { VideoRecordingService } from '../lms/video-recording/video-recording.service';
import { LmsMaterialsCreateService } from '../lms/lms-materials-create.service';
import { mapCreatedCourseMaterial } from '../lms/lms-material-create.helper';
import {
  LmsVideoContractInterceptor,
  LmsVideoContractPipe,
} from '../lms/lms-video-contract.guard';

const mockGate = { listed: new Set<string>(), granted: false };
jest.mock('./capabilities/lms-video-provider.capabilities', () => {
  const actual = jest.requireActual(
    './capabilities/lms-video-provider.capabilities',
  );
  return {
    ...actual,
    isVideoOperationListedByReleaseProfile: (op: string) =>
      mockGate.listed.has(op),
    isLmsVideoProviderGranted: () => mockGate.granted,
  };
});
const mockAssignments: Record<string, unknown[]> = {};
jest.mock('../teacher/teacher-effective-assignment.helper', () => ({
  ...jest.requireActual('../teacher/teacher-effective-assignment.helper'),
  loadEffectiveTeachingAssignments: jest.fn(
    (_p: unknown, _t: string, userId: string) =>
      Promise.resolve(mockAssignments[userId] ?? []),
  ),
}));
jest.mock('./tenant-timezone.util', () => ({
  ...jest.requireActual('./tenant-timezone.util'),
  resolveTenantTimezone: jest.fn(() => Promise.resolve('Africa/Nairobi')),
}));

const TENANT = '00000000-0000-4000-8000-000000000001';
const ORG = '00000000-0000-4000-8000-000000000002';
const CLASS = '00000000-0000-4000-8000-000000000003';
const SECTION = '00000000-0000-4000-8000-000000000004';
const SUBJECT = '00000000-0000-4000-8000-000000000005';
const LESSON = '00000000-0000-4000-8000-000000000006';
const OTHER_LESSON = '00000000-0000-4000-8000-000000000007';
const SESSION = '00000000-0000-4000-8000-000000000008';
const TEACHER = '00000000-0000-4000-8000-0000000000a1';
const STALE_TEACHER = '00000000-0000-4000-8000-0000000000a2';
const DPO = '00000000-0000-4000-8000-0000000000a3';
const LEARNER_A = '00000000-0000-4000-8000-0000000000b1';
const LEARNER_B = '00000000-0000-4000-8000-0000000000b2';
const ACCOUNT = 'acct_sandbox_0001';
const SECRET = 'current-webhook-secret';
const intent = (n: number) =>
  `11111111-1111-4111-8111-1111111111${String(n).padStart(2, '0')}`;

type Row = Record<string, any>;
const matches = (row: Row, where: Row = {}): boolean =>
  Object.entries(where).every(([k, v]) => {
    if (k === 'OR') return (v as Row[]).some((w) => matches(row, w));
    if (v && typeof v === 'object' && 'in' in v)
      return (v.in as unknown[]).includes(row[k]);
    if (v && typeof v === 'object' && !(v instanceof Date)) return true; // relation filters
    return (row[k] ?? null) === v;
  });
const latest = (rows: Row[], where: Row) =>
  [...rows].reverse().find((r) => matches(r, where)) ?? null;
const updater = (rows: Row[]) =>
  jest.fn(async ({ where, data }: Row) => {
    const hit = rows.filter((r) => matches(r, where));
    hit.forEach((r) => Object.assign(r, data));
    return { count: hit.length };
  });
const p2002 = () =>
  new Prisma.PrismaClientKnownRequestError('duplicate', {
    code: 'P2002',
    clientVersion: 'test',
  });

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

function context(
  handler: unknown,
  klass: unknown,
  request: unknown,
): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => klass,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

async function codeOf(run: () => unknown): Promise<string | undefined> {
  try {
    await run();
  } catch (error) {
    if (error instanceof DomainException) return error.code;
    throw error;
  }
  return undefined;
}

async function refusal(run: () => Promise<unknown>): Promise<DomainException> {
  try {
    await run();
  } catch (error) {
    if (error instanceof DomainException) return error;
    throw error;
  }
  throw new Error('expected a refusal');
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

describe('graph-lms-video-provider acceptance', () => {
  afterEach(() => {
    mockGate.listed = new Set();
    mockGate.granted = false;
    for (const key of Object.keys(mockAssignments)) delete mockAssignments[key];
  });

  it('BP-BLUEPRINT-0663-AC-001: Install a video SDK without current provider account, privacy or accessibility evidence', async () => {
    // Given a provider SDK is installed and no current account, privacy or
    // accessibility evidence is recorded.
    const adapter = new SandboxVideoProviderAdapter();
    expect(adapter).toBeDefined();
    const rows = VIDEO_OPERATIONS.map((operation) => ({
      ...fullProfile(operation),
      provider_ref: 'Zoom',
      account_ref: null,
      privacy_evidence_ref: null,
      accessibility_evidence_ref: null,
    }));
    const prisma = {
      lms_video_provider_profiles: {
        findMany: jest.fn().mockResolvedValue(rows),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: ORG }]),
      },
      lms_lessons: { findFirst: jest.fn() },
      lms_recordings: { create: jest.fn() },
    };

    // When a teacher tries to schedule, join or record, nothing is enabled.
    const operationGuard = new LmsVideoOperationGuard(new Reflector());
    for (const handler of [
      LmsVideoLessonsController.prototype.schedule,
      LmsVideoLessonsController.prototype.join,
    ]) {
      expect(
        await codeOf(() =>
          operationGuard.canActivate(
            context(handler, LmsVideoLessonsController, { headers: {} }),
          ),
        ),
      ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    }
    const recordings = new VideoRecordingService(
      prisma as never,
      new VideoRecordingAuthority(
        new NoVideoRecordingCapabilityGrants(),
        new NoAdmittedRecordingOperation(),
      ),
    );
    expect(
      await codeOf(() =>
        recordings.start({ tenantId: TENANT, actorId: TEACHER }, LESSON, {
          intent_id: intent(1),
        }),
      ),
    ).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(prisma.lms_lessons.findFirst).not.toHaveBeenCalled();

    // The profile view is itself capability-gated (deny by default) ...
    const request = {
      user: { sub: DPO, tenant_id: TENANT },
      query: {},
    } as unknown as LmsVideoRequest;
    expect(
      await codeOf(() =>
        new LmsVideoCapabilityGuard(
          new Reflector(),
          prisma as never,
        ).canActivate(
          context(
            LmsVideoProviderController.prototype.profile,
            LmsVideoProviderController,
            request,
          ),
        ),
      ),
    ).toBe(ErrorCode.LMS_VIDEO_CAPABILITY_NOT_GRANTED);

    // ... and, once admitted, names the missing evidence for every operation;
    // the brand supplies none of it.
    const admitted = {
      userId: DPO,
      tenantId: TENANT,
      organizationId: ORG,
      operation: 'lms-video-provider.profile.read' as const,
    };
    request.lmsVideoActor = admitted;
    const view = await new LmsVideoProviderController(
      new LmsVideoProviderProfileService(prisma as never),
    ).profile(request, {});
    for (const op of view.operations) {
      expect(op.enabled).toBe(false);
      expect(op.missing).toEqual([
        'release_profile',
        'account',
        'privacy',
        'accessibility',
      ]);
    }

    // Each omitted required input independently keeps its dependent operation
    // disabled and is named (release profile also missing in release 1).
    const stored = VIDEO_APPROVAL_INPUTS.filter((i) => i !== 'release_profile');
    const field: Record<string, string> = {
      provider: 'provider_ref',
      account: 'account_ref',
      country: 'country_code',
      age: 'age_policy_ref',
      privacy: 'privacy_evidence_ref',
      accessibility: 'accessibility_evidence_ref',
      credential_custody: 'custody_ref',
      webhook_reconciliation: 'webhook_reconciliation_ref',
      outage: 'outage_ref',
      residency_retention: 'residency_retention_ref',
      cost_owner: 'cost_owner_ref',
      kill_switch: 'kill_switch_ref',
    };
    for (const input of stored) {
      prisma.lms_video_provider_profiles.findMany.mockResolvedValue(
        VIDEO_OPERATIONS.map((operation) => ({
          ...fullProfile(operation),
          [field[input]]: null,
        })),
      );
      const omitted = await new LmsVideoProviderProfileService(
        prisma as never,
      ).readProfile(admitted);
      for (const op of omitted.operations) {
        expect(op.enabled).toBe(false);
        expect(op.missing).toEqual(['release_profile', input]);
      }
    }
  });

  it('BP-BLUEPRINT-0664-AC-001: Lose the provider room-creation response and repeat scheduling', async () => {
    mockGate.listed = new Set(['schedule', 'join']);
    mockGate.granted = true;
    mockAssignments[TEACHER] = [
      {
        classSectionId: SECTION,
        parentClassId: CLASS,
        subjectId: SUBJECT,
        organizationId: ORG,
      },
    ];
    const db = {
      lessons: [] as Row[],
      sessions: [] as Row[],
      grants: [] as Row[],
    };
    const learners = new Set([LEARNER_A, LEARNER_B]);
    const prisma: Row = {
      classes: {
        findFirst: jest.fn(async ({ where }: Row) =>
          where.id === CLASS && where.tenant_id === TENANT
            ? { organization_id: ORG }
            : null,
        ),
      },
      lms_video_provider_profiles: {
        findFirst: jest.fn(async ({ where }: Row) =>
          where.tenant_id === TENANT && where.organization_id === ORG
            ? fullProfile(where.operation)
            : null,
        ),
      },
      lms_lessons: {
        findFirst: jest.fn(
          async ({ where }: Row) =>
            db.lessons.find((r) => matches(r, where)) ?? null,
        ),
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
        updateMany: updater(db.sessions),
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
    };
    prisma.$transaction = jest.fn(async (fn: (tx: Row) => unknown) =>
      fn(prisma),
    );
    const adapter = new SandboxVideoProviderAdapter();
    const audit = {
      log: jest.fn(),
      logAwait: jest.fn().mockResolvedValue(undefined),
    };
    const callbacks = { releaseHeld: jest.fn().mockResolvedValue(0) };
    const controller = new LmsVideoLessonsController(
      new LmsVideoLessonsService(
        prisma as never,
        audit as never,
        adapter,
        callbacks as never,
      ),
    );
    const req = (actorId: string, key = 'key-1'): any => ({
      user: { sub: actorId, tenant_id: TENANT },
      authorizedRoleRows: [{ role: 'teacher', organization_id: ORG }],
      headers: { 'idempotency-key': key },
    });
    const dto = {
      intent_id: intent(2),
      class_id: CLASS,
      subject_id: SUBJECT,
      local_date: '2026-11-20',
      local_start_time: '09:00',
      local_end_time: '09:40',
    };
    const createRoom = jest.spyOn(adapter, 'createRoom');

    // (continued) A user without a current teaching assignment is denied and
    // no provider call is made.
    await expect(
      controller.schedule(dto, req(STALE_TEACHER)),
    ).rejects.toMatchObject({ code: ErrorCode.AUTH_ROLE_INSUFFICIENT });
    expect(createRoom).not.toHaveBeenCalled();

    // Given the provider created a room but the response was lost.
    adapter.scriptFault('create', 'timeout_after_create');
    const first = await controller.schedule(dto, req(TEACHER));
    expect(first.meeting_state).toBe('creating');

    // When I repeat the request: exactly one room, no second room.
    const repeat = await controller.schedule(dto, req(TEACHER));
    expect(repeat).toMatchObject({ id: first.id, meeting_state: 'ready' });
    expect(adapter.createEffects).toBe(1);
    expect(adapter.roomCount()).toBe(1);
    expect(createRoom).toHaveBeenCalledTimes(1);
    expect(db.lessons).toHaveLength(1);
    expect(db.sessions).toHaveLength(1);

    // Each permitted participant receives a participant-specific short-lived
    // handoff instead of a reusable URL or password.
    const a = await controller.join(
      first.id,
      { intent_id: intent(3) },
      req(LEARNER_A),
    );
    const b = await controller.join(
      first.id,
      { intent_id: intent(4) },
      req(LEARNER_B),
    );
    expect(a.handoff_token).not.toBe(b.handoff_token);
    for (const handoff of [a, b]) {
      expect(handoff.handoff_token).not.toMatch(/^https?:\/\/|pwd=|password/i);
      expect(
        new Date(handoff.expires_at).getTime() - Date.now(),
      ).toBeLessThanOrEqual(JOIN_GRANT_MAX_TTL_SECONDS * 1000);
    }
    expect(db.grants.map((g) => g.capability_hash)).toEqual([
      hashCapability(a.handoff_token),
      hashCapability(b.handoff_token),
    ]);

    // A delivery failure to one recipient creates no room and claims nothing.
    adapter.scriptFault('handoff', 'error');
    await expect(
      controller.join(first.id, { intent_id: intent(5) }, req(LEARNER_A)),
    ).rejects.toMatchObject({
      code: ErrorCode.NOTIFICATION_DELIVERY_FAILED,
    });
    expect(adapter.createEffects).toBe(1);
    expect(db.sessions[0].reconciliation_state).toBe('reconciled');
    expect(db.lessons[0].status).toBe('scheduled');
    expect(db.grants).toHaveLength(2);
  });

  it('BP-BLUEPRINT-0665-AC-001: Receive signed join and leave callbacks for a participant whose academic roster changed', async () => {
    const evidence: Row[] = [];
    const holds: Row[] = [];
    const attendance = {
      create: jest.fn(),
      createMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      upsert: jest.fn(),
    };
    const unique = (rows: Row[], data: Row) => {
      if (rows.some((r) => r.provider_event_id === data.provider_event_id))
        throw Object.assign(new Error('unique'), { code: 'P2002' });
    };
    const sessionRow = {
      id: SESSION,
      tenant_id: TENANT,
      organization_id: ORG,
      lesson_id: LESSON,
      provider_account_ref: ACCOUNT,
      provider_session_ref: 'room-1',
      reconciliation_state: 'reconciled',
    };
    const client = {
      lms_participation_evidence: {
        findFirst: jest.fn(
          async ({ where }: Row) =>
            evidence.find((r) => matches(r, where)) ?? null,
        ),
        create: jest.fn(async ({ data }: Row) => {
          unique(evidence, data);
          evidence.push({ id: `ev-${evidence.length + 1}`, ...data });
          return { id: `ev-${evidence.length}` };
        }),
      },
      lms_video_callback_holds: {
        findFirst: jest.fn(
          async ({ where }: Row) =>
            holds.find((r) => matches(r, where)) ?? null,
        ),
        create: jest.fn(async ({ data }: Row) => {
          unique(holds, data);
          holds.push({ id: `hold-${holds.length + 1}`, ...data });
          return { id: `hold-${holds.length}` };
        }),
      },
      lms_provider_sessions: {
        findFirst: jest.fn(async ({ where }: Row) =>
          matches(sessionRow, where)
            ? {
                id: SESSION,
                tenant_id: TENANT,
                organization_id: ORG,
                lesson_id: LESSON,
              }
            : null,
        ),
      },
      lms_join_grants: {
        findMany: jest.fn(async ({ where }: Row) =>
          [
            {
              tenant_id: TENANT,
              organization_id: ORG,
              session_id: SESSION,
              participant_user_id: LEARNER_A,
            },
          ].filter((r) => matches(r, where)),
        ),
      },
      attendance_records: attendance,
      attendance,
    };
    const prisma = {
      ...client,
      $transaction: jest.fn(
        async (fn: (tx: typeof client) => Promise<unknown>) => fn(client),
      ),
    };
    const account: LmsVideoCallbackAccount = {
      tenantId: TENANT,
      organizationId: ORG,
      accountRef: ACCOUNT,
      enabled: true,
      secrets: { current: SECRET, previous: null },
    };
    // Given the participant was removed from the class roster during the lesson.
    const roster = { isCurrentParticipant: jest.fn(async () => false) };
    const controller = new LmsVideoWebhookController(
      new LmsVideoWebhookService(
        prisma as never,
        { logAwait: jest.fn(async () => undefined) } as never,
        { resolve: jest.fn(async () => account) },
        roster,
      ),
    );
    const post = (
      body: Row,
      secret = SECRET,
      ts = Math.floor(Date.now() / 1000),
    ) => {
      const raw = Buffer.from(JSON.stringify(body));
      return controller.receive(ACCOUNT, {
        headers: {
          [SANDBOX_SIGNATURE_HEADER]: sandboxCallbackMac(secret, raw, ts),
          [SANDBOX_TIMESTAMP_HEADER]: String(ts),
        },
        body: raw,
      } as never);
    };
    const event = (over: Row = {}) => ({
      event_id: 'evt-join-1',
      event_type: 'participant.joined',
      provider_session_ref: 'room-1',
      lesson_ref: LESSON,
      participant_ref: participantKey(SESSION, LEARNER_A),
      occurred_at: '2026-11-20T06:05:00.000Z',
      ...over,
    });
    const status = async (run: () => Promise<unknown>) => {
      try {
        await run();
      } catch (error) {
        if (error instanceof HttpException) return error.getStatus();
        throw error;
      }
      return 200;
    };

    // When signed join and leave callbacks arrive, plus a forged one, a
    // replay and one correlated to the wrong session ...
    await expect(post(event())).resolves.toEqual({
      outcome: 'accepted',
      attendance_effect: 'none',
    });
    await expect(
      post(
        event({
          event_id: 'evt-leave-1',
          event_type: 'participant.left',
          occurred_at: '2026-11-20T06:30:00.000Z',
        }),
      ),
    ).resolves.toEqual({
      outcome: 'accepted',
      attendance_effect: 'none',
    });
    expect(
      await status(() =>
        post(event({ event_id: 'evt-forged' }), 'attacker-secret'),
      ),
    ).toBe(401);
    await expect(post(event())).resolves.toMatchObject({ outcome: 'replay' });
    expect(
      await status(() =>
        post(event({ event_id: 'evt-wrong', lesson_ref: OTHER_LESSON })),
      ),
    ).toBe(401);

    // Then authentic evidence is retained in minimized form ...
    expect(
      evidence.map((r) => [
        r.event_kind,
        r.correlation_state,
        r.participant_user_id,
      ]),
    ).toEqual([
      ['join', 'participant_not_in_roster', LEARNER_A],
      ['leave', 'participant_not_in_roster', LEARNER_A],
    ]);
    expect(
      evidence.every(
        (r) =>
          r.tenant_id === TENANT &&
          r.organization_id === ORG &&
          r.session_id === SESSION,
      ),
    ).toBe(true);
    // ... and attendance is not marked automatically: only the approved
    // academic rule and an authorized human correction can do that.
    for (const fn of Object.values(attendance))
      expect(fn).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0666-AC-001: Start a recording without a lawful-purpose grant or after withdrawal', async () => {
    const grants: Row[] = [];
    const recs: Row[] = [];
    const audits: Row[] = [];
    const prisma: Row = {
      lms_lessons: {
        findFirst: jest.fn(async ({ where }: Row) =>
          where.id === LESSON && where.tenant_id === TENANT
            ? {
                id: LESSON,
                organization_id: ORG,
                scheduling_teacher_id: TEACHER,
              }
            : null,
        ),
      },
      lms_recording_authorizations: {
        findFirst: jest.fn(async ({ where }: Row) => latest(grants, where)),
        create: jest.fn(async ({ data }: Row) => {
          const row = {
            id: `grant-${grants.length + 1}`,
            withdrawn_at: null,
            ...data,
          };
          grants.push(row);
          return row;
        }),
        updateMany: updater(grants),
      },
      lms_recordings: {
        findFirst: jest.fn(async ({ where }: Row) => latest(recs, where)),
        create: jest.fn(async ({ data }: Row) => {
          const row = {
            id: `rec-${recs.length + 1}`,
            storage_object_ref: null,
            ...data,
          };
          recs.push(row);
          return row;
        }),
        updateMany: updater(recs),
      },
      audit_logs: {
        create: jest.fn(async ({ data }: Row) => audits.push(data)),
      },
    };
    prisma.$transaction = jest.fn(async (fn: (tx: Row) => unknown) =>
      fn(prisma),
    );
    const record: VideoProviderProfileFacts = {
      ...fullProfile('record'),
      operation: 'record',
      release_profile_lists_operation: true,
    };
    const school: ActorOrganizationScope = {
      tenantWide: false,
      organizationIds: [ORG],
    };
    const authority = new VideoRecordingAuthority(
      { grantedScope: () => Promise.resolve(school) },
      { recordOperationFacts: () => Promise.resolve(record) },
    );
    const recording = new VideoRecordingController(
      new VideoRecordingService(prisma as never, authority),
    );
    const consent = new VideoRecordingConsentController(
      new VideoRecordingConsentService(prisma as never, authority),
    );
    const req = (actorId: string): any => ({
      user: { sub: actorId, tenant_id: TENANT },
    });
    const fullGrant = {
      lawful_basis_ref: 'lawful-basis-1',
      notice_ref: 'notice-record-1',
      minor_protection_ref: 'minor-protect-1',
      retention_ref: 'retention-ok-1',
      caption_ref: 'caption-ref-01',
      provider_controls_ref: 'provider-ctl-1',
      emergency_stop_ref: 'estop-runbook-1',
    };

    // Given no lawful-purpose or participant-notice grant: recording is off.
    let denied = await refusal(() =>
      recording.start(req(TEACHER), LESSON, { intent_id: intent(10) }),
    );
    expect(denied.code).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(denied.details?.missing).toEqual(
      expect.arrayContaining(['lawful_basis', 'participant_notice']),
    );
    expect(recs).toHaveLength(0);

    // Independently omitting each further requirement keeps recording off.
    const omissions: [string, Row][] = [
      ['minor_protection', { minor_protection_ref: null }],
      ['retention', { retention_ref: null }],
      ['caption_or_transcript', { caption_ref: null }],
      ['provider_controls', { provider_controls_ref: null }],
      ['emergency_stop', { emergency_stop_ref: null }],
    ];
    let n = 11;
    for (const [requirement, patch] of omissions) {
      await consent.grant(req(DPO), LESSON, {
        intent_id: intent(n++),
        ...fullGrant,
        ...patch,
      } as never);
      denied = await refusal(() =>
        recording.start(req(TEACHER), LESSON, { intent_id: intent(n++) }),
      );
      expect(denied.details?.missing).toEqual([requirement]);
    }
    await consent.grant(req(DPO), LESSON, {
      intent_id: intent(n++),
      ...fullGrant,
    });
    // Current host authority is required too.
    denied = await refusal(() =>
      recording.start(req(DPO), LESSON, { intent_id: intent(n++) }),
    );
    expect(denied.details?.missing).toEqual(['host_authority']);
    expect(recs).toHaveLength(0);

    // The emergency stop ends recording immediately; the accepted bytes are
    // quarantined and the publication transition is refused.
    await recording.start(req(TEACHER), LESSON, { intent_id: intent(n++) });
    expect(recs[0].state).toBe('recording');
    const stopped = await recording.emergencyStop(req(DPO), LESSON, {
      intent_id: intent(n++),
      reason: 'safeguarding',
    });
    expect(stopped).toMatchObject({
      state: 'emergency_stopped',
      notice_active: false,
    });
    const scope = {
      tenantId: TENANT,
      organizationId: ORG,
      lessonId: LESSON,
      hostUserId: TEACHER,
    };
    await quarantineAcceptedBytes(prisma as never, scope, {
      recordingId: recs[0].id,
      storageObjectRef: 'obj_rec_00000001',
      intentId: intent(n++),
    });
    expect(recs[0].state).toBe('quarantined');
    expect(
      (
        await refusal(() =>
          consent.publish(req(TEACHER), recs[0].id, { intent_id: intent(n++) }),
        )
      ).code,
    ).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(recs[0].state).toBe('quarantined');

    // Recording was running when consent was withdrawn: it is stopped, and a
    // new start is refused while the grant is withdrawn.
    await recording.start(req(TEACHER), LESSON, { intent_id: intent(n++) });
    expect(recs[1].state).toBe('recording');
    const withdrawn = await consent.withdraw(req(DPO), LESSON, {
      intent_id: intent(n++),
      reason: 'guardian objected',
    });
    expect(withdrawn).toMatchObject({
      state: 'emergency_stopped',
      consent: { state: 'withdrawn' },
    });
    denied = await refusal(() =>
      recording.start(req(TEACHER), LESSON, { intent_id: intent(n++) }),
    );
    expect(denied.details).toMatchObject({ withdrawn: true });
    expect(recs).toHaveLength(2);

    // A learner who was absent obtains no recording-access grant by absence.
    expect(recordingAccessForAbsentLearner()).toBe(false);
    expect(audits.map((a) => a.action)).toEqual(
      expect.arrayContaining([
        'lms.recording.started',
        'lms.recording.emergency_stopped',
        'lms.recording.quarantined',
        'lms.recording.withdrawn',
      ]),
    );
  });

  it('BP-BLUEPRINT-0667-AC-001: Serialize course or timetable records containing join secrets or raw recording URLs', async () => {
    const secret = 'join-pass-31337';
    const raw = 'https://cdn.example.test/raw/lesson-recording.mp4?token=abc';
    const course = {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      title: 'Live lesson',
      join_password: secret,
      file_url: raw,
    };
    const timetable = {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      room: 'Online',
      meeting_password: secret,
      notes: raw,
    };
    const serialize = (subject: string, body: unknown) =>
      lastValueFrom(
        new LmsVideoContractInterceptor(subject).intercept(
          {} as ExecutionContext,
          { handle: () => of(body) } as CallHandler,
        ),
      );

    // When the serializer contract validation runs, it rejects both records.
    for (const [subject, body] of [
      ['course_material', course],
      ['timetable_entry', timetable],
    ] as const) {
      const error = await serialize(subject, body).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(DomainException);
      expect((error as DomainException).code).toBe(
        ErrorCode.LMS_VIDEO_CONTRACT_SECRET_REJECTED,
      );
      expect(JSON.stringify((error as DomainException).details)).not.toMatch(
        /join-pass|token=abc/,
      );
      expect(() => new LmsVideoContractPipe(subject).transform(body)).toThrow(
        DomainException,
      );
    }
    // The stored-row serializer and the write path refuse them as well.
    expect(() =>
      mapCreatedCourseMaterial({
        id: course.id,
        tenant_id: TENANT,
        organization_id: ORG,
        course_id: null,
        subject_id: null,
        class_id: CLASS,
        title: 'Live lesson',
        description: null,
        material_type: 'video',
        file_url: raw,
        external_url: null,
        file_size_bytes: null,
        duration_seconds: null,
        uploaded_by: TEACHER,
        visibility: 'students_only',
        display_order: null,
        created_at: new Date(),
        updated_at: new Date(),
      } as never),
    ).toThrow(DomainException);
    const materialsPrisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      course_materials: { create: jest.fn() },
      classes: { findFirst: jest.fn() },
      courses: { findFirst: jest.fn() },
      subjects: { findFirst: jest.fn() },
      organizations: { findMany: jest.fn() },
    };
    await expect(
      new LmsMaterialsCreateService(
        materialsPrisma as never,
        {} as never,
      ).create(TEACHER, {
        title: 'Live lesson',
        material_type: 'video',
        class_id: CLASS,
        external_url: 'https://meet.example.test/j/1?pwd=abc',
      } as never),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_VIDEO_CONTRACT_SECRET_REJECTED,
    });
    expect(materialsPrisma.course_materials.create).not.toHaveBeenCalled();

    // In favour of opaque provider identities, which pass.
    const opaque = {
      id: course.id,
      title: 'Live lesson',
      video_lesson_ref: 'lesson_5f2c9a0e1b7d',
      recording_ref: 'rec_ref_00000001',
    };
    await expect(serialize('course_material', opaque)).resolves.toBe(opaque);

    // Authorized users obtain an exact short-lived capability through NestJS,
    // never a stored secret: only its hash is persisted.
    const stored: Row[] = [];
    const prisma: Row = {
      lms_join_grants: {
        create: jest.fn(async ({ data }: Row) => {
          stored.push(data);
          return { id: 'grant-1' };
        }),
      },
    };
    prisma.$transaction = jest.fn(async (fn: (tx: Row) => unknown) =>
      fn(prisma),
    );
    const issuedAt = new Date('2026-11-20T06:00:00Z');
    await persistJoinGrant(
      prisma as never,
      { logAwait: jest.fn().mockResolvedValue(undefined) } as never,
      {
        tenantId: TENANT,
        organizationId: ORG,
        sessionId: SESSION,
        lessonId: LESSON,
        actorId: LEARNER_A,
        intentId: intent(90),
        handoffToken: 'sbx_hof_once',
        issuedAt,
        expiresAt: new Date(issuedAt.getTime() + 300_000),
      },
    );
    expect(stored[0].capability_hash).toBe(hashCapability('sbx_hof_once'));
    expect(JSON.stringify(stored)).not.toContain('sbx_hof_once');
  });
});
