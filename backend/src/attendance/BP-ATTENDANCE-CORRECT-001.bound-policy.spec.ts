// Row BP-ATTENDANCE-CORRECT-001 (FR-010, FR-011; CTO 2026-11-10).
// A correction's status is validated against the commit's BOUND policy version,
// the one its marks were committed under, never the latest published policy. A
// newer published policy that enables a status must not admit a correction the
// bound policy disables.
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
const BOUND_POLICY = '55555555-5555-4555-8555-555555555555';
const NEWER_POLICY = '56565656-5656-4565-8565-565656565656';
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

describe('BP-ATTENDANCE-CORRECT-001 bound policy version', () => {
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

  // The bound (commit) policy disables EXCUSED; a newer published policy enables it.
  const policyByVersion: Record<string, Record<string, unknown>> = {
    [BOUND_POLICY]: {
      sessions: [{ id: 'morning' }],
      statuses: ['PRESENT', 'ABSENT'],
      correction_window_days: 7,
    },
    [NEWER_POLICY]: {
      sessions: [{ id: 'morning' }],
      statuses: ['PRESENT', 'ABSENT', 'EXCUSED'],
      correction_window_days: 7,
    },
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
      policy_version_id: BOUND_POLICY,
      entry_count: 1,
      committed_at: new Date(Date.now() - DAY),
      organization_id: ORG,
    });
    prisma.attendance_sessions.findFirst.mockResolvedValue({
      cohort_id: COHORT,
    });
    // Lookup by id returns that version's configuration; the "published"
    // lookup (correction window) returns the newer policy.
    prisma.attendance_policy_versions.findFirst.mockImplementation(
      (args: { where: { id?: string } }) => {
        if (args.where.id) {
          return Promise.resolve({
            configuration: policyByVersion[args.where.id],
          });
        }
        return Promise.resolve({
          configuration: policyByVersion[NEWER_POLICY],
        });
      },
    );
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
      policy_version_id: BOUND_POLICY,
      corrected_by: ACTOR,
      corrected_at: new Date('2026-11-10T10:00:00Z'),
    });
  });

  it('refuses a status the bound policy disables even when a newer published policy enables it', async () => {
    const error = await service
      .correct(ACTOR, TENANT, [], COMMIT, dtoFor('EXCUSED'))
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.ATTENDANCE_STATUS_NOT_ENABLED,
    );
    expect(prisma.attendance_corrections.create).not.toHaveBeenCalled();
  });

  it('looks up the status policy by the commit bound policy version id, tenant and school', async () => {
    await service.correct(ACTOR, TENANT, [], COMMIT, dtoFor('ABSENT'));

    expect(prisma.attendance_policy_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: BOUND_POLICY,
          tenant_id: TENANT,
          organization_id: ORG,
        }),
      }),
    );
  });
});
