// Row BP-ATTENDANCE-CORRECT-001 (FR-010, FR-011; PR #550 finding 2).
// A correction records a status the commit's bound policy enables. A status the policy
// does not enable is refused before any append, with ATTENDANCE_STATUS_NOT_ENABLED.
import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { AttendanceCorrectionService } from './attendance-correction.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { CorrectAttendanceMarkDto } from './dto/attendance-correction.dto';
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
const LEARNER = '88888888-8888-4888-8888-888888888888';
const DAY = 24 * 60 * 60 * 1000;

const dtoFor = (status: string) =>
  plainToInstance(CorrectAttendanceMarkDto, {
    intent_id: INTENT,
    learner_id: LEARNER,
    status,
    reason: 'Registered late after the gate log was reconciled',
    base_version_no: 1,
  });

describe('BP-ATTENDANCE-CORRECT-001 enabled statuses on correction', () => {
  let service: AttendanceCorrectionService;
  const prisma = {
    attendance_commits: { findFirst: jest.fn() },
    attendance_sessions: { findFirst: jest.fn() },
    attendance_policy_versions: { findFirst: jest.fn() },
    attendance_commit_marks: { findFirst: jest.fn() },
    attendance_corrections: { findFirst: jest.fn(), create: jest.fn() },
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    ...auditFactsFake(),
    schools: { findFirst: jest.fn().mockResolvedValue({ id: 'school-1' }) },
    $transaction: jest.fn(async (work: (tx: object) => Promise<unknown>) =>
      work(prisma),
    ),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceCorrectionService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AttendanceCorrectionService);
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
    prisma.attendance_commits.findFirst.mockResolvedValue({
      id: COMMIT,
      session_id: SESSION,
      intent_id: '99999999-9999-4999-8999-999999999999',
      effect_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      base_roster_version: 3,
      policy_version_id: POLICY,
      entry_count: 1,
      committed_at: new Date(Date.now() - DAY),
      organization_id: ORG,
    });
    prisma.attendance_sessions.findFirst.mockResolvedValue({
      cohort_id: COHORT,
    });
    prisma.attendance_policy_versions.findFirst.mockResolvedValue({
      configuration: {
        sessions: [{ id: 'morning' }],
        statuses: ['PRESENT', 'ABSENT'],
        correction_window_days: 7,
      },
    });
    prisma.attendance_commit_marks.findFirst.mockResolvedValue({
      learner_id: LEARNER,
    });
    prisma.attendance_corrections.findFirst.mockResolvedValue(null);
    prisma.attendance_corrections.create.mockResolvedValue({
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      commit_id: COMMIT,
      learner_id: LEARNER,
      intent_id: INTENT,
      version_no: 2,
      status: 'ABSENT',
      reason: 'Registered late after the gate log was reconciled',
      policy_version_id: POLICY,
      corrected_by: ACTOR,
      corrected_at: new Date('2026-11-10T10:00:00Z'),
    });
  });

  it('refuses a correction to a status the commit policy does not enable, before any append', async () => {
    const error = await service
      .correct(ACTOR, TENANT, [], COMMIT, dtoFor('EXCUSED'))
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.ATTENDANCE_STATUS_NOT_ENABLED,
    );
    expect(prisma.attendance_corrections.create).not.toHaveBeenCalled();
  });

  it('appends a correction to a status the commit policy enables', async () => {
    await service.correct(ACTOR, TENANT, [], COMMIT, dtoFor('ABSENT'));

    expect(prisma.attendance_corrections.create).toHaveBeenCalledTimes(1);
  });
});
