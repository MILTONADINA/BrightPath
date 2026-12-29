import { ErrorCode } from '../common/errors/error-codes';
import type { TertiaryAttendanceAdmissionService } from './tertiary-attendance-admission.service';
import { TertiaryAttendanceEvidenceService } from './tertiary-attendance-evidence.service';
import type { TertiaryAttendanceEvidenceStore } from './tertiary-attendance-evidence-flow.helper';
import { holdsStaffAssignments } from './tertiary-attendance-prisma-access.helper';
import type { TertiaryAttendanceActor } from './tertiary-attendance-sessions-flow.helper';
import { TertiaryAttendanceSessionsService } from './tertiary-attendance-sessions.service';
import type { TertiaryAttendanceStore } from './tertiary-attendance-store.port';

jest.mock('./tertiary-attendance-evidence-flow.helper', () => ({
  ...jest.requireActual('./tertiary-attendance-evidence-flow.helper'),
  // Simulates every biometric prerequisite approved, to reach the lecturer rule.
  assertBiometricActivation: jest.fn(),
}));

/**
 * features/feature-85, "Assigned-lecturer binding". The admission double stands in
 * for the capability (nobody holds it yet), so each refusal below is the
 * assignment rule alone: the caller is admitted and is not the lecturer.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const CALLER = '44444444-4444-4444-8444-444444444444';
const OFFERING = '55555555-5555-4555-8555-555555555555';
const ASSIGNMENT = '77777777-7777-4777-8777-777777777777';
const SECOND = '7a7a7a7a-7777-4777-8777-777777777777';
const BATCH = '88888888-8888-4888-8888-888888888888';
const SESSION = '99999999-9999-4999-8999-999999999999';
const KEY = 'binding-key-0001';
const SCOPE = { tenantId: TENANT, organizationId: ORG };
const REFUSED = { code: ErrorCode.TERTIARY_ATTENDANCE_CAPABILITY_REQUIRED };

const admitted = {
  assertAdmitted: jest.fn(),
} as unknown as TertiaryAttendanceAdmissionService;

const actor: TertiaryAttendanceActor = {
  scope: SCOPE,
  actorId: CALLER,
  roles: ['lecturer'],
};
const evidenceActor = {
  actorId: CALLER,
  tenantId: TENANT,
  roles: ['lecturer'],
  roleScope: { tenantWide: false, organizationIds: [ORG] },
};

const draft = {
  intent_id: 'intent-1',
  organization_id: ORG,
  offering_id: OFFERING,
  period_id: 'period-1',
  timetable_version: 1,
  sessions: [ASSIGNMENT, SECOND].map((staff_assignment_id) => ({
    session_kind: 'lecture',
    starts_at: '2027-02-01T08:00:00.000Z',
    ends_at: '2027-02-01T10:00:00.000Z',
    timezone: 'Africa/Nairobi',
    calendar_version: 'cal-1',
    staff_assignment_id,
    staff_id: CALLER,
  })),
};
const storedBatch = {
  batchId: BATCH,
  offeringId: OFFERING,
  periodId: 'period-1',
  timetableVersion: 1,
  sessions: [{ staffAssignmentId: ASSIGNMENT }],
};

/** A store whose caller holds no assignment; every other method is a spy. */
function stores(assigned = false) {
  const store = {
    isAssignedLecturer: jest.fn().mockResolvedValue(assigned),
    holdsStaffAssignments: jest.fn().mockResolvedValue(assigned),
    findBatchByKey: jest.fn(),
    findBatch: jest.fn().mockResolvedValue(storedBatch),
    findPublicationByKey: jest.fn(),
    currentTimetableVersion: jest.fn(),
    createDraftBatch: jest.fn(),
    commitPublication: jest.fn(),
    sessionHistory: jest.fn().mockResolvedValue([]),
    appendSessionVersion: jest.fn(),
    nfcContext: jest.fn().mockResolvedValue(null),
    nfcReader: jest.fn(),
  };
  const evidence = { appendNfcReconciliation: jest.fn() };
  return { store, evidence };
}

const sessions = (s: ReturnType<typeof stores>) =>
  new TertiaryAttendanceSessionsService(
    admitted,
    s.store as unknown as TertiaryAttendanceStore,
  );
const evidenceService = (s: ReturnType<typeof stores>) =>
  new TertiaryAttendanceEvidenceService(
    admitted,
    s.store as unknown as TertiaryAttendanceStore,
    s.evidence as unknown as TertiaryAttendanceEvidenceStore,
  );

const nfc = {
  intent_id: 'intent-1',
  organization_id: ORG,
  reader_id: 'reader-1',
  session_id: SESSION,
  tamper_evident: true,
  signals: [],
};
const match = {
  intent_id: 'intent-1',
  organization_id: ORG,
  session_id: SESSION,
  learner_id: 'learner-1',
  matched: true,
};

describe('assigned-lecturer binding', () => {
  it('draft: a caller who is not the lecturer of every named assignment is refused', async () => {
    const s = stores();
    await expect(
      sessions(s).draftBatch(actor, draft as never, KEY),
    ).rejects.toMatchObject(REFUSED);
    expect(s.store.holdsStaffAssignments).toHaveBeenCalledWith(
      SCOPE,
      OFFERING,
      [ASSIGNMENT, SECOND],
      CALLER,
    );
    expect(s.store.findBatchByKey).not.toHaveBeenCalled();
    expect(s.store.createDraftBatch).not.toHaveBeenCalled();
  });

  it('publish: a caller who is not the lecturer of the stored batch is refused, replay included', async () => {
    const s = stores();
    await expect(
      sessions(s).publishBatch(
        actor,
        BATCH,
        { intent_id: 'i', organization_id: ORG, timetable_version: 1 } as never,
        KEY,
      ),
    ).rejects.toMatchObject(REFUSED);
    expect(s.store.holdsStaffAssignments).toHaveBeenCalledWith(
      SCOPE,
      OFFERING,
      [ASSIGNMENT],
      CALLER,
    );
    expect(s.store.findPublicationByKey).not.toHaveBeenCalled();
    expect(s.store.commitPublication).not.toHaveBeenCalled();
  });

  it('correct: a caller who is not the lecturer of the session is refused before its history is read', async () => {
    const s = stores();
    await expect(
      sessions(s).correctSession(
        actor,
        SESSION,
        { reason: 'moved', to_state: 'corrected' } as never,
        KEY,
      ),
    ).rejects.toMatchObject(REFUSED);
    expect(s.store.isAssignedLecturer).toHaveBeenCalledWith(
      SCOPE,
      SESSION,
      CALLER,
    );
    expect(s.store.sessionHistory).not.toHaveBeenCalled();
    expect(s.store.appendSessionVersion).not.toHaveBeenCalled();
  });

  it('NFC batch: a caller who is not the lecturer of the session is refused before any read of it', async () => {
    const s = stores();
    await expect(
      evidenceService(s).submitNfcBatch(evidenceActor, nfc as never, KEY),
    ).rejects.toMatchObject(REFUSED);
    expect(s.store.isAssignedLecturer).toHaveBeenCalledWith(
      SCOPE,
      SESSION,
      CALLER,
    );
    expect(s.store.nfcContext).not.toHaveBeenCalled();
    expect(s.evidence.appendNfcReconciliation).not.toHaveBeenCalled();
  });

  it('biometric match: a caller who is not the lecturer of the session is refused', async () => {
    const s = stores();
    await expect(
      evidenceService(s).matchBiometric(evidenceActor, match, KEY),
    ).rejects.toMatchObject(REFUSED);
    expect(s.store.isAssignedLecturer).toHaveBeenCalledWith(
      SCOPE,
      SESSION,
      CALLER,
    );
  });

  it('biometric match: the assigned lecturer passes the rule', async () => {
    await expect(
      evidenceService(stores(true)).matchBiometric(evidenceActor, match, KEY),
    ).resolves.toMatchObject({ commits_attendance: false });
  });

  it('publish: a batch that does not exist in the school answers 404', async () => {
    const s = stores(true);
    s.store.findBatch.mockResolvedValue(null);
    await expect(
      sessions(s).publishBatch(
        actor,
        BATCH,
        { intent_id: 'i', organization_id: ORG, timetable_version: 1 } as never,
        KEY,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
  });

  it('biometric enrolment names no session, so every caller is refused', async () => {
    await expect(
      evidenceService(stores(true)).enrolBiometric(
        evidenceActor,
        { intent_id: 'i', organization_id: ORG, learner_id: 'learner-1' },
        KEY,
      ),
    ).rejects.toMatchObject(REFUSED);
  });

  it('the assignment read carries tenant, school, offering, caller and requires every named assignment', async () => {
    const run = async (rows: number, ids: string[]) => {
      const db = {
        $queryRaw: jest
          .fn()
          .mockResolvedValue(Array.from({ length: rows }, () => ({ id: 'x' }))),
      };
      const held = await holdsStaffAssignments(
        db,
        SCOPE,
        OFFERING,
        ids,
        CALLER,
      );
      return { held, db };
    };
    const all = await run(2, [ASSIGNMENT, SECOND, ASSIGNMENT]);
    expect(all.held).toBe(true);
    const sql = all.db.$queryRaw.mock.calls[0][0];
    expect(sql.values).toEqual(
      expect.arrayContaining([TENANT, ORG, OFFERING, CALLER, ASSIGNMENT]),
    );
    expect(sql.sql).toContain('a.ended_at IS NULL');
    expect(sql.sql).toContain('st.deleted_at IS NULL');
    expect((await run(1, [ASSIGNMENT, SECOND])).held).toBe(false);
    const none = await run(0, []);
    expect(none.held).toBe(false);
    expect(none.db.$queryRaw).not.toHaveBeenCalled();
  });
});
