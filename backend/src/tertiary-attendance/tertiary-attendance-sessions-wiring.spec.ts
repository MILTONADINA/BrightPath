import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  DenyAllTertiaryAttendanceFlagSource,
  TERTIARY_ATTENDANCE_OPERATION_KEY,
  TertiaryAttendanceAdmissionGuard,
  TertiaryAttendanceAdmissionService,
  type TertiaryAttendanceFlagSource,
} from './tertiary-attendance-admission.service';
import type { PublicationVersion } from './tertiary-attendance-batch.helper';
import {
  publicationRequest,
  tertiaryAttendanceActor,
} from './tertiary-attendance-sessions-flow.helper';
import { TertiaryAttendanceSessionsService } from './tertiary-attendance-sessions.service';
import {
  DisabledTertiaryAttendanceStore,
  type TertiaryAttendanceStore,
} from './tertiary-attendance-store.port';

/**
 * Wiring proof for the session-side rows of feature 85: FR-001/US-85.1,
 * FR-002/US-85.2, FR-003/US-85.3, FR-004/US-85.4, FR-005, FR-008.
 * Handlers must call the pure helpers, and deny before any store call while
 * flags are off (the only configuration that exists today).
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const OTHER_ORG = '33333333-3333-4333-8333-333333333333';
const USER = '44444444-4444-4444-8444-444444444444';
const OFFERING = '55555555-5555-4555-8555-555555555555';
const PERIOD = '66666666-6666-4666-8666-666666666666';
const ASSIGNMENT = '77777777-7777-4777-8777-777777777777';
const BATCH = '88888888-8888-4888-8888-888888888888';
const SESSION = '99999999-9999-4999-8999-999999999999';
const KEY = 'batch-key-0001';

function request(orgIds: string[] = [ORG]) {
  return {
    user: { sub: USER, tenant_id: TENANT },
    organizationScope: { tenantWide: false, organizationIds: orgIds },
    authorizedRoleRows: [{ role: 'lecturer', organization_id: ORG }],
    authorizedRoles: ['lecturer'],
  } as never;
}

const actor = () => tertiaryAttendanceActor(request(), ORG);

function codeOf(fn: () => unknown): unknown {
  try {
    fn();
  } catch (e) {
    return e instanceof DomainException ? e.code : e;
  }
  return null;
}

/** Every port method is a jest.fn so the tests can prove "never reached". */
function mockStore(
  overrides: Partial<Record<keyof TertiaryAttendanceStore, unknown>> = {},
) {
  const names = Object.getOwnPropertyNames(
    DisabledTertiaryAttendanceStore.prototype,
  ).filter((n) => n !== 'constructor');
  const store: Record<string, jest.Mock> = {};
  for (const n of names)
    store[n] = jest.fn().mockRejectedValue(new Error(`unexpected ${n}`));
  // The caller is the assigned lecturer unless a case says otherwise.
  store.isAssignedLecturer = jest.fn().mockResolvedValue(true);
  store.holdsStaffAssignments = jest.fn().mockResolvedValue(true);
  for (const [n, impl] of Object.entries(overrides))
    store[n] = jest.fn(impl as never);
  return store as unknown as TertiaryAttendanceStore &
    Record<string, jest.Mock>;
}

const admitAll = {
  assertAdmitted: jest.fn(),
} as unknown as TertiaryAttendanceAdmissionService;
const denyAll = new TertiaryAttendanceAdmissionService(
  new DenyAllTertiaryAttendanceFlagSource(),
);

const session = {
  session_kind: 'lecture',
  starts_at: '2027-02-01T08:00:00.000Z',
  ends_at: '2027-02-01T10:00:00.000Z',
  timezone: 'Africa/Nairobi',
  calendar_version: 'cal-1',
  room_id: null,
  staff_assignment_id: ASSIGNMENT,
  staff_id: USER,
};
const draftDto = {
  intent_id: '0a0a0a0a-0a0a-4a0a-8a0a-0a0a0a0a0a0a',
  organization_id: ORG,
  offering_id: OFFERING,
  period_id: PERIOD,
  timetable_version: 4,
  sessions: [session],
};
const offering = {
  offeringId: OFFERING,
  periodId: PERIOD,
  periodStartIso: '2027-01-01T00:00:00.000Z',
  periodEndIso: '2027-06-30T00:00:00.000Z',
  timetableVersion: 4,
  timezone: 'Africa/Nairobi',
  calendarVersion: 'cal-1',
};
const assignment = {
  staffId: USER,
  offeringId: OFFERING,
  effectiveFromIso: '2027-01-01T00:00:00.000Z',
  effectiveToIso: null,
  active: true,
};

describe('FR-001 / US-85.1 admission denies everything while flags are off', () => {
  const ops = [
    'tertiary.attendance.session.publish',
    'tertiary.attendance.session.correct',
    'tertiary.attendance.roster.read',
    'tertiary.attendance.record.commit',
  ];
  it.each(ops)(
    'denies %s with TERTIARY_ATTENDANCE_DISABLED even for a lecturer',
    (op) => {
      expect(
        codeOf(() =>
          denyAll.assertAdmitted(op, { roles: ['lecturer', 'admin'] }),
        ),
      ).toBe(ErrorCode.TERTIARY_ATTENDANCE_DISABLED);
    },
  );

  it('with attendance on and no grant (OWNER-GRANT-001) still denies; QR names its missing approval', () => {
    const on: TertiaryAttendanceFlagSource = {
      flags: () => ({
        courseAttendance: true,
        biometric: false,
        examEligibilityBar: false,
        warnings: false,
        guardianDisclosure: false,
      }),
      methodApprovals: () => ({}),
    };
    const admission = new TertiaryAttendanceAdmissionService(on);
    expect(
      codeOf(() =>
        admission.assertAdmitted('tertiary.attendance.session.publish', {
          roles: ['admin'],
        }),
      ),
    ).toBe(ErrorCode.TERTIARY_ATTENDANCE_DISABLED);
    try {
      admission.assertAdmitted('tertiary.attendance.qr.respond', {
        method: 'qr',
        roles: [],
      });
      throw new Error('admitted');
    } catch (e) {
      expect((e as DomainException).code).toBe(
        ErrorCode.TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED,
      );
      expect((e as DomainException).details).toEqual({
        missing: 'qr.approval',
      });
    }
  });

  it('the guard refuses declared and undeclared routes before validation', () => {
    const guard = new TertiaryAttendanceAdmissionGuard(
      new Reflector(),
      denyAll,
    );
    const handler = () => undefined;
    Reflect.defineMetadata(
      TERTIARY_ATTENDANCE_OPERATION_KEY,
      { operation: 'tertiary.attendance.session.publish' },
      handler,
    );
    const ctx = (h: () => void) =>
      ({
        getHandler: () => h,
        getClass: () => class {},
        switchToHttp: () => ({ getRequest: () => request() }),
      }) as unknown as ExecutionContext;
    expect(codeOf(() => guard.canActivate(ctx(handler)))).toBe(
      ErrorCode.TERTIARY_ATTENDANCE_DISABLED,
    );
    expect(codeOf(() => guard.canActivate(ctx(() => undefined)))).toBe(
      ErrorCode.TERTIARY_ATTENDANCE_DISABLED,
    );
  });

  it('every service handler denies before touching the store', async () => {
    const store = mockStore();
    const svc = new TertiaryAttendanceSessionsService(denyAll, store);
    const a = actor();
    const calls = [
      () => svc.draftBatch(a, draftDto as never, KEY),
      () =>
        svc.publishBatch(
          a,
          BATCH,
          {
            intent_id: draftDto.intent_id,
            organization_id: ORG,
            timetable_version: 4,
          },
          KEY,
        ),
      () => svc.listSessions(a, { organization_id: ORG }),
      () =>
        svc.correctSession(
          a,
          SESSION,
          {
            intent_id: draftDto.intent_id,
            organization_id: ORG,
            to_state: 'corrected',
            reason: 'r',
          },
          KEY,
        ),
      () => svc.openRoster(a, SESSION, { organization_id: ORG }),
    ];
    for (const call of calls) {
      // Sync throws and async rejections are both a refusal.
      await expect(Promise.resolve().then(call)).rejects.toMatchObject({
        code: ErrorCode.TERTIARY_ATTENDANCE_DISABLED,
      });
    }
    for (const fn of Object.values(store)) expect(fn).not.toHaveBeenCalled();
  });

  it('the default store refuses every call with the disabled code', async () => {
    await expect(
      new DisabledTertiaryAttendanceStore().sessionHistory(),
    ).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_ATTENDANCE_DISABLED,
    });
  });

  it('a school outside the caller scope is refused without a lookup', () => {
    expect(() => tertiaryAttendanceActor(request(), OTHER_ORG)).toThrow(
      ForbiddenException,
    );
  });
});

describe('FR-004 / US-85.4 and FR-008 session-batch draft', () => {
  const base = {
    findBatchByKey: () => Promise.resolve(null),
    currentTimetableVersion: () => Promise.resolve(4),
    offeringFacts: () => Promise.resolve(offering),
    staffAssignment: () => Promise.resolve(assignment),
    createDraftBatch: (
      _s: unknown,
      _o: unknown,
      d: { offeringId: string; periodId: string; timetableVersion: number },
    ) => Promise.resolve({ ...d, batchId: BATCH }),
  };

  it('requires the Idempotency-Key before any store call', async () => {
    const store = mockStore(base);
    const svc = new TertiaryAttendanceSessionsService(admitAll, store);
    await expect(
      Promise.resolve().then(() =>
        svc.draftBatch(actor(), draftDto as never, undefined),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(store.findBatchByKey).not.toHaveBeenCalled();
  });

  it('creates a draft scoped by tenant AND school', async () => {
    const store = mockStore(base);
    const r = await new TertiaryAttendanceSessionsService(
      admitAll,
      store,
    ).draftBatch(actor(), draftDto as never, KEY);
    expect(r).toMatchObject({
      batch_id: BATCH,
      replayed: false,
      status: 'draft',
    });
    expect(store.createDraftBatch.mock.calls[0][0]).toEqual({
      tenantId: TENANT,
      organizationId: ORG,
    });
  });

  it('replays the original draft for the same key and payload without creating another', async () => {
    const first = mockStore(base);
    await new TertiaryAttendanceSessionsService(admitAll, first).draftBatch(
      actor(),
      draftDto as never,
      KEY,
    );
    const committed = {
      ...first.createDraftBatch.mock.calls[0][2],
      batchId: BATCH,
    };
    const store = mockStore({
      ...base,
      findBatchByKey: () => Promise.resolve(committed),
    });
    const r = await new TertiaryAttendanceSessionsService(
      admitAll,
      store,
    ).draftBatch(actor(), draftDto as never, KEY);
    expect(r).toMatchObject({ batch_id: BATCH, replayed: true });
    expect(store.createDraftBatch).not.toHaveBeenCalled();
  });

  it('rejects a stale staff assignment before any write (sessionVersionValid)', async () => {
    const store = mockStore({
      ...base,
      staffAssignment: () => Promise.resolve({ ...assignment, active: false }),
    });
    await expect(
      new TertiaryAttendanceSessionsService(admitAll, store).draftBatch(
        actor(),
        draftDto as never,
        KEY,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_ATTENDANCE_SESSION_VERSION_INVALID,
    });
    expect(store.createDraftBatch).not.toHaveBeenCalled();
  });

  it('answers an explicit version conflict when the timetable changed (batchPublicationOutcome)', async () => {
    const store = mockStore({
      ...base,
      currentTimetableVersion: () => Promise.resolve(5),
    });
    await expect(
      new TertiaryAttendanceSessionsService(admitAll, store).draftBatch(
        actor(),
        draftDto as never,
        KEY,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT,
    });
  });

  it('returns IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST for the same key and a different payload', async () => {
    const committed = {
      idempotencyKey: KEY,
      offeringId: OFFERING,
      periodId: PERIOD,
      timetableVersion: 4,
      payloadDigest: 'other',
      batchId: BATCH,
    };
    const store = mockStore({
      ...base,
      findBatchByKey: () => Promise.resolve(committed),
    });
    const err = await new TertiaryAttendanceSessionsService(admitAll, store)
      .draftBatch(actor(), draftDto as never, KEY)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ConflictException);
    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    expect(store.createDraftBatch).not.toHaveBeenCalled();
  });
});

describe('FR-008 publish keeps the prior version and only the live one is visible', () => {
  const prior: PublicationVersion = {
    batchId: 'b0',
    version: 1,
    status: 'published',
    deliveryByRecipient: { g1: 'delivered' },
  };
  const stored = {
    batchId: BATCH,
    idempotencyKey: 'draft-key-01',
    offeringId: OFFERING,
    periodId: PERIOD,
    timetableVersion: 4,
    payloadDigest: 'd',
    status: 'draft' as const,
    sessions: [
      {
        sessionKind: 'lecture',
        staffAssignmentId: ASSIGNMENT,
        version: {
          offeringId: OFFERING,
          periodId: PERIOD,
          startsAtIso: session.starts_at,
          endsAtIso: session.ends_at,
          timezone: session.timezone,
          calendarVersion: 'cal-1',
          roomId: null,
          staffId: USER,
          timetableVersion: 4,
        },
      },
    ],
  };
  const publishDto = {
    intent_id: draftDto.intent_id,
    organization_id: ORG,
    timetable_version: 4,
  };

  it('supersedes the live version and compare-and-sets on it', async () => {
    const store = mockStore({
      findBatch: () => Promise.resolve(stored),
      findPublicationByKey: () => Promise.resolve(null),
      currentTimetableVersion: () => Promise.resolve(4),
      offeringFacts: () => Promise.resolve(offering),
      staffAssignment: () => Promise.resolve(assignment),
      publicationVersions: () => Promise.resolve([prior]),
      commitPublication: (_s: unknown, id: string) =>
        Promise.resolve({
          batchId: id,
          version: 2,
          status: 'published',
          deliveryByRecipient: {},
        }),
    });
    const r = await new TertiaryAttendanceSessionsService(
      admitAll,
      store,
    ).publishBatch(actor(), BATCH, publishDto, KEY);
    expect(r).toMatchObject({
      batch_id: BATCH,
      publication_version: 2,
      superseded_version: 1,
      replayed: false,
    });
    const commit = store.commitPublication.mock.calls[0][2];
    expect(commit.expectedLiveVersion).toBe(1);
    expect(commit.versions).toEqual([
      { ...prior, status: 'superseded' },
      expect.objectContaining({
        batchId: BATCH,
        version: 2,
        status: 'published',
      }),
    ]);
  });

  it('a replayed publish returns the original identity and commits nothing', async () => {
    const existing = {
      ...publicationRequest(stored as never, publishDto, KEY),
      batchId: BATCH,
    };
    const store = mockStore({
      findBatch: () => Promise.resolve(stored),
      findPublicationByKey: () => Promise.resolve(existing),
      currentTimetableVersion: () => Promise.resolve(4),
    });
    const r = await new TertiaryAttendanceSessionsService(
      admitAll,
      store,
    ).publishBatch(actor(), BATCH, publishDto, KEY);
    expect(r).toEqual({
      batch_id: BATCH,
      publication_version: null,
      status: 'published',
      superseded_version: null,
      replayed: true,
    });
    expect(store.commitPublication).not.toHaveBeenCalled();
  });

  it('hides a row whose publication version is not the live one', async () => {
    const live: PublicationVersion = {
      batchId: BATCH,
      version: 2,
      status: 'published',
      deliveryByRecipient: {},
    };
    const row = {
      sessionId: SESSION,
      batchId: BATCH,
      publicationVersion: 1,
      state: 'published',
      version: stored.sessions[0].version,
      publications: [live],
    };
    const store = mockStore({
      listPublishedSessions: () =>
        Promise.resolve({ items: [row], nextCursor: null }),
    });
    const page = await new TertiaryAttendanceSessionsService(
      admitAll,
      store,
    ).listSessions(actor(), { organization_id: ORG });
    expect(page.data).toHaveLength(0);
  });

  it('a missing batch (or one in another school) is an opaque not-found', async () => {
    const store = mockStore({ findBatch: () => Promise.resolve(null) });
    await expect(
      new TertiaryAttendanceSessionsService(admitAll, store).publishBatch(
        actor(),
        BATCH,
        publishDto,
        KEY,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  });

  it('lists only rows of the current published version (visiblePublication), max 100', async () => {
    const live: PublicationVersion = {
      batchId: BATCH,
      version: 2,
      status: 'published',
      deliveryByRecipient: {},
    };
    const row = (batchId: string, publicationVersion: number) => ({
      sessionId: SESSION,
      batchId,
      publicationVersion,
      state: 'published',
      version: stored.sessions[0].version,
      publications: [{ ...prior, status: 'superseded' as const }, live],
    });
    const store = mockStore({
      listPublishedSessions: () =>
        Promise.resolve({
          items: [row(BATCH, 2), row('b0', 1)],
          nextCursor: null,
        }),
    });
    const page = await new TertiaryAttendanceSessionsService(
      admitAll,
      store,
    ).listSessions(actor(), { organization_id: ORG, limit: 500 });
    // INV-VERIFY-202: a catalogued list read states its paging mode.
    expect(page.pagination).toBe('LIVE_KEYSET');
    expect(page.data).toHaveLength(1);
    expect(page.data[0]).toMatchObject({
      batch_id: BATCH,
      duration_minutes: 120,
    });
    expect(store.listPublishedSessions.mock.calls[0][2].limit).toBe(100);
  });
});

describe('FR-005 corrections follow the session policy and keep history', () => {
  const v1 = {
    sessionId: SESSION,
    version: 1,
    state: 'completed' as const,
    supersedesVersion: null,
    changedBy: USER,
    reason: null,
    changedAtIso: '2027-02-01T10:00:00.000Z',
  };
  const dto = {
    intent_id: draftDto.intent_id,
    organization_id: ORG,
    to_state: 'corrected' as const,
    reason: 'room was wrong',
  };

  it('rejects a transition the policy does not list', async () => {
    const store = mockStore({
      sessionHistory: () => Promise.resolve([v1]),
      sessionTransitionPolicy: () => Promise.resolve(null),
    });
    await expect(
      new TertiaryAttendanceSessionsService(admitAll, store).correctSession(
        actor(),
        SESSION,
        dto,
        KEY,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_ATTENDANCE_TRANSITION_INVALID,
    });
    expect(store.appendSessionVersion).not.toHaveBeenCalled();
  });

  it('an unknown session has no history and is an opaque not-found', async () => {
    const store = mockStore({ sessionHistory: () => Promise.resolve([]) });
    await expect(
      new TertiaryAttendanceSessionsService(admitAll, store).correctSession(
        actor(),
        SESSION,
        dto,
        KEY,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    expect(store.sessionTransitionPolicy).not.toHaveBeenCalled();
  });

  it('appends version 2 superseding version 1', async () => {
    const store = mockStore({
      sessionHistory: () => Promise.resolve([v1]),
      sessionTransitionPolicy: () =>
        Promise.resolve({ completed: ['corrected'] }),
      appendSessionVersion: (_s: unknown, _id: string, next: unknown) =>
        Promise.resolve(next),
    });
    const r = await new TertiaryAttendanceSessionsService(
      admitAll,
      store,
    ).correctSession(actor(), SESSION, dto, KEY);
    expect(r).toMatchObject({
      version: 2,
      supersedes_version: 1,
      state: 'corrected',
      retained_versions: 2,
    });
    expect(store.appendSessionVersion.mock.calls[0][3]).toBe(1);
  });
});

describe('FR-002 / US-85.2 roster uses the exact policy and no default threshold', () => {
  it('stamps versions and returns pending review when the rule is missing', async () => {
    const store = mockStore({
      sessionRoster: () =>
        Promise.resolve({
          sessionId: SESSION,
          sessionKind: 'lecture',
          rosterVersion: 2,
          nextCursor: null,
          policy: {
            policyId: 'p1',
            version: 7,
            approved: true,
            rules: {
              placement: {
                unit: 'placement',
                sessionKinds: [],
                threshold: 0.6,
              },
            },
          },
          scheduled: [],
          registrations: [
            {
              learnerId: 'l1',
              unitKey: 'placement',
              registeredKinds: [],
              exemptItemIds: [],
              accommodatedItemIds: [],
            },
            {
              learnerId: 'l2',
              unitKey: 'offering',
              registeredKinds: ['lecture'],
              exemptItemIds: [],
              accommodatedItemIds: [],
            },
          ],
        }),
    });
    const r = await new TertiaryAttendanceSessionsService(
      admitAll,
      store,
    ).openRoster(actor(), SESSION, { organization_id: ORG });
    expect(r.pagination).toBe('LIVE_KEYSET');
    expect(r).toMatchObject({
      roster_version: 2,
      policy_id: 'p1',
      policy_version: 7,
    });
    expect(r.learners[0]).toMatchObject({
      unit: 'placement',
      threshold: 0.6,
      denominator: null,
    });
    expect(r.learners[1]).toMatchObject({
      unit_status: 'pending_review',
      threshold: null,
      pending_reason: 'rule_missing',
    });
  });
});

describe('FR-002 roster for an unknown or foreign session', () => {
  it('is an opaque not-found', async () => {
    const store = mockStore({ sessionRoster: () => Promise.resolve(null) });
    await expect(
      new TertiaryAttendanceSessionsService(admitAll, store).openRoster(
        actor(),
        SESSION,
        { organization_id: ORG },
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  });
});

describe('FR-003 / US-85.3 migration review gate', () => {
  const svc = new TertiaryAttendanceSessionsService(admitAll, mockStore());
  const proposal = {
    tables: [
      {
        name: 'course_sessions',
        columns: ['id', 'tenant_id', 'organization_id'],
        aggregate: 'course_session',
      },
    ],
    foreign_keys: [
      {
        from_table: 'course_sessions',
        to_table: 'course_offerings',
        columns: ['id'],
      },
    ],
    existing_aggregates: ['school_attendance'],
    reviewed_aggregates: [],
    reconciliation_decision_accepted: true,
  };

  it('rejects a cross-tenant foreign key before schema execution', () => {
    expect(codeOf(() => svc.reviewMigrationProposal(proposal))).toBe(
      ErrorCode.TERTIARY_ATTENDANCE_MIGRATION_REJECTED,
    );
  });

  it('rejects an unreviewed duplicate aggregate and a malformed proposal', () => {
    const dup = {
      ...proposal,
      foreign_keys: [],
      tables: [{ ...proposal.tables[0], aggregate: 'school_attendance' }],
    };
    expect(codeOf(() => svc.reviewMigrationProposal(dup))).toBe(
      ErrorCode.TERTIARY_ATTENDANCE_MIGRATION_REJECTED,
    );
    expect(codeOf(() => svc.reviewMigrationProposal({ tables: 'x' }))).toBe(
      ErrorCode.TERTIARY_ATTENDANCE_MIGRATION_REJECTED,
    );
  });

  it('accepts a fully scoped proposal with the reconciliation decision', () => {
    const ok = {
      ...proposal,
      foreign_keys: [
        {
          ...proposal.foreign_keys[0],
          columns: ['tenant_id', 'organization_id', 'offering_id'],
        },
      ],
    };
    expect(svc.reviewMigrationProposal(ok)).toEqual({
      safe: true,
      code: null,
      violations: [],
    });
  });
});
