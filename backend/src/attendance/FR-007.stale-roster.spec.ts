// Row FR-007 (BP-ATTENDANCE-COMMIT-001, BP-BLUEPRINT-0316-R03-AC-001,
// BP-BLUEPRINT-0366-R03-AC-001; Blueprint Reconciliation C11).
// A stale roster submission arriving after another teacher's commit cannot
// overwrite it: the committed aggregate stays as it was and the refused
// submission gets a typed conflict naming both versions, so the client keeps its
// own intent. Default learners stay UNMARKED. Bulk present does not exist in
// FIRST_SCHOOL_PORTAL_V1: POST /attendance/records/bulk is refused with
// ATTENDANCE_BULK_MARKING_NOT_APPROVED before any read or write. Selecting
// absent in a configured commit creates no guardian message.
import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { AttendanceConfiguredCommitService } from './attendance-configured-commit.service';
import { AttendanceMarkService } from './attendance-mark.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import * as absenceAlert from './attendance-absence-alert.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { createAttendanceMarkAuthorization } from './attendance-mark-authorization.helper';
import { isAttendanceBulkMarkingApproved } from './attendance-bulk-policy.helper';
import { CommitConfiguredSessionDto } from './dto/attendance-configured-commit.dto';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';

jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const COHORT = '33333333-3333-4333-8333-333333333333';
const TEACHER_A = '44444444-4444-4444-8444-444444444444';
const TEACHER_B = '44444444-4444-4444-8444-000000000002';
const POLICY = '55555555-5555-4555-8555-555555555555';
const INTENT_A = '66666666-6666-4666-8666-666666666666';
const INTENT_B = '66666666-6666-4666-8666-000000000002';
const SESSION = '77777777-7777-4777-8777-777777777777';
const COMMIT_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const EFFECT_A = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const LEARNER_A = '88888888-8888-4888-8888-888888888888';
const LEARNER_B = '99999999-9999-4999-8999-999999999999';

const MARKS_A = [
  { learner_id: LEARNER_A, status: 'PRESENT' },
  { learner_id: LEARNER_B, status: 'ABSENT' },
];
const MARKS_B = [
  { learner_id: LEARNER_A, status: 'ABSENT' },
  { learner_id: LEARNER_B, status: 'PRESENT' },
];

const sessionRow = (overrides: Record<string, unknown> = {}) => ({
  id: SESSION,
  organization_id: ORG,
  cohort_id: COHORT,
  session_date: new Date('2026-11-10T00:00:00Z'),
  configured_session_id: 'morning',
  policy_version_id: POLICY,
  roster_version: 3,
  status: 'open',
  opened_at: new Date('2026-11-10T06:00:00Z'),
  open_intent_id: null,
  ...overrides,
});

const commitA = () => ({
  id: COMMIT_A,
  organization_id: ORG,
  session_id: SESSION,
  intent_id: INTENT_A,
  effect_id: EFFECT_A,
  base_roster_version: 3,
  policy_version_id: POLICY,
  entry_count: 2,
  committed_at: new Date('2026-11-10T09:00:00Z'),
});

const dtoFor = (intent: string, marks: typeof MARKS_A, roster = 3) =>
  plainToInstance(CommitConfiguredSessionDto, {
    intent_id: intent,
    base_roster_version: roster,
    policy_version_id: POLICY,
    marks,
  });

describe('FR-007 stale roster submissions never overwrite a commit', () => {
  // Any guardian-facing write would land on one of these; none may be touched.
  const guardianSinks = {
    notifications: { create: jest.fn(), createMany: jest.fn() },
    messages: { create: jest.fn(), createMany: jest.fn() },
  };
  const prisma = {
    attendance_sessions: { findFirst: jest.fn() },
    attendance_policy_versions: { findFirst: jest.fn() },
    attendance_session_marks: { findMany: jest.fn() },
    attendance_commits: { findFirst: jest.fn() },
    attendance_commit_marks: { findMany: jest.fn() },
    $transaction: jest.fn(),
    ...guardianSinks,
  };
  const tx = {
    schools: { findFirst: jest.fn().mockResolvedValue({ id: 'school-1' }) },
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    ...auditFactsFake(),
    attendance_session_marks: { updateMany: jest.fn() },
    attendance_commits: { create: jest.fn() },
    attendance_commit_marks: { createMany: jest.fn() },
    // G5.4 roster drift: the commit unit re-reads the cohort's current enrolment.
    student_enrollments: { findMany: jest.fn() },
    ...guardianSinks,
  };
  let service: AttendanceConfiguredCommitService;

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(
      async (fn: (client: typeof tx) => unknown) => fn(tx),
    );
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
    prisma.attendance_sessions.findFirst.mockResolvedValue(sessionRow());
    prisma.attendance_commits.findFirst.mockResolvedValue(null);
    prisma.attendance_policy_versions.findFirst.mockResolvedValue({
      id: POLICY,
      configuration: {
        sessions: [{ id: 'morning' }],
        statuses: ['PRESENT', 'ABSENT'],
      },
    });
    prisma.attendance_session_marks.findMany.mockResolvedValue([
      { learner_id: LEARNER_A },
      { learner_id: LEARNER_B },
    ]);
    prisma.attendance_commit_marks.findMany.mockResolvedValue(MARKS_A);
    tx.student_enrollments.findMany.mockResolvedValue([
      { student_id: LEARNER_A },
      { student_id: LEARNER_B },
    ]);
    tx.attendance_commits.create.mockResolvedValue(commitA());
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceConfiguredCommitService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AttendanceConfiguredCommitService);
  });

  it("refuses teacher B's submission after teacher A committed, leaving A's commit untouched", async () => {
    await service.commit(
      TEACHER_A,
      TENANT,
      [],
      SESSION,
      dtoFor(INTENT_A, MARKS_A),
    );
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(
      async (fn: (client: typeof tx) => unknown) => fn(tx),
    );
    prisma.attendance_sessions.findFirst.mockResolvedValue(
      sessionRow({ status: 'committed' }),
    );
    prisma.attendance_commits.findFirst.mockResolvedValue(null);

    await expect(
      service.commit(TEACHER_B, TENANT, [], SESSION, dtoFor(INTENT_B, MARKS_B)),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_SESSION_COMMITTED,
      details: { session_id: SESSION },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.attendance_session_marks.updateMany).not.toHaveBeenCalled();
    expect(tx.attendance_commits.create).not.toHaveBeenCalled();
  });

  it('returns a roster conflict naming both versions when the roster moved, so both stay recoverable', async () => {
    prisma.attendance_sessions.findFirst.mockResolvedValue(
      sessionRow({ roster_version: 5 }),
    );

    const refusal = await service
      .commit(TEACHER_B, TENANT, [], SESSION, dtoFor(INTENT_B, MARKS_B, 3))
      .catch((e: unknown) => e);

    expect(refusal).toMatchObject({
      code: ErrorCode.ATTENDANCE_ROSTER_CONFLICT,
      details: { base_roster_version: 3, current_roster_version: 5 },
    });
    // The server-side aggregate is not written; the submitter keeps its intent.
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("does not let teacher B reuse teacher A's intent with different marks", async () => {
    prisma.attendance_commits.findFirst.mockResolvedValue(commitA());

    await expect(
      service.commit(TEACHER_B, TENANT, [], SESSION, dtoFor(INTENT_A, MARKS_B)),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_INTENT_CONFLICT });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('commits ABSENT marks without creating any guardian message', async () => {
    await service.commit(
      TEACHER_A,
      TENANT,
      [],
      SESSION,
      dtoFor(INTENT_A, MARKS_A),
    );

    for (const sink of Object.values(guardianSinks)) {
      expect(sink.create).not.toHaveBeenCalled();
      expect(sink.createMany).not.toHaveBeenCalled();
    }
  });
});

describe('FR-007 bulk present is absent in FIRST_SCHOOL_PORTAL_V1 (C11)', () => {
  const prisma = {
    tenants: { findUnique: jest.fn() },
    classes: { findFirst: jest.fn() },
    attendance_records: { upsert: jest.fn(), create: jest.fn() },
    attendance_entries: { upsert: jest.fn() },
    $transaction: jest.fn(),
  };
  const audit = { log: jest.fn() };
  let service: AttendanceMarkService;
  let alerts: jest.SpyInstance;

  beforeEach(async () => {
    jest.clearAllMocks();
    alerts = jest.spyOn(absenceAlert, 'enqueueAbsenceAlerts');
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceMarkService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();
    service = module.get(AttendanceMarkService);
  });

  it('no school is approved for bulk marking by default', () => {
    expect(isAttendanceBulkMarkingApproved()).toBe(false);
  });

  it('refuses POST records/bulk with ATTENDANCE_BULK_MARKING_NOT_APPROVED before any read, write or absence alert', async () => {
    const authorization = createAttendanceMarkAuthorization({
      userId: TEACHER_A,
      tenantId: TENANT,
      authorizedRoleRows: [{ role: 'teacher', organization_id: ORG }],
      organizationScope: { tenantWide: false, organizationIds: [ORG] },
    });

    await expect(
      service.markBulkAttendance(
        authorization,
        COHORT,
        new Date('2026-11-10T00:00:00Z'),
        [LEARNER_A, LEARNER_B],
        'present',
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: ErrorCode.ATTENDANCE_BULK_MARKING_NOT_APPROVED,
      }),
    });
    expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
    expect(prisma.classes.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(alerts).not.toHaveBeenCalled();
    expect(audit.log).not.toHaveBeenCalled();
  });
});
