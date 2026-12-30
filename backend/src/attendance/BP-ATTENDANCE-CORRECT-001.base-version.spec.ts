// Row BP-ATTENDANCE-CORRECT-001 (FR-010; PR #550 finding 3).
// A correction is bound to the version the reviewer saw. base_version_no is required,
// and a correction whose base is no longer the latest version is refused with
// ATTENDANCE_CORRECTION_CONFLICT. It is never silently rebased onto a newer version.
// Version 1 is the commit's own mark; correction n is version n.
import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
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

const dtoFor = (overrides: Record<string, unknown> = {}) =>
  plainToInstance(CorrectAttendanceMarkDto, {
    intent_id: INTENT,
    learner_id: LEARNER,
    status: 'ABSENT',
    reason: 'Registered late after the gate log was reconciled',
    base_version_no: 2,
    ...overrides,
  });

describe('BP-ATTENDANCE-CORRECT-001 reviewed base version', () => {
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

  it('requires base_version_no on the correction request', async () => {
    const errors = await validate(dtoFor({ base_version_no: undefined }));

    expect(errors.map((e) => e.property)).toContain('base_version_no');
  });

  it('refuses a correction reviewed against version 1 once version 2 is the latest', async () => {
    prisma.attendance_corrections.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version_no: 2 });

    const error = await service
      .correct(ACTOR, TENANT, [], COMMIT, dtoFor({ base_version_no: 1 }))
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
    );
    expect(prisma.attendance_corrections.create).not.toHaveBeenCalled();
  });

  it('appends version 3 when the reviewed base is the latest version', async () => {
    prisma.attendance_corrections.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version_no: 2 });
    prisma.attendance_corrections.create.mockResolvedValueOnce({
      id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      commit_id: COMMIT,
      learner_id: LEARNER,
      intent_id: INTENT,
      version_no: 3,
      status: 'ABSENT',
      reason: 'Registered late after the gate log was reconciled',
      policy_version_id: POLICY,
      corrected_by: ACTOR,
      corrected_at: new Date('2026-11-10T10:00:00Z'),
    });

    const view = await service.correct(
      ACTOR,
      TENANT,
      [],
      COMMIT,
      dtoFor({ base_version_no: 2 }),
    );

    expect(view.version_no).toBe(3);
    expect(
      prisma.attendance_corrections.create.mock.calls[0][0].data,
    ).toMatchObject({ version_no: 3 });
  });

  it('treats the commit mark as version 1 when no correction exists', async () => {
    await service.correct(
      ACTOR,
      TENANT,
      [],
      COMMIT,
      dtoFor({ base_version_no: 1 }),
    );

    expect(
      prisma.attendance_corrections.create.mock.calls[0][0].data,
    ).toMatchObject({ version_no: 2 });
  });

  it('treats a retry of the same intent with a different reviewed base as an intent conflict', async () => {
    // Version 2 was reviewed against base 1; a retry claiming base 2 is another request.
    prisma.attendance_corrections.findFirst.mockResolvedValueOnce({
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

    await expect(
      service.correct(
        ACTOR,
        TENANT,
        [],
        COMMIT,
        dtoFor({ base_version_no: 2 }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_INTENT_CONFLICT });
    expect(prisma.attendance_corrections.create).not.toHaveBeenCalled();
  });

  it('replays the same intent with the same reviewed base, even after a newer version exists', async () => {
    prisma.attendance_corrections.findFirst.mockResolvedValueOnce({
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

    const view = await service.correct(
      ACTOR,
      TENANT,
      [],
      COMMIT,
      dtoFor({ base_version_no: 1 }),
    );

    expect(view.correction_id).toBe('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
    expect(prisma.attendance_corrections.create).not.toHaveBeenCalled();
  });
});
