// Row BP-ATTENDANCE-COMMIT-001 (FR-011, FR-012; PR #550 finding 2).
// A committed mark must carry a status the session's published policy enables. A
// policy that enables only PRESENT and ABSENT refuses an EXCUSED mark before any
// write, with the coded ATTENDANCE_STATUS_NOT_ENABLED conflict.
import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { AttendanceConfiguredCommitService } from './attendance-configured-commit.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { CommitConfiguredSessionDto } from './dto/attendance-configured-commit.dto';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';

jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const COHORT = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const POLICY = '55555555-5555-4555-8555-555555555555';
const INTENT = '66666666-6666-4666-8666-666666666666';
const SESSION = '77777777-7777-4777-8777-777777777777';
const COMMIT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const EFFECT = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const LEARNER_A = '88888888-8888-4888-8888-888888888888';
const LEARNER_B = '99999999-9999-4999-8999-999999999999';

const sessionRow = () => ({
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
});

const dtoWith = (statusOfB: string) =>
  plainToInstance(CommitConfiguredSessionDto, {
    intent_id: INTENT,
    base_roster_version: 3,
    policy_version_id: POLICY,
    marks: [
      { learner_id: LEARNER_A, status: 'PRESENT' },
      { learner_id: LEARNER_B, status: statusOfB },
    ],
  });

describe('BP-ATTENDANCE-COMMIT-001 enabled statuses on commit', () => {
  let service: AttendanceConfiguredCommitService;
  const prisma = {
    attendance_sessions: { findFirst: jest.fn() },
    attendance_policy_versions: { findFirst: jest.fn() },
    attendance_session_marks: { findMany: jest.fn() },
    attendance_commits: { findFirst: jest.fn() },
    attendance_commit_marks: { findMany: jest.fn() },
    $transaction: jest.fn(),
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
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(
      async (fn: (client: typeof tx) => unknown) => fn(tx),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceConfiguredCommitService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AttendanceConfiguredCommitService);
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
    prisma.attendance_sessions.findFirst.mockResolvedValue(sessionRow());
    prisma.attendance_commits.findFirst.mockResolvedValue(null);
    // The published policy this session was opened against enables two statuses only.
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
    tx.student_enrollments.findMany.mockResolvedValue([
      { student_id: LEARNER_A },
      { student_id: LEARNER_B },
    ]);
    tx.attendance_commits.create.mockResolvedValue({
      id: COMMIT,
      organization_id: ORG,
      session_id: SESSION,
      intent_id: INTENT,
      effect_id: EFFECT,
      base_roster_version: 3,
      policy_version_id: POLICY,
      entry_count: 2,
      committed_at: new Date('2026-11-10T09:00:00Z'),
    });
  });

  it('refuses an EXCUSED mark the published policy does not enable, before any write', async () => {
    const error = await service
      .commit(ACTOR, TENANT, [], SESSION, dtoWith('EXCUSED'))
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).getStatus()).toBe(409);
    expect((error as DomainException).code).toBe(
      ErrorCode.ATTENDANCE_STATUS_NOT_ENABLED,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.attendance_commits.create).not.toHaveBeenCalled();
    expect(tx.attendance_commit_marks.createMany).not.toHaveBeenCalled();
  });

  it('commits when every submitted status is enabled by the published policy', async () => {
    await service.commit(ACTOR, TENANT, [], SESSION, dtoWith('ABSENT'));

    expect(tx.attendance_commits.create).toHaveBeenCalledTimes(1);
  });
});
