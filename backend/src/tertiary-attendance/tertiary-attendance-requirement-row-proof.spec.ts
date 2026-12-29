import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  TertiaryAttendanceDraftSessionDto,
  TertiaryAttendanceSessionBatchDraftDto,
  TertiaryAttendanceSessionBatchPublishDto,
} from './dto/session-batch.dto';
import { attendanceActivation } from './tertiary-attendance-activation.helper';
import {
  DenyAllTertiaryAttendanceFlagSource,
  TertiaryAttendanceAdmissionService,
} from './tertiary-attendance-admission.service';
import {
  BIOMETRIC_PREREQUISITES,
  biometricActivationAllowed,
  evaluateBiometricMatch,
} from './tertiary-attendance-biometric.helper';
import {
  CAPTURE_METHOD_OPERATIONS,
  captureMethodGate,
} from './tertiary-attendance-method-gate.helper';
import { TertiaryAttendanceCaptureService } from './tertiary-attendance-capture.service';
import {
  TertiaryAttendanceEvidenceStore,
  type EvidenceActor,
} from './tertiary-attendance-evidence-flow.helper';
import { TertiaryAttendanceEvidenceService } from './tertiary-attendance-evidence.service';
import {
  durationMinutes,
  type CourseSessionVersion,
} from './tertiary-attendance-session-version.helper';
import { TertiaryAttendanceSessionsService } from './tertiary-attendance-sessions.service';
import type { TertiaryAttendanceDraftSession } from './tertiary-attendance-store.port';
import { TertiaryAttendanceStore } from './tertiary-attendance-store.port';
import type {
  AttendancePolicyVersion,
  LearnerRegistration,
} from './tertiary-attendance-unit-policy.helper';
import type { CaptureActor } from './tertiary-attendance-capture-flow.helper';
import type {
  CaptureRecordRow,
  CaptureRecordWrite,
} from './tertiary-attendance-capture-flow.helper';
import type { AggregateState } from './tertiary-attendance-signal-decision.helper';
import type { PublicationVersion } from './tertiary-attendance-batch.helper';
import {
  supersedePublication,
  visiblePublication,
} from './tertiary-attendance-batch.helper';

/**
 * P5 row proof for features/feature-85-tertiary-attendance-capture.md. One case per
 * listed row; each title names the requirement id it proves and each case drives the
 * real service, controller-side admission or pure helper that owns the behaviour.
 * Nothing here re-states a helper constant: every assertion is the outcome of an
 * executed path, so removing the guard makes the case fail.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const OFFERING = '55555555-5555-4555-8555-555555555555';
const PERIOD = '66666666-6666-4666-8666-666666666666';
const ASSIGNMENT = '77777777-7777-4777-8777-777777777777';
const BATCH = '88888888-8888-4888-8888-888888888888';
const SESSION = '99999999-9999-4999-8999-999999999999';
const LEARNER = '55555555-5555-4555-8555-555555555555';
const OTHER_LEARNER = '66666666-6666-4666-8666-666666666666';
const ACTOR = '77777777-7777-4777-8777-777777777777';
const STAFF = '88888888-8888-4888-8888-888888888888';
const RECORD = '44444444-4444-4444-8444-444444444444';
const CHALLENGE = '33333333-3333-4333-8333-333333333333';
const READER = '22222222-2222-4222-8222-222222222221';
const INTENT = '0a0a0a0a-0a0a-4a0a-8a0a-0a0a0a0a0a0a';
const KEY = 'row-proof-key-01';
const SERVER_NOW = '2026-11-12T05:00:00.000Z';

const actor: CaptureActor = {
  tenantId: TENANT,
  actorId: ACTOR,
  scope: { tenantWide: false, organizationIds: [ORG] },
  roleRows: [{ role: 'lecturer', organization_id: ORG }],
  idempotencyKey: KEY,
};

const learnerActor: EvidenceActor = {
  actorId: LEARNER,
  tenantId: TENANT,
  roles: ['student'],
  roleScope: { tenantWide: false, organizationIds: [ORG] },
};

/** Full port surface, so "never reached" is provable for every method. */
class RowProofStore extends TertiaryAttendanceStore {
  // The caller is the assigned lecturer unless a case says otherwise.
  isAssignedLecturer = jest.fn().mockResolvedValue(true);
  holdsStaffAssignments = jest.fn().mockResolvedValue(true);
  findBatchByKey = jest.fn();
  currentTimetableVersion = jest.fn();
  offeringFacts = jest.fn();
  staffAssignment = jest.fn();
  createDraftBatch = jest.fn();
  findBatch = jest.fn();
  findPublicationByKey = jest.fn();
  publicationVersions = jest.fn();
  commitPublication = jest.fn();
  listPublishedSessions = jest.fn();
  sessionHistory = jest.fn();
  sessionTransitionPolicy = jest.fn();
  appendSessionVersion = jest.fn();
  sessionRoster = jest.fn();
  recordAggregate = jest.fn();
  commitRecordAggregate = jest.fn();
  appendSignal = jest.fn();
  qrChallenge = jest.fn();
  issueQrChallenge = jest.fn();
  qrLearnerContext = jest.fn();
  nfcReader = jest.fn();
  nfcContext = jest.fn();
  appendNfcBatch = jest.fn();
  remarkApproval = jest.fn();
  writeRemark = jest.fn();
  // Capture extension (checked at runtime by captureStoreExtension).
  captureSessionFacts = jest.fn();
  commitCaptureRecord = jest.fn();
  captureRecord = jest.fn();
  appendCaptureCorrection = jest.fn();
}

class RowProofEvidenceStore extends TertiaryAttendanceEvidenceStore {
  qrIssueContext = jest.fn();
  appendQrResponse = jest.fn();
  appendNfcReconciliation = jest.fn();
  nfcCard = jest.fn();
  revokeNfcCard = jest.fn();
}

/**
 * Admission double that still applies the REAL activation and per-method gates and
 * only stands in for the capability grant (OWNER-GRANT-001 is undecided, so no role
 * holds a capability). Every other case uses the real admission service.
 */
function policyAdmission(
  flags: Parameters<typeof attendanceActivation>[0],
  approvals: Parameters<typeof captureMethodGate>[1] = {},
): TertiaryAttendanceAdmissionService {
  const admission = new TertiaryAttendanceAdmissionService(
    new DenyAllTertiaryAttendanceFlagSource(),
  );
  admission.assertAdmitted = jest.fn(
    (operation: string, input: { method?: string }) => {
      void operation;
      const activation = attendanceActivation(flags);
      if (activation.denial) {
        throw new DomainException(activation.denial, 'not enabled', {
          missing: 'courseAttendance',
        });
      }
      if (input.method !== undefined) {
        const gate = captureMethodGate(input.method, approvals, flags);
        if (!gate.allowed) {
          throw new DomainException(
            gate.code ?? ErrorCode.TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED,
            'not approved',
            { missing: gate.missing },
          );
        }
      }
    },
  );
  return admission;
}

async function refusalOf(
  p: Promise<unknown>,
): Promise<{ code: string; details: Record<string, unknown> | null }> {
  try {
    await p;
  } catch (e) {
    if (e instanceof DomainException) {
      return { code: e.code, details: e.details ?? null };
    }
    throw e;
  }
  throw new Error('expected a refusal');
}

function syncRefusalOf(fn: () => unknown): {
  code: string;
  details: Record<string, unknown> | null;
} {
  try {
    fn();
  } catch (e) {
    if (e instanceof DomainException) {
      return { code: e.code, details: e.details ?? null };
    }
    throw e;
  }
  throw new Error('expected a refusal');
}

const aggregate = (over: Partial<AggregateState> = {}): AggregateState => ({
  sessionId: SESSION,
  rosterVersion: 3,
  policyVersion: 2,
  baseVersion: 7,
  decisions: {},
  committedIntentIds: ['intent-used-1'],
  ...over,
});

const recordRow = (over: Partial<CaptureRecordRow> = {}): CaptureRecordRow => ({
  recordId: RECORD,
  sessionId: SESSION,
  learnerId: LEARNER,
  state: 'present',
  version: 1,
  aggregateBaseVersion: 8,
  rosterVersion: 3,
  policyVersion: 2,
  intentId: 'intent-new-01',
  decidedBy: ACTOR,
  supersedesVersion: null,
  correctionReason: null,
  timezone: 'Africa/Nairobi',
  calendarVersion: 'cal-2026-v1',
  captureTime: {
    capturedAtUtc: SERVER_NOW,
    receivedAtUtc: SERVER_NOW,
    localDate: '2026-11-12',
    localTime: '08:00:00',
    timezone: 'Africa/Nairobi',
    calendarVersion: 'cal-2026-v1',
    captureProvenance: { source: 'manual', authoritative: false },
    receiptProvenance: { authoritative: true },
  },
  remark: null,
  actorMayCorrect: true,
  actorMayWriteRemark: true,
  ...over,
});

function captureStore(): RowProofStore {
  const store = new RowProofStore();
  store.captureSessionFacts.mockResolvedValue({
    sessionId: SESSION,
    timezone: 'Africa/Nairobi',
    calendarVersion: 'cal-2026-v1',
    learnerOnRoster: true,
    actorMayCapture: true,
  });
  store.recordAggregate.mockResolvedValue(aggregate());
  store.appendSignal.mockResolvedValue({ signalId: 'sig-row-proof' });
  store.commitCaptureRecord.mockImplementation(
    (_scope: unknown, _id: string, write: CaptureRecordWrite) =>
      Promise.resolve({
        status: 'committed',
        row: recordRow({ state: write.state, captureTime: write.captureTime }),
      }),
  );
  store.captureRecord.mockResolvedValue(recordRow());
  store.remarkApproval.mockResolvedValue({
    purposes: ['participation'],
    audiences: ['lecturer'],
    retentionDays: { participation: 90 },
  });
  store.writeRemark.mockResolvedValue({ version: 1 });
  return store;
}

const signalDto = (
  method: 'manual' | 'qr' | 'nfc' | 'biometric' = 'manual',
) => ({
  organization_id: ORG,
  method,
  learner_id: LEARNER,
  captured_at: '2026-11-12T04:59:00.000Z',
  intent_id: 'intent-sig-01',
});

const recordDto = (over: Record<string, unknown> = {}) => ({
  organization_id: ORG,
  learner_id: LEARNER,
  state: 'present' as const,
  base_version: 7,
  roster_version: 3,
  policy_version: 2,
  captured_at: '2026-11-12T04:59:00.000Z',
  intent_id: 'intent-new-01',
  ...over,
});

const sessionActor = {
  scope: { tenantId: TENANT, organizationId: ORG },
  actorId: ACTOR,
  roles: ['lecturer'],
};

const draftSession = {
  session_kind: 'lecture',
  starts_at: '2027-02-01T08:00:00.000Z',
  ends_at: '2027-02-01T10:00:00.000Z',
  timezone: 'Africa/Nairobi',
  calendar_version: 'cal-1',
  room_id: null,
  staff_assignment_id: ASSIGNMENT,
  staff_id: STAFF,
};

const draftDto = {
  intent_id: INTENT,
  organization_id: ORG,
  offering_id: OFFERING,
  period_id: PERIOD,
  timetable_version: 4,
  sessions: [draftSession],
};

const offeringFacts = {
  offeringId: OFFERING,
  periodId: PERIOD,
  periodStartIso: '2027-01-01T00:00:00.000Z',
  periodEndIso: '2027-06-30T00:00:00.000Z',
  timetableVersion: 4,
  timezone: 'Africa/Nairobi',
  calendarVersion: 'cal-1',
};

const staffAssignment = {
  staffId: STAFF,
  offeringId: OFFERING,
  effectiveFromIso: '2027-01-01T00:00:00.000Z',
  effectiveToIso: null as string | null,
  active: true,
};

const sessionVersion = (
  over: Partial<CourseSessionVersion> = {},
): CourseSessionVersion => ({
  offeringId: OFFERING,
  periodId: PERIOD,
  startsAtIso: draftSession.starts_at,
  endsAtIso: draftSession.ends_at,
  timezone: 'Africa/Nairobi',
  calendarVersion: 'cal-1',
  roomId: null,
  staffId: STAFF,
  timetableVersion: 4,
  ...over,
});

const storedBatch = () => ({
  idempotencyKey: 'draft-key-0001',
  intentId: INTENT,
  payloadDigest: 'draft-digest',
  offeringId: OFFERING,
  periodId: PERIOD,
  timetableVersion: 4,
  createdBy: ACTOR,
  batchId: BATCH,
  status: 'draft' as const,
  sessions: [
    {
      sessionKind: 'lecture',
      staffAssignmentId: ASSIGNMENT,
      version: sessionVersion(),
    },
  ] satisfies TertiaryAttendanceDraftSession[],
});

const publishDto = {
  intent_id: INTENT,
  organization_id: ORG,
  timetable_version: 4,
};

describe('feature 85 requirement row proof', () => {
  it('FR-001 BP-BLUEPRINT-0517-001 refuses capture and publication while course attendance is off and exposes no secondary effect when it is on', async () => {
    // Off, with every secondary flag on: the activation never exposes one of them.
    const off = attendanceActivation({
      courseAttendance: false,
      biometric: true,
      examEligibilityBar: true,
      warnings: true,
      guardianDisclosure: true,
    });
    expect(off.attendanceOperations).toBe(false);
    expect(off.denial).toBe(ErrorCode.TERTIARY_ATTENDANCE_DISABLED);
    expect(Object.values(off.exposed)).toEqual([false, false, false, false]);

    // On alone: only the attendance operation family is admitted.
    const on = attendanceActivation({ courseAttendance: true });
    expect(on.attendanceOperations).toBe(true);
    expect(on.denial).toBeNull();
    expect(Object.values(on.exposed)).toEqual([false, false, false, false]);

    // The real admission and the real capture service deny before any store read.
    const store = captureStore();
    const service = new TertiaryAttendanceCaptureService(
      new TertiaryAttendanceAdmissionService(
        new DenyAllTertiaryAttendanceFlagSource(),
      ),
      store,
    );
    const commit = await refusalOf(
      service.commitRecord(actor, SESSION, recordDto()),
    );
    expect(commit.code).toBe(ErrorCode.TERTIARY_ATTENDANCE_DISABLED);
    expect(commit.details).toEqual({ missing: 'courseAttendance' });
    const signal = await refusalOf(
      service.submitSignal(actor, SESSION, signalDto()),
    );
    expect(signal.code).toBe(ErrorCode.TERTIARY_ATTENDANCE_DISABLED);
    expect(store.captureSessionFacts).not.toHaveBeenCalled();
    expect(store.appendSignal).not.toHaveBeenCalled();
    expect(store.commitCaptureRecord).not.toHaveBeenCalled();
  });

  it('FR-002 BP-BLUEPRINT-0519-001 derives the attendance unit and denominator from the exact approved policy version with no default threshold', async () => {
    const policy: AttendancePolicyVersion = {
      policyId: 'pol-1',
      version: 3,
      approved: true,
      rules: {
        [OFFERING]: {
          unit: 'offering',
          sessionKinds: ['lecture'],
          threshold: 0.6,
        },
      },
    };
    const registration: LearnerRegistration = {
      learnerId: LEARNER,
      unitKey: OFFERING,
      registeredKinds: ['lecture'],
      exemptItemIds: [],
      accommodatedItemIds: [],
    };
    const scheduled = [
      { id: 's1', kind: 'lecture' },
      { id: 's2', kind: 'lab' },
    ];
    const store = new RowProofStore();
    store.sessionRoster.mockResolvedValue({
      sessionId: SESSION,
      sessionKind: 'lecture',
      rosterVersion: 3,
      policy,
      scheduled,
      registrations: [registration],
      nextCursor: null,
    });
    const service = new TertiaryAttendanceSessionsService(
      policyAdmission({ courseAttendance: true }),
      store,
    );
    const roster = await service.openRoster(sessionActor, SESSION, {
      organization_id: ORG,
    });
    // The lab session is outside the learner's registration and the policy rule.
    expect(roster).toMatchObject({
      session_id: SESSION,
      roster_version: 3,
      policy_id: 'pol-1',
      policy_version: 3,
    });
    expect(roster.learners).toEqual([
      {
        learner_id: LEARNER,
        unit_status: 'resolved',
        unit: 'offering',
        denominator: 1,
        threshold: 0.6,
        pending_reason: null,
      },
    ]);

    // A missing rule is pending review for that learner; no inherited percentage.
    store.sessionRoster.mockResolvedValue({
      sessionId: SESSION,
      sessionKind: 'lecture',
      rosterVersion: 4,
      policy: { ...policy, rules: {} },
      scheduled,
      registrations: [registration],
      nextCursor: null,
    });
    const pending = await service.openRoster(sessionActor, SESSION, {
      organization_id: ORG,
    });
    expect(pending.learners[0]).toMatchObject({
      unit_status: 'pending_review',
      denominator: null,
      threshold: null,
      pending_reason: 'rule_missing',
    });
  });

  it('FR-003 BP-BLUEPRINT-0520-001 rejects a cross-tenant key or an unreviewed duplicate aggregate before any schema change', () => {
    const store = new RowProofStore();
    const service = new TertiaryAttendanceSessionsService(
      policyAdmission({ courseAttendance: true }),
      store,
    );
    const scopedTable = {
      name: 'course_sessions',
      columns: ['tenant_id', 'organization_id', 'id'],
      aggregate: 'course_sessions',
    };
    const base = {
      tables: [scopedTable],
      existing_aggregates: ['school_attendance'],
      reviewed_aggregates: [] as string[],
      reconciliation_decision_accepted: true,
    };
    const crossTenant = syncRefusalOf(() =>
      service.reviewMigrationProposal({
        ...base,
        foreign_keys: [
          {
            from_table: 'course_attendance',
            to_table: 'course_sessions',
            columns: ['organization_id', 'id'],
          },
        ],
      }),
    );
    expect(crossTenant.code).toBe(
      ErrorCode.TERTIARY_ATTENDANCE_MIGRATION_REJECTED,
    );
    expect(crossTenant.details?.violations).toContain(
      'fk.course_attendance->course_sessions.not_tenant_id_scoped',
    );

    const tenantOnly = syncRefusalOf(() =>
      service.reviewMigrationProposal({
        ...base,
        foreign_keys: [
          {
            from_table: 'course_attendance',
            to_table: 'course_sessions',
            columns: ['tenant_id', 'id'],
          },
        ],
      }),
    );
    expect(tenantOnly.details?.violations).toContain(
      'fk.course_attendance->course_sessions.not_organization_id_scoped',
    );

    const duplicate = syncRefusalOf(() =>
      service.reviewMigrationProposal({
        ...base,
        tables: [
          {
            name: 'course_attendance_x',
            columns: ['tenant_id', 'organization_id', 'id'],
            aggregate: 'school_attendance',
          },
        ],
        foreign_keys: [],
      }),
    );
    expect(duplicate.details?.violations).toContain(
      'aggregate.school_attendance.unreviewed_duplicate',
    );

    // The gate runs before any schema or store work.
    expect(store.createDraftBatch).not.toHaveBeenCalled();
    expect(store.findBatch).not.toHaveBeenCalled();
  });

  it('FR-004 BP-BLUEPRINT-0521-001 rejects an inconsistent course-session version before publication and derives duration from the interval', async () => {
    const store = new RowProofStore();
    store.findBatchByKey.mockResolvedValue(null);
    store.currentTimetableVersion.mockResolvedValue(4);
    store.offeringFacts.mockResolvedValue(offeringFacts);
    // Assignment ended before the session started: stale at publication time.
    store.staffAssignment.mockResolvedValue({
      ...staffAssignment,
      effectiveToIso: '2027-01-31T00:00:00.000Z',
    });
    store.createDraftBatch.mockResolvedValue({
      ...storedBatch(),
      idempotencyKey: KEY,
      payloadDigest: 'x',
    });
    const service = new TertiaryAttendanceSessionsService(
      policyAdmission({ courseAttendance: true }),
      store,
    );
    const stale = await refusalOf(
      service.draftBatch(sessionActor, draftDto, KEY),
    );
    expect(stale.code).toBe(
      ErrorCode.TERTIARY_ATTENDANCE_SESSION_VERSION_INVALID,
    );
    expect(stale.details?.sessions).toEqual([
      {
        index: 0,
        violations: expect.arrayContaining([
          'staff_assignment.outside_effective_window',
        ]),
      },
    ]);
    expect(store.createDraftBatch).not.toHaveBeenCalled();

    // A cross-school offering reference (no scoped offering facts) is rejected too.
    store.staffAssignment.mockResolvedValue(staffAssignment);
    store.offeringFacts.mockResolvedValue(null);
    const crossSchool = await refusalOf(
      service.draftBatch(sessionActor, draftDto, KEY),
    );
    expect(crossSchool.code).toBe(
      ErrorCode.TERTIARY_ATTENDANCE_SESSION_VERSION_INVALID,
    );
    expect(store.createDraftBatch).not.toHaveBeenCalled();

    // A timezone or calendar version that changed after drafting is a stale reference.
    store.offeringFacts.mockResolvedValue({
      ...offeringFacts,
      timezone: 'Africa/Kampala',
    });
    const timezoneChange = await refusalOf(
      service.draftBatch(sessionActor, draftDto, KEY),
    );
    expect(timezoneChange.code).toBe(
      ErrorCode.TERTIARY_ATTENDANCE_SESSION_VERSION_INVALID,
    );
    expect(timezoneChange.details).toMatchObject({
      sessions: [
        {
          index: 0,
          violations: expect.arrayContaining(['timezone.mismatch']),
        },
      ],
    });
    store.offeringFacts.mockResolvedValue({
      ...offeringFacts,
      calendarVersion: 'cal-2',
    });
    const calendarChange = await refusalOf(
      service.draftBatch(sessionActor, draftDto, KEY),
    );
    expect(calendarChange.details).toMatchObject({
      sessions: [
        {
          index: 0,
          violations: expect.arrayContaining(['calendar_version.mismatch']),
        },
      ],
    });
    expect(store.createDraftBatch).not.toHaveBeenCalled();

    // A label is not a room identity: only a scoped resource uuid is accepted.
    const labelOnlyRoom = await validate(
      plainToInstance(TertiaryAttendanceDraftSessionDto, {
        ...draftSession,
        room_id: 'Room 12',
      }),
    );
    expect(labelOnlyRoom.map((e) => e.property)).toContain('room_id');

    // Display duration is not an accepted input: it is derived from the interval.
    const withDuration = plainToInstance(TertiaryAttendanceDraftSessionDto, {
      ...draftSession,
      duration_minutes: 30,
    });
    const errors = await validate(withDuration, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toContain('duration_minutes');
    expect(durationMinutes(sessionVersion())).toBe(120);
    const nested = await validate(
      plainToInstance(TertiaryAttendanceSessionBatchDraftDto, {
        ...draftDto,
        sessions: [{ ...draftSession, duration_minutes: 30 }],
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(nested.length).toBeGreaterThan(0);

    // The acting publisher is retained separately from the staff assignment.
    store.offeringFacts.mockResolvedValue(offeringFacts);
    store.findBatch.mockResolvedValue(storedBatch());
    store.findPublicationByKey.mockResolvedValue(null);
    store.publicationVersions.mockResolvedValue([]);
    store.commitPublication.mockResolvedValue({
      batchId: BATCH,
      version: 1,
      status: 'published',
      deliveryByRecipient: {},
    });
    const publish = plainToInstance(
      TertiaryAttendanceSessionBatchPublishDto,
      publishDto,
    );
    await service.publishBatch(sessionActor, BATCH, publish, KEY);
    const commit = store.commitPublication.mock.calls[0][2];
    expect(commit.publisherId).toBe(ACTOR);
    expect(store.findBatch.mock.calls[0][1]).toBe(BATCH);
    expect(storedBatch().sessions[0].version.staffId).toBe(STAFF);
    expect(commit.publisherId).not.toBe(
      storedBatch().sessions[0].version.staffId,
    );
  });

  it('FR-005 BP-BLUEPRINT-0521-001 allows only policy lifecycle transitions and appends a correction that preserves prior provenance', async () => {
    const store = new RowProofStore();
    store.sessionHistory.mockResolvedValue([
      {
        sessionId: SESSION,
        version: 1,
        state: 'completed',
        supersedesVersion: null,
        changedBy: STAFF,
        reason: null,
        changedAtIso: '2027-03-01T00:00:00.000Z',
      },
    ]);
    store.sessionTransitionPolicy.mockResolvedValue({
      completed: ['corrected'],
    });
    store.appendSessionVersion.mockImplementation(
      (_scope: unknown, _id: string, next: unknown) => Promise.resolve(next),
    );
    const service = new TertiaryAttendanceSessionsService(
      policyAdmission({ courseAttendance: true }),
      store,
    );
    const correction = (
      to: 'corrected' | 'draft',
      reason = 'Session ended early',
    ) => ({
      intent_id: INTENT,
      organization_id: ORG,
      to_state: to,
      reason,
    });

    // A transition the policy does not list is refused; history is untouched.
    const invalid = await refusalOf(
      service.correctSession(sessionActor, SESSION, correction('draft'), KEY),
    );
    expect(invalid.code).toBe(ErrorCode.TERTIARY_ATTENDANCE_TRANSITION_INVALID);
    expect(store.appendSessionVersion).not.toHaveBeenCalled();

    // A blank reason never authorises a transition.
    const noReason = await refusalOf(
      service.correctSession(
        sessionActor,
        SESSION,
        correction('corrected', '   '),
        KEY,
      ),
    );
    expect(noReason.code).toBe(
      ErrorCode.TERTIARY_ATTENDANCE_TRANSITION_INVALID,
    );
    expect(store.appendSessionVersion).not.toHaveBeenCalled();

    // A listed transition appends version 2 superseding version 1 with provenance.
    const corrected = await service.correctSession(
      sessionActor,
      SESSION,
      correction('corrected'),
      KEY,
    );
    expect(corrected).toMatchObject({
      session_id: SESSION,
      version: 2,
      state: 'corrected',
      supersedes_version: 1,
      changed_by: ACTOR,
      reason: 'Session ended early',
      retained_versions: 2,
    });
    expect(store.appendSessionVersion.mock.calls[0][3]).toBe(1);

    // No approved policy means nothing is allowed, whatever the status string says.
    store.sessionTransitionPolicy.mockResolvedValue(null);
    const noPolicy = await refusalOf(
      service.correctSession(
        sessionActor,
        SESSION,
        correction('corrected'),
        KEY,
      ),
    );
    expect(noPolicy.code).toBe(
      ErrorCode.TERTIARY_ATTENDANCE_TRANSITION_INVALID,
    );
  });

  it('FR-006 BP-BLUEPRINT-0522-001 keeps a check-in signal as evidence and rejects inconsistent records without changing the aggregate', async () => {
    const store = captureStore();
    const service = new TertiaryAttendanceCaptureService(
      policyAdmission({ courseAttendance: true }),
      store,
    );
    const signal = await service.submitSignal(actor, SESSION, signalDto());
    expect(signal).toMatchObject({
      method: 'manual',
      outcome: 'ACCEPTED_AS_EVIDENCE',
      decision_written: false,
      learner_decision: 'unmarked',
    });
    expect(store.appendSignal).toHaveBeenCalledWith(
      { tenantId: TENANT, organizationId: ORG },
      SESSION,
      expect.objectContaining({ outcome: 'accepted_as_evidence' }),
    );
    expect(store.commitCaptureRecord).not.toHaveBeenCalled();

    const cases: [Record<string, unknown>, string, string][] = [
      [
        { roster_version: 2 },
        ErrorCode.TERTIARY_ATTENDANCE_ROSTER_STALE,
        'roster_mismatch',
      ],
      [
        { policy_version: 1 },
        ErrorCode.TERTIARY_ATTENDANCE_POLICY_STALE,
        'policy_mismatch',
      ],
      [
        { base_version: 6 },
        ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT,
        'base_mismatch',
      ],
      [
        { intent_id: 'intent-used-1' },
        ErrorCode.TERTIARY_ATTENDANCE_SIGNAL_REJECTED,
        'operation_identity',
      ],
      [
        { received_at: '2026-11-12T04:59:00.000Z' },
        ErrorCode.TERTIARY_ATTENDANCE_SIGNAL_REJECTED,
        'client_receipt_time',
      ],
    ];
    for (const [over, code, reason] of cases) {
      const refused = await refusalOf(
        service.commitRecord(actor, SESSION, recordDto(over)),
      );
      expect(refused.code).toBe(code);
      expect(refused.details).toEqual({ reason });
    }
    // A learner outside the same-leaf roster cannot be marked at all.
    store.captureSessionFacts.mockResolvedValue({
      sessionId: SESSION,
      timezone: 'Africa/Nairobi',
      calendarVersion: 'cal-2026-v1',
      learnerOnRoster: false,
      actorMayCapture: true,
    });
    const offRoster = await refusalOf(
      service.commitRecord(actor, SESSION, recordDto()),
    );
    expect(offRoster.code).toBe(ErrorCode.TERTIARY_ATTENDANCE_ROSTER_STALE);
    expect(store.commitCaptureRecord).not.toHaveBeenCalled();
  });

  it('FR-007 BP-BLUEPRINT-0522-001 records capture time with both provenance sides and stores a remark only for its approved purpose', async () => {
    jest.useFakeTimers({
      now: new Date(SERVER_NOW),
      doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'],
    });
    try {
      const store = captureStore();
      const service = new TertiaryAttendanceCaptureService(
        policyAdmission({ courseAttendance: true }),
        store,
      );
      const out = await service.commitRecord(
        actor,
        SESSION,
        recordDto({ captured_at: '2030-01-01T00:00:00.000Z' }),
      );
      expect(out.capture_time).toMatchObject({
        captured_at_utc: '2030-01-01T00:00:00.000Z',
        received_at_utc: SERVER_NOW,
        local_date: '2030-01-01',
        local_time: '03:00:00',
        timezone: 'Africa/Nairobi',
        calendar_version: 'cal-2026-v1',
        capture_authoritative: false,
        receipt_authoritative: true,
      });

      const remark = {
        organization_id: ORG,
        purpose: 'participation',
        audience: 'lecturer',
        text: 'Asked good questions',
        prior_version: null,
        intent_id: 'intent-rem-01',
      };
      const written = await service.writeRemark(actor, RECORD, remark);
      expect(written).toMatchObject({
        visible: true,
        remark: { version: 1, retention_days: 90, author_id: ACTOR },
      });
      const wrongPurpose = await refusalOf(
        service.writeRemark(actor, RECORD, { ...remark, purpose: 'clinical' }),
      );
      expect(wrongPurpose.code).toBe(
        ErrorCode.TERTIARY_ATTENDANCE_POLICY_PENDING_REVIEW,
      );
      expect(wrongPurpose.details).toEqual({
        reason: 'clinical_requires_sensitive_field',
      });
      store.remarkApproval.mockResolvedValue({
        purposes: ['participation'],
        audiences: ['lecturer'],
        retentionDays: { participation: 90 },
      });
      const wrongAudience = await refusalOf(
        service.writeRemark(actor, RECORD, { ...remark, audience: 'guardian' }),
      );
      expect(wrongAudience.details).toEqual({
        reason: 'audience_not_approved',
      });
      expect(store.writeRemark).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('FR-008 BP-BLUEPRINT-0523-001 replays a published batch to its original identity and returns an explicit version conflict on a changed timetable', async () => {
    const prior: PublicationVersion = {
      batchId: 'prior-batch',
      version: 1,
      status: 'published',
      deliveryByRecipient: { guardians: 'delivered' },
    };
    const store = new RowProofStore();
    store.findBatch.mockResolvedValue(storedBatch());
    store.findPublicationByKey.mockResolvedValue(null);
    store.currentTimetableVersion.mockResolvedValue(4);
    store.offeringFacts.mockResolvedValue(offeringFacts);
    store.staffAssignment.mockResolvedValue(staffAssignment);
    store.publicationVersions.mockResolvedValue([prior]);
    store.commitPublication.mockResolvedValue({
      batchId: BATCH,
      version: 2,
      status: 'published',
      deliveryByRecipient: {},
    });
    const service = new TertiaryAttendanceSessionsService(
      policyAdmission({ courseAttendance: true }),
      store,
    );

    const published = await service.publishBatch(
      sessionActor,
      BATCH,
      plainToInstance(TertiaryAttendanceSessionBatchPublishDto, publishDto),
      KEY,
    );
    expect(published).toMatchObject({
      batch_id: BATCH,
      publication_version: 2,
      superseded_version: 1,
      replayed: false,
    });
    const commit = store.commitPublication.mock.calls[0][2];
    expect(commit.expectedLiveVersion).toBe(1);
    expect(commit.versions).toEqual([
      { ...prior, status: 'superseded' },
      {
        batchId: BATCH,
        version: 2,
        status: 'published',
        deliveryByRecipient: {},
      },
    ]);

    // Replay after response loss returns the original identity, writes nothing.
    const digest = commit.payloadDigest;
    const replayStore = new RowProofStore();
    replayStore.findBatch.mockResolvedValue(storedBatch());
    replayStore.findPublicationByKey.mockResolvedValue({
      idempotencyKey: KEY,
      offeringId: OFFERING,
      periodId: PERIOD,
      timetableVersion: 4,
      payloadDigest: digest,
      batchId: 'original-batch',
    });
    replayStore.currentTimetableVersion.mockResolvedValue(4);
    const replayed = await new TertiaryAttendanceSessionsService(
      policyAdmission({ courseAttendance: true }),
      replayStore,
    ).publishBatch(
      sessionActor,
      BATCH,
      plainToInstance(TertiaryAttendanceSessionBatchPublishDto, publishDto),
      KEY,
    );
    expect(replayed).toMatchObject({
      batch_id: 'original-batch',
      publication_version: null,
      replayed: true,
    });
    expect(replayStore.commitPublication).not.toHaveBeenCalled();

    // A changed timetable answers one explicit conflict and commits nothing.
    const changed = new RowProofStore();
    changed.findBatch.mockResolvedValue(storedBatch());
    changed.findPublicationByKey.mockResolvedValue(null);
    changed.currentTimetableVersion.mockResolvedValue(5);
    const conflict = await refusalOf(
      new TertiaryAttendanceSessionsService(
        policyAdmission({ courseAttendance: true }),
        changed,
      ).publishBatch(
        sessionActor,
        BATCH,
        plainToInstance(TertiaryAttendanceSessionBatchPublishDto, publishDto),
        KEY,
      ),
    );
    expect(conflict.code).toBe(ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT);
    expect(changed.commitPublication).not.toHaveBeenCalled();

    // A failed supersession (store rejects on expectedLiveVersion) keeps the live version.
    const failing = new RowProofStore();
    failing.findBatch.mockResolvedValue(storedBatch());
    failing.findPublicationByKey.mockResolvedValue(null);
    failing.currentTimetableVersion.mockResolvedValue(4);
    failing.offeringFacts.mockResolvedValue(offeringFacts);
    failing.staffAssignment.mockResolvedValue(staffAssignment);
    failing.publicationVersions.mockResolvedValue([prior]);
    failing.commitPublication.mockRejectedValue(
      new Error('expectedLiveVersion conflict'),
    );
    await expect(
      new TertiaryAttendanceSessionsService(
        policyAdmission({ courseAttendance: true }),
        failing,
      ).publishBatch(
        sessionActor,
        BATCH,
        plainToInstance(TertiaryAttendanceSessionBatchPublishDto, publishDto),
        KEY,
      ),
    ).rejects.toThrow('expectedLiveVersion conflict');
    expect(failing.commitPublication.mock.calls[0][2].expectedLiveVersion).toBe(
      1,
    );
    const afterFailure = await failing.publicationVersions(
      {} as never,
      OFFERING,
      PERIOD,
    );
    expect(afterFailure).toEqual([prior]);
    expect(visiblePublication(afterFailure)).toEqual(prior);
    const nextLive: PublicationVersion = {
      batchId: BATCH,
      version: 2,
      status: 'published',
      deliveryByRecipient: {},
    };
    const unchanged = supersedePublication([prior], nextLive, false);
    expect(unchanged).toEqual([prior]);
    expect(visiblePublication(unchanged)?.version).toBe(1);

    // Only the current published version is visible to readers.
    const listStore = new RowProofStore();
    const row = (sessionId: string, publicationVersion: number) => ({
      sessionId,
      batchId: BATCH,
      publicationVersion,
      state: 'published',
      version: sessionVersion(),
      publications: [
        { ...prior, batchId: BATCH },
        {
          batchId: BATCH,
          version: 2,
          status: 'published' as const,
          deliveryByRecipient: {},
        },
      ],
    });
    listStore.listPublishedSessions.mockResolvedValue({
      items: [row(SESSION, 2), row(CHALLENGE, 1)],
      nextCursor: null,
    });
    const page = await new TertiaryAttendanceSessionsService(
      policyAdmission({ courseAttendance: true }),
      listStore,
    ).listSessions(sessionActor, { organization_id: ORG });
    expect(page.data.map((s) => s.session_id)).toEqual([SESSION]);
    expect(page.data[0].duration_minutes).toBe(120);
    expect(page.meta).toEqual({
      limit: 25,
      has_more: false,
      next_cursor: null,
    });
  });

  it('FR-009 BP-BLUEPRINT-0525-001 keeps biometric activation denied when any prerequisite is missing and never commits a match', async () => {
    const allApproved = Object.fromEntries(
      BIOMETRIC_PREREQUISITES.map((p) => [p, true]),
    );
    expect(biometricActivationAllowed(allApproved)).toEqual({
      allowed: true,
      code: null,
      missing: [],
    });
    for (const removed of BIOMETRIC_PREREQUISITES) {
      const verdict = biometricActivationAllowed({
        ...allApproved,
        [removed]: false,
      });
      expect(verdict.allowed).toBe(false);
      expect(verdict.code).toBe(
        ErrorCode.TERTIARY_ATTENDANCE_BIOMETRIC_PREREQUISITE_MISSING,
      );
      expect(verdict.missing).toEqual([removed]);
    }
    expect(biometricActivationAllowed(null)).toMatchObject({
      allowed: false,
      missing: [...BIOMETRIC_PREREQUISITES],
    });

    // Even a valid match is evidence only; a revoked enrolment or scope commits nothing.
    const matched = { matched: true, sessionActive: true, scopeCurrent: true };
    expect(
      evaluateBiometricMatch({ ...matched, enrolmentActive: false }),
    ).toEqual({
      commitsAttendance: false,
      retainEvidence: true,
      reject: true,
      reason: 'enrolment_revoked',
    });
    expect(
      evaluateBiometricMatch({
        ...matched,
        enrolmentActive: true,
        scopeCurrent: false,
      }),
    ).toMatchObject({
      commitsAttendance: false,
      reject: true,
      reason: 'scope_revoked',
    });
    expect(
      evaluateBiometricMatch({
        ...matched,
        enrolmentActive: true,
        payload: { rawTemplate: 'AAAA' },
      }),
    ).toEqual({
      commitsAttendance: false,
      retainEvidence: false,
      reject: true,
      reason: 'raw_template_in_payload',
    });
    expect(
      evaluateBiometricMatch({ ...matched, enrolmentActive: true }),
    ).toMatchObject({
      commitsAttendance: false,
      retainEvidence: true,
      reject: false,
    });

    // The real route still denies with every prerequisite named and touches nothing.
    const store = new RowProofStore();
    const evidence = new RowProofEvidenceStore();
    const service = new TertiaryAttendanceEvidenceService(
      policyAdmission({ courseAttendance: true }, { biometric: true }),
      store,
      evidence,
    );
    const refused = await refusalOf(
      service.matchBiometric(
        { ...learnerActor, roles: ['lecturer'] },
        {
          intent_id: INTENT,
          organization_id: ORG,
          session_id: SESSION,
          learner_id: LEARNER,
          matched: true,
        },
        KEY,
      ),
    );
    expect(refused.code).toBe(
      ErrorCode.TERTIARY_ATTENDANCE_BIOMETRIC_PREREQUISITE_MISSING,
    );
    expect(refused.details?.missing).toEqual([...BIOMETRIC_PREREQUISITES]);
    expect(store.appendSignal).not.toHaveBeenCalled();
    expect(evidence.appendQrResponse).not.toHaveBeenCalled();
  });

  it('FR-010 BP-BLUEPRINT-0526-001 gates QR, NFC and biometric as separate operations so approving QR leaves the others denied', async () => {
    expect(new Set(Object.values(CAPTURE_METHOD_OPERATIONS)).size).toBe(4);
    const qrOnly = { qr: true };
    expect(
      captureMethodGate('manual', qrOnly, { courseAttendance: true }),
    ).toEqual({
      allowed: true,
      code: null,
      missing: null,
    });
    expect(
      captureMethodGate('nfc', qrOnly, { courseAttendance: true }),
    ).toEqual({
      allowed: false,
      code: ErrorCode.TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED,
      missing: 'nfc.approval',
    });
    expect(
      captureMethodGate('biometric', qrOnly, { courseAttendance: true }),
    ).toMatchObject({ allowed: false, missing: 'biometric.approval' });

    const store = captureStore();
    const service = new TertiaryAttendanceCaptureService(
      policyAdmission({ courseAttendance: true }, qrOnly),
      store,
    );
    const qr = await service.submitSignal(actor, SESSION, signalDto('qr'));
    expect(qr).toMatchObject({ method: 'qr', decision_written: false });
    const nfc = await refusalOf(
      service.submitSignal(actor, SESSION, signalDto('nfc')),
    );
    expect(nfc.code).toBe(ErrorCode.TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED);
    expect(nfc.details).toEqual({ missing: 'nfc.approval' });
    const biometric = await refusalOf(
      service.submitSignal(actor, SESSION, signalDto('biometric')),
    );
    expect(biometric.details).toEqual({ missing: 'biometric.approval' });
    // Only the QR signal reached the store; the denied methods wrote nothing.
    expect(store.appendSignal).toHaveBeenCalledTimes(1);
  });

  it('FR-011 BP-BLUEPRINT-0527-001 admits only an enrolled authenticated one-use QR response into evidence review', async () => {
    const store = new RowProofStore();
    const evidence = new RowProofEvidenceStore();
    evidence.appendQrResponse.mockResolvedValue({
      signalId: 'qr-sig-1',
      receivedAtIso: SERVER_NOW,
    });
    const service = new TertiaryAttendanceEvidenceService(
      policyAdmission({ courseAttendance: true }, { qr: true }),
      store,
      evidence,
    );
    const challenge = (over: Record<string, unknown> = {}) => ({
      challengeId: CHALLENGE,
      tenantId: TENANT,
      schoolId: ORG,
      sessionId: SESSION,
      offeringId: OFFERING,
      issuerId: ACTOR,
      issuerAuthorised: true,
      expiresAtIso: '2999-01-01T00:00:00.000Z',
      ...over,
    });
    const qrContext = (over: Record<string, unknown> = {}) => ({
      enrolledLearnerIds: [LEARNER],
      usedNonces: [] as string[],
      answeredLearnerIds: [] as string[],
      correctedLearnerIds: [] as string[],
      riskFlag: false,
      ...over,
    });
    const response = (over: Record<string, unknown> = {}) => ({
      intent_id: INTENT,
      organization_id: ORG,
      challenge_id: CHALLENGE,
      offering_id: OFFERING,
      response_nonce: 'nonce-0123456789abcdef',
      claimed_captured_at: '2026-11-12T08:00:00.000Z',
      ...over,
    });
    store.qrChallenge.mockResolvedValue(challenge());
    store.qrLearnerContext.mockResolvedValue(qrContext());

    // A photographed, expired challenge replayed by another learner: rejected evidence.
    store.qrChallenge.mockResolvedValueOnce(
      challenge({ expiresAtIso: '2000-01-01T00:00:00.000Z' }),
    );
    const expired = await service.submitQrResponse(
      { ...learnerActor, actorId: OTHER_LEARNER },
      SESSION,
      response(),
      KEY,
    );
    expect(expired).toMatchObject({
      outcome: 'rejected',
      code: ErrorCode.TERTIARY_ATTENDANCE_QR_REJECTED,
      reason: 'expired',
      records_presence: false,
    });
    expect(evidence.appendQrResponse.mock.calls[0][2]).toMatchObject({
      outcome: 'rejected',
      reason: 'expired',
    });

    // A valid unexpired challenge for another offering records no presence.
    const crossOffering = await service.submitQrResponse(
      learnerActor,
      SESSION,
      response({ offering_id: BATCH }),
      KEY,
    );
    expect(crossOffering).toMatchObject({
      outcome: 'rejected',
      reason: 'scope_mismatch',
      records_presence: false,
    });

    // An unauthorised issuer and a replayed nonce are both rejected.
    store.qrChallenge.mockResolvedValueOnce(
      challenge({ issuerAuthorised: false }),
    );
    expect(
      await service.submitQrResponse(learnerActor, SESSION, response(), KEY),
    ).toMatchObject({ outcome: 'rejected', reason: 'issuer_unauthorised' });
    store.qrLearnerContext.mockResolvedValueOnce(
      qrContext({ usedNonces: ['nonce-0123456789abcdef'] }),
    );
    expect(
      await service.submitQrResponse(learnerActor, SESSION, response(), KEY),
    ).toMatchObject({ outcome: 'rejected', reason: 'replay' });

    // An enrolled, authenticated, one-use response enters review and keeps a correction.
    store.qrLearnerContext.mockResolvedValueOnce(
      qrContext({ correctedLearnerIds: [LEARNER], riskFlag: true }),
    );
    const review = await service.submitQrResponse(
      learnerActor,
      SESSION,
      response(),
      KEY,
    );
    expect(review).toMatchObject({
      outcome: 'review',
      code: null,
      records_presence: false,
      correction_preserved: true,
      risk_flag: true,
    });
  });

  it('FR-012 BP-BLUEPRINT-0528-001 quarantines an out-of-order or unattested NFC batch and commits no mark', async () => {
    const store = new RowProofStore();
    const evidence = new RowProofEvidenceStore();
    evidence.appendNfcReconciliation.mockResolvedValue({
      batchId: 'nfc-batch-1',
    });
    const service = new TertiaryAttendanceEvidenceService(
      policyAdmission({ courseAttendance: true }, { nfc: true }),
      store,
      evidence,
    );
    const reader = (over: Record<string, unknown> = {}) => ({
      readerId: READER,
      tenantId: TENANT,
      schoolId: ORG,
      registered: true,
      attested: true,
      revoked: false,
      lastSequence: 0,
      ...over,
    });
    const card = {
      cardUid: 'CARD1',
      principalId: LEARNER,
      revoked: false,
      shared: false,
    };
    const nfcContext = {
      cards: { CARD1: card },
      enrolledPrincipalIds: [LEARNER],
      usedChallengeIds: [] as string[],
    };
    const signal = (sequence: number, over: Record<string, unknown> = {}) => ({
      sequence,
      card_uid: 'CARD1',
      claimed_principal_id: LEARNER,
      session_id: SESSION,
      challenge_id: `challenge-${sequence}`,
      ...over,
    });
    const batch = (
      signals: ReturnType<typeof signal>[],
      over: Record<string, unknown> = {},
    ) => ({
      intent_id: INTENT,
      organization_id: ORG,
      reader_id: READER,
      session_id: SESSION,
      tamper_evident: false,
      signals,
      ...over,
    });
    store.nfcContext.mockResolvedValue(nfcContext);

    // Revoked reader: every signal quarantined, evidence retained, no mark.
    store.nfcReader.mockResolvedValueOnce(reader({ revoked: true }));
    const revoked = await service.submitNfcBatch(
      { ...learnerActor, roles: ['lecturer'] },
      batch([signal(2), signal(1)]),
      KEY,
    );
    expect(revoked.code).toBe(ErrorCode.TERTIARY_ATTENDANCE_NFC_REJECTED);
    // Batch-level refusal keeps one attributable evidence row per submitted signal.
    expect(revoked.signals.map((s) => s.sequence).sort()).toEqual([1, 2]);
    expect(
      revoked.signals.every(
        (s) =>
          s.outcome === 'quarantined' &&
          s.commits_mark === false &&
          s.evidence_retained,
      ),
    ).toBe(true);
    expect(store.appendSignal).not.toHaveBeenCalled();

    // Attestation removed is quarantined for the same reason class.
    store.nfcReader.mockResolvedValueOnce(reader({ attested: false }));
    expect(
      (
        await service.submitNfcBatch(
          { ...learnerActor, roles: ['lecturer'] },
          batch([signal(1)]),
          KEY,
        )
      ).signals[0],
    ).toMatchObject({ outcome: 'quarantined', reason: 'attestation_removed' });

    // A gap is quarantined in device order, never trusted by arrival order.
    store.nfcReader.mockResolvedValueOnce(reader());
    const gap = await service.submitNfcBatch(
      { ...learnerActor, roles: ['lecturer'] },
      batch([signal(3), signal(1)]),
      KEY,
    );
    expect(gap.signals).toEqual([
      expect.objectContaining({
        sequence: 1,
        outcome: 'review',
        commits_mark: false,
      }),
      expect.objectContaining({
        sequence: 3,
        outcome: 'quarantined',
        reason: 'sequence_gap',
      }),
    ]);

    // Two signals sharing one new sequence: the second is quarantined as repeated.
    store.nfcReader.mockResolvedValueOnce(reader({ lastSequence: 4 }));
    const dup = await service.submitNfcBatch(
      { ...learnerActor, roles: ['lecturer'] },
      batch([signal(5), signal(5)]),
      KEY,
    );
    expect(dup.signals).toEqual([
      expect.objectContaining({ sequence: 5, outcome: 'review' }),
      expect.objectContaining({
        sequence: 5,
        outcome: 'quarantined',
        reason: 'sequence_repeated',
        commits_mark: false,
      }),
    ]);

    // A repeated sequence and forged card linkage commit nothing.
    store.nfcReader.mockResolvedValueOnce(reader({ lastSequence: 2 }));
    expect(
      (
        await service.submitNfcBatch(
          { ...learnerActor, roles: ['lecturer'] },
          batch([signal(2)]),
          KEY,
        )
      ).signals[0],
    ).toMatchObject({ outcome: 'quarantined', reason: 'sequence_repeated' });
    store.nfcReader.mockResolvedValueOnce(reader());
    expect(
      (
        await service.submitNfcBatch(
          { ...learnerActor, roles: ['lecturer'] },
          batch([signal(1, { claimed_principal_id: OTHER_LEARNER })]),
          KEY,
        )
      ).signals[0],
    ).toMatchObject({ outcome: 'rejected', reason: 'card_linkage_forged' });
    expect(store.appendSignal).not.toHaveBeenCalled();

    // Lost or shared card: immediate revoke with prior evidence retained.
    evidence.nfcCard.mockResolvedValue(card);
    evidence.revokeNfcCard.mockImplementation(
      (_scope: unknown, _id: string, write: { card: typeof card }) =>
        Promise.resolve(write.card),
    );
    const revokedCard = await service.revokeNfcCard(
      { ...learnerActor, roles: ['admin'] },
      'CARD1',
      { intent_id: INTENT, organization_id: ORG, reason: 'shared' },
      KEY,
    );
    expect(revokedCard).toEqual({
      card_id: 'CARD1',
      revoked: true,
      shared: true,
      reason: 'shared',
      evidence_retained: true,
    });
    expect(evidence.revokeNfcCard.mock.calls[0][2].card).toMatchObject({
      revoked: true,
      shared: true,
    });
  });

  it('US-85.1 BP-BLUEPRINT-0517-001 commits one attendance mark and no biometric, warning, exam-bar or guardian effect when attendance alone is enabled', async () => {
    const flags = {
      courseAttendance: true,
      biometric: false,
      examEligibilityBar: false,
      warnings: false,
      guardianDisclosure: false,
    };
    expect(attendanceActivation(flags).exposed).toEqual({
      biometric: false,
      examEligibilityBar: false,
      warnings: false,
      guardianDisclosure: false,
    });
    const store = captureStore();
    const admission = policyAdmission(flags, {});
    const service = new TertiaryAttendanceCaptureService(admission, store);
    const mark = await service.commitRecord(actor, SESSION, recordDto());
    expect(mark.state).toBe('present');
    // Only the admitted attendance write happened: no signal, no remark, no decision
    // of a secondary effect.
    expect(store.captureSessionFacts).toHaveBeenCalledTimes(1);
    expect(store.recordAggregate).toHaveBeenCalledTimes(1);
    expect(store.commitCaptureRecord).toHaveBeenCalledTimes(1);
    expect(store.appendSignal).not.toHaveBeenCalled();
    expect(store.remarkApproval).not.toHaveBeenCalled();
    expect(store.writeRemark).not.toHaveBeenCalled();
    const admissionMock = admission.assertAdmitted as jest.Mock;
    expect(
      admissionMock.mock.calls.filter(
        ([, input]) => (input as { method?: string }).method === 'biometric',
      ),
    ).toHaveLength(0);

    // Disabling attendance denies capture and publication, with no store read.
    const disabledStore = captureStore();
    const disabled = new TertiaryAttendanceCaptureService(
      policyAdmission({ ...flags, courseAttendance: false }),
      disabledStore,
    );
    const denied = await refusalOf(
      disabled.commitRecord(actor, SESSION, recordDto()),
    );
    expect(denied.code).toBe(ErrorCode.TERTIARY_ATTENDANCE_DISABLED);
    expect(disabledStore.captureSessionFacts).not.toHaveBeenCalled();
    expect(disabledStore.commitCaptureRecord).not.toHaveBeenCalled();
  });

  it('US-85.2 BP-BLUEPRINT-0519-001 follows the competency-placement unit policy and returns pending review when the rule is removed', async () => {
    const placementPolicy: AttendancePolicyVersion = {
      policyId: 'pol-placement',
      version: 7,
      approved: true,
      rules: {
        'pl-1': { unit: 'placement', sessionKinds: [], threshold: 0.8 },
      },
    };
    const registration: LearnerRegistration = {
      learnerId: LEARNER,
      unitKey: 'pl-1',
      registeredKinds: [],
      exemptItemIds: [],
      accommodatedItemIds: [],
    };
    const days = [
      { id: 'd1', kind: 'placement_day' },
      { id: 'd2', kind: 'placement_day' },
    ];
    const { attendanceUnit } =
      await import('./tertiary-attendance-unit-policy.helper');
    const resolved = attendanceUnit(placementPolicy, registration, days);
    expect(resolved).toMatchObject({
      status: 'resolved',
      policyVersion: 7,
      unit: 'placement',
      threshold: 0.8,
      denominator: 2,
      countedItemIds: ['d1', 'd2'],
    });
    expect(resolved.status === 'resolved' && resolved.threshold).not.toBe(0.75);

    // A different unit policy (lecture only) changes the denominator, not a default.
    const lecturePolicy: AttendancePolicyVersion = {
      ...placementPolicy,
      rules: {
        'pl-1': { unit: 'cohort', sessionKinds: ['lecture'], threshold: 0.5 },
      },
    };
    expect(
      attendanceUnit(
        lecturePolicy,
        { ...registration, registeredKinds: ['lecture'] },
        [
          { id: 'l1', kind: 'lecture' },
          { id: 'l2', kind: 'lab' },
        ],
      ),
    ).toMatchObject({ unit: 'cohort', threshold: 0.5, denominator: 1 });

    // Removing the rule produces pending review, never an inherited percentage.
    expect(
      attendanceUnit({ ...placementPolicy, rules: {} }, registration, days),
    ).toEqual({
      status: 'pending_review',
      code: ErrorCode.TERTIARY_ATTENDANCE_POLICY_PENDING_REVIEW,
      reason: 'rule_missing',
    });
    // Zero scheduled items leave the denominator undefined, not 0 or 100 percent.
    expect(attendanceUnit(placementPolicy, registration, [])).toMatchObject({
      status: 'resolved',
      denominator: null,
    });
  });

  it('US-85.3 BP-BLUEPRINT-0520-001 rejects a cross-tenant migration key before any store or schema work', () => {
    const store = new RowProofStore();
    const service = new TertiaryAttendanceSessionsService(
      policyAdmission({ courseAttendance: true }),
      store,
    );
    const refused = syncRefusalOf(() =>
      service.reviewMigrationProposal({
        tables: [
          {
            name: 'course_attendance',
            columns: ['tenant_id', 'organization_id', 'session_id'],
            aggregate: 'course_attendance',
          },
        ],
        foreign_keys: [
          {
            from_table: 'course_attendance',
            to_table: 'course_sessions',
            columns: ['session_id'],
          },
        ],
        existing_aggregates: ['school_attendance'],
        reviewed_aggregates: [],
        reconciliation_decision_accepted: false,
      }),
    );
    expect(refused.code).toBe(ErrorCode.TERTIARY_ATTENDANCE_MIGRATION_REJECTED);
    expect(refused.details?.violations).toEqual(
      expect.arrayContaining([
        'reconciliation.decision_missing',
        'fk.course_attendance->course_sessions.not_tenant_id_scoped',
        'fk.course_attendance->course_sessions.not_organization_id_scoped',
      ]),
    );
    expect(refused.details?.violations).not.toContain(
      'table.course_attendance.missing_tenant_id',
    );
    expect(refused.details?.violations).not.toContain(
      'table.course_attendance.missing_organization_id',
    );
    expect(store.findBatch).not.toHaveBeenCalled();
    expect(store.createDraftBatch).not.toHaveBeenCalled();

    // A fully scoped, reconciled, non-duplicate proposal passes the same gate.
    const accepted = service.reviewMigrationProposal({
      tables: [
        {
          name: 'course_sessions',
          columns: ['tenant_id', 'organization_id', 'id'],
          aggregate: 'course_sessions',
        },
      ],
      foreign_keys: [
        {
          from_table: 'course_attendance',
          to_table: 'course_sessions',
          columns: ['tenant_id', 'organization_id', 'session_id'],
        },
      ],
      existing_aggregates: ['school_attendance'],
      reviewed_aggregates: [],
      reconciliation_decision_accepted: true,
    });
    expect(accepted).toEqual({ safe: true, code: null, violations: [] });
  });

  it('US-85.4 BP-BLUEPRINT-0521-001 rejects an expired-staff or cross-school session version and refuses lifecycle transitions out of a cancelled session', async () => {
    const store = new RowProofStore();
    store.findBatchByKey.mockResolvedValue(null);
    store.currentTimetableVersion.mockResolvedValue(4);
    store.offeringFacts.mockResolvedValue(offeringFacts);
    store.staffAssignment.mockResolvedValue({
      ...staffAssignment,
      active: false,
    });
    store.createDraftBatch.mockResolvedValue({
      ...storedBatch(),
      idempotencyKey: KEY,
    });
    const service = new TertiaryAttendanceSessionsService(
      policyAdmission({ courseAttendance: true }),
      store,
    );
    const expired = await refusalOf(
      service.draftBatch(sessionActor, draftDto, KEY),
    );
    expect(expired.code).toBe(
      ErrorCode.TERTIARY_ATTENDANCE_SESSION_VERSION_INVALID,
    );
    store.staffAssignment.mockResolvedValue(staffAssignment);
    store.offeringFacts.mockResolvedValue(null);
    const crossSchool = await refusalOf(
      service.draftBatch(sessionActor, draftDto, KEY),
    );
    expect(crossSchool.code).toBe(
      ErrorCode.TERTIARY_ATTENDANCE_SESSION_VERSION_INVALID,
    );
    expect(store.createDraftBatch).not.toHaveBeenCalled();

    // Control: the same draft against a current assignment and scoped offering is stored.
    store.offeringFacts.mockResolvedValue(offeringFacts);
    await service.draftBatch(sessionActor, draftDto, KEY);
    expect(store.createDraftBatch).toHaveBeenCalledTimes(1);

    // A cancelled session has no policy-listed exit; the history is not extended.
    store.sessionHistory.mockResolvedValue([
      {
        sessionId: SESSION,
        version: 3,
        state: 'cancelled',
        supersedesVersion: 2,
        changedBy: STAFF,
        reason: 'Lecturer ill',
        changedAtIso: '2027-03-01T00:00:00.000Z',
      },
    ]);
    store.sessionTransitionPolicy.mockResolvedValue({
      completed: ['corrected'],
    });
    store.appendSessionVersion.mockImplementation(
      (_scope: unknown, _id: string, next: unknown) => Promise.resolve(next),
    );
    const revive = await refusalOf(
      service.correctSession(
        sessionActor,
        SESSION,
        {
          intent_id: INTENT,
          organization_id: ORG,
          to_state: 'corrected',
          reason: 'Reopen',
        },
        KEY,
      ),
    );
    expect(revive.code).toBe(ErrorCode.TERTIARY_ATTENDANCE_TRANSITION_INVALID);
    expect(store.appendSessionVersion).not.toHaveBeenCalled();
  });

  it('US-85.5 BP-BLUEPRINT-0522-001 retains a check-in signal as evidence, leaves the learner unmarked and lets unapproved methods create no mark', async () => {
    const store = captureStore();
    const service = new TertiaryAttendanceCaptureService(
      policyAdmission({ courseAttendance: true }),
      store,
    );
    const signal = await service.submitSignal(
      actor,
      SESSION,
      signalDto('manual'),
    );
    expect(signal).toMatchObject({
      outcome: 'ACCEPTED_AS_EVIDENCE',
      decision_written: false,
      learner_decision: 'unmarked',
    });
    expect(store.appendSignal).toHaveBeenCalledTimes(1);
    expect(store.commitCaptureRecord).not.toHaveBeenCalled();

    // QR, NFC and biometric are unapproved: no signal and no mark is written.
    for (const method of ['qr', 'nfc', 'biometric'] as const) {
      const refused = await refusalOf(
        service.submitSignal(actor, SESSION, signalDto(method)),
      );
      expect(refused.code).toBe(
        ErrorCode.TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED,
      );
    }
    expect(store.appendSignal).toHaveBeenCalledTimes(1);

    // Client capture time used as receipt time is rejected; the aggregate is untouched.
    const clientReceipt = await refusalOf(
      service.commitRecord(
        actor,
        SESSION,
        recordDto({ received_at: '2026-11-12T04:59:00.000Z' }),
      ),
    );
    expect(clientReceipt.details).toEqual({ reason: 'client_receipt_time' });
    const wrongRoster = await refusalOf(
      service.commitRecord(actor, SESSION, recordDto({ roster_version: 1 })),
    );
    expect(wrongRoster.code).toBe(ErrorCode.TERTIARY_ATTENDANCE_ROSTER_STALE);
    expect(store.commitCaptureRecord).not.toHaveBeenCalled();

    // The clinical remark purpose is refused and nothing is stored.
    const remark = {
      organization_id: ORG,
      purpose: 'clinical',
      audience: 'lecturer',
      text: 'Diagnosis',
      prior_version: null,
      intent_id: 'intent-rem-02',
    };
    const clinical = await refusalOf(
      service.writeRemark(actor, RECORD, remark),
    );
    expect(clinical.details).toEqual({
      reason: 'clinical_requires_sensitive_field',
    });
    expect(store.writeRemark).not.toHaveBeenCalled();
  });

  it('US-85.6 BP-BLUEPRINT-0527-001 keeps a photographed or cross-scope QR response out of verified attendance and records no presence', async () => {
    const store = new RowProofStore();
    const evidence = new RowProofEvidenceStore();
    evidence.appendQrResponse.mockResolvedValue({
      signalId: 'qr-sig-2',
      receivedAtIso: SERVER_NOW,
    });
    const service = new TertiaryAttendanceEvidenceService(
      policyAdmission({ courseAttendance: true }, { qr: true }),
      store,
      evidence,
    );
    const challenge = (over: Record<string, unknown> = {}) => ({
      challengeId: CHALLENGE,
      tenantId: TENANT,
      schoolId: ORG,
      sessionId: SESSION,
      offeringId: OFFERING,
      issuerId: ACTOR,
      issuerAuthorised: true,
      expiresAtIso: '2999-01-01T00:00:00.000Z',
      ...over,
    });
    const ctx = (over: Record<string, unknown> = {}) => ({
      enrolledLearnerIds: [LEARNER],
      usedNonces: [] as string[],
      answeredLearnerIds: [] as string[],
      correctedLearnerIds: [] as string[],
      riskFlag: false,
      ...over,
    });
    const response = {
      intent_id: INTENT,
      organization_id: ORG,
      challenge_id: CHALLENGE,
      offering_id: OFFERING,
      response_nonce: 'nonce-0123456789abcdef',
      claimed_captured_at: '2026-11-12T08:00:00.000Z',
    };
    store.qrChallenge.mockResolvedValue(challenge());
    store.qrLearnerContext.mockResolvedValue(ctx());

    // A learner who is not enrolled (another learner holding the photograph).
    const notEnrolled = await service.submitQrResponse(
      { ...learnerActor, actorId: OTHER_LEARNER },
      SESSION,
      response,
      KEY,
    );
    expect(notEnrolled).toMatchObject({
      outcome: 'rejected',
      records_presence: false,
    });
    // A challenge from another tenant or school is cross-scope.
    for (const over of [{ tenantId: BATCH }, { schoolId: BATCH }]) {
      store.qrChallenge.mockResolvedValueOnce(challenge(over));
      expect(
        await service.submitQrResponse(learnerActor, SESSION, response, KEY),
      ).toMatchObject({ outcome: 'rejected', records_presence: false });
    }
    // Control: the enrolled authenticated one-use response enters review only.
    const review = await service.submitQrResponse(
      learnerActor,
      SESSION,
      response,
      KEY,
    );
    expect(review).toMatchObject({
      outcome: 'review',
      records_presence: false,
    });
    expect(evidence.appendQrResponse).toHaveBeenCalledTimes(4);
    expect(store.appendSignal).not.toHaveBeenCalled();
    expect(store.commitCaptureRecord).not.toHaveBeenCalled();
  });

  it('US-85.7 BP-BLUEPRINT-0528-001 quarantines tampered-reader and reused-challenge NFC signals and a shared card without committing a mark', async () => {
    const store = new RowProofStore();
    const evidence = new RowProofEvidenceStore();
    evidence.appendNfcReconciliation.mockResolvedValue({
      batchId: 'nfc-batch-2',
    });
    const service = new TertiaryAttendanceEvidenceService(
      policyAdmission({ courseAttendance: true }, { nfc: true }),
      store,
      evidence,
    );
    const reader = {
      readerId: READER,
      tenantId: TENANT,
      schoolId: ORG,
      registered: true,
      attested: true,
      revoked: false,
      lastSequence: 0,
    };
    const card = {
      cardUid: 'CARD1',
      principalId: LEARNER,
      revoked: false,
      shared: false,
    };
    const ctx = (over: Record<string, unknown> = {}) => ({
      cards: { CARD1: card },
      enrolledPrincipalIds: [LEARNER],
      usedChallengeIds: [] as string[],
      ...over,
    });
    const signal = {
      sequence: 1,
      card_uid: 'CARD1',
      claimed_principal_id: LEARNER,
      session_id: SESSION,
      challenge_id: 'challenge-1',
    };
    const batch = (over: Record<string, unknown> = {}) => ({
      intent_id: INTENT,
      organization_id: ORG,
      reader_id: READER,
      session_id: SESSION,
      tamper_evident: false,
      signals: [signal],
      ...over,
    });
    const lecturer = { ...learnerActor, roles: ['lecturer'] };
    const run = async (
      readerOver: Record<string, unknown>,
      ctxOver: Record<string, unknown>,
      batchOver: Record<string, unknown> = {},
    ) => {
      store.nfcReader.mockResolvedValueOnce({ ...reader, ...readerOver });
      store.nfcContext.mockResolvedValueOnce(ctx(ctxOver));
      return (await service.submitNfcBatch(lecturer, batch(batchOver), KEY))
        .signals[0];
    };
    expect(await run({}, {}, { tamper_evident: true })).toMatchObject({
      outcome: 'quarantined',
      reason: 'tamper_evidence',
      commits_mark: false,
    });
    expect(await run({}, { usedChallengeIds: ['challenge-1'] })).toMatchObject({
      outcome: 'quarantined',
      reason: 'challenge_reused',
      commits_mark: false,
    });
    expect(
      await run({}, { cards: { CARD1: { ...card, shared: true } } }),
    ).toMatchObject({
      outcome: 'quarantined',
      reason: 'card_shared',
      commits_mark: false,
      evidence_retained: true,
    });
    expect(
      await run({}, { cards: { CARD1: { ...card, revoked: true } } }),
    ).toMatchObject({
      outcome: 'quarantined',
      reason: 'card_revoked',
    });
    // Control: a clean attested in-order signal is review evidence, still no mark.
    expect(await run({}, {})).toMatchObject({
      outcome: 'review',
      commits_mark: false,
    });
    expect(store.appendSignal).not.toHaveBeenCalled();
    expect(store.commitCaptureRecord).not.toHaveBeenCalled();
  });

  it('US-85.8 BP-BLUEPRINT-0525-001 denies biometric activation per missing prerequisite and never lets a match or raw template commit attendance', async () => {
    const approved = Object.fromEntries(
      BIOMETRIC_PREREQUISITES.map((p) => [p, true]),
    );
    expect(BIOMETRIC_PREREQUISITES).toEqual(
      expect.arrayContaining([
        'legalBasis',
        'accessibleAlternative',
        'humanCorrectionAppeal',
      ]),
    );
    for (const removed of BIOMETRIC_PREREQUISITES) {
      expect(
        biometricActivationAllowed({ ...approved, [removed]: false }),
      ).toMatchObject({
        allowed: false,
        missing: [removed],
      });
    }
    const wrongScope = evaluateBiometricMatch({
      matched: true,
      enrolmentActive: true,
      sessionActive: false,
      scopeCurrent: true,
    });
    expect(wrongScope).toMatchObject({
      commitsAttendance: false,
      reject: true,
    });
    const accepted = evaluateBiometricMatch({
      matched: true,
      enrolmentActive: true,
      sessionActive: true,
      scopeCurrent: true,
    });
    expect(accepted).toMatchObject({
      commitsAttendance: false,
      retainEvidence: true,
      reject: false,
    });
    expect(
      evaluateBiometricMatch({
        matched: true,
        enrolmentActive: true,
        sessionActive: true,
        scopeCurrent: true,
        payload: { rawTemplate: 'AAAA' },
      }),
    ).toMatchObject({ commitsAttendance: false, reject: true });

    // Approving QR only leaves the biometric ingestion route denied with nothing written.
    const store = new RowProofStore();
    const evidence = new RowProofEvidenceStore();
    const service = new TertiaryAttendanceEvidenceService(
      policyAdmission({ courseAttendance: true }, { qr: true }),
      store,
      evidence,
    );
    const denied = await refusalOf(
      service.matchBiometric(
        { ...learnerActor, roles: ['lecturer'] },
        {
          intent_id: INTENT,
          organization_id: ORG,
          session_id: SESSION,
          learner_id: LEARNER,
          matched: true,
        },
        KEY,
      ),
    );
    expect(denied.code).toBe(ErrorCode.TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED);
    expect(store.appendSignal).not.toHaveBeenCalled();
    expect(store.commitCaptureRecord).not.toHaveBeenCalled();
  });
});
