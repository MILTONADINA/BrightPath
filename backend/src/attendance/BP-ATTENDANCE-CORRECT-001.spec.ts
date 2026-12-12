// Row BP-ATTENDANCE-CORRECT-001 (FR-010, US-31.3).
// Guards asserted: a correction appends one reasoned version and never rewrites the
// commit mark; an unconfigured policy or correction window refuses with
// ATTENDANCE_POLICY_NOT_CONFIGURED; corrections outside the window are refused; the
// authority for the cohort is re-checked; a replayed intent returns one correction;
// a concurrent correction loses on the version key; every lookup is tenant AND school scoped.
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AttendanceCorrectionService } from './attendance-correction.service';
import { PrismaService } from '../prisma/prisma.service';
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
const CORRECTION = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const DAY = 24 * 60 * 60 * 1000;

const commitRow = (overrides: Record<string, unknown> = {}) => ({
  id: COMMIT,
  session_id: SESSION,
  intent_id: '99999999-9999-4999-8999-999999999999',
  effect_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  base_roster_version: 3,
  policy_version_id: POLICY,
  entry_count: 1,
  committed_at: new Date(Date.now() - 1 * DAY),
  organization_id: ORG,
  ...overrides,
});

const correctionRow = (overrides: Record<string, unknown> = {}) => ({
  id: CORRECTION,
  commit_id: COMMIT,
  learner_id: LEARNER,
  intent_id: INTENT,
  version_no: 2,
  status: 'PRESENT',
  reason: 'Registered late after the gate log was reconciled',
  policy_version_id: POLICY,
  corrected_by: ACTOR,
  corrected_at: new Date('2026-11-10T10:00:00Z'),
  ...overrides,
});

const dtoFor = (overrides: Record<string, unknown> = {}) =>
  plainToInstance(CorrectAttendanceMarkDto, {
    intent_id: INTENT,
    learner_id: LEARNER,
    status: 'PRESENT',
    reason: 'Registered late after the gate log was reconciled',
    base_version_no: 1,
    ...overrides,
  });

const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });

describe('BP-ATTENDANCE-CORRECT-001 committed mark corrections', () => {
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
    prisma.attendance_commits.findFirst.mockResolvedValue(commitRow());
    prisma.attendance_sessions.findFirst.mockResolvedValue({
      cohort_id: COHORT,
    });
    prisma.attendance_policy_versions.findFirst.mockResolvedValue({
      configuration: {
        sessions: [{ id: 'morning' }],
        statuses: ['PRESENT'],
        correction_window_days: 7,
      },
    });
    prisma.attendance_commit_marks.findFirst.mockResolvedValue({
      learner_id: LEARNER,
    });
    prisma.attendance_corrections.findFirst.mockResolvedValue(null);
    prisma.attendance_corrections.create.mockResolvedValue(correctionRow());
  });

  it('appends version 2 with its reason and actor, and never updates the commit mark', async () => {
    const view = await service.correct(ACTOR, TENANT, [], COMMIT, dtoFor());

    expect(prisma.attendance_corrections.create).toHaveBeenCalledTimes(1);
    expect(
      prisma.attendance_corrections.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      commit_id: COMMIT,
      learner_id: LEARNER,
      version_no: 2,
      status: 'PRESENT',
      corrected_by: ACTOR,
      policy_version_id: POLICY,
    });
    expect(view.version_no).toBe(2);
    // Append-only: the commit mark is read for existence, never written.
    expect(Object.keys(prisma.attendance_commit_marks)).toEqual(['findFirst']);
  });

  it('numbers a further correction after the latest version', async () => {
    prisma.attendance_corrections.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version_no: 2 });
    prisma.attendance_corrections.create.mockResolvedValueOnce(
      correctionRow({ version_no: 3 }),
    );

    await service.correct(
      ACTOR,
      TENANT,
      [],
      COMMIT,
      dtoFor({
        intent_id: '00000000-0000-4000-8000-000000000003',
        base_version_no: 2,
      }),
    );

    expect(
      prisma.attendance_corrections.create.mock.calls[0][0].data.version_no,
    ).toBe(3);
  });

  it('refuses a blank reason at the DTO boundary', async () => {
    const blank = await validate(dtoFor({ reason: '   ' }));
    expect(blank.some((e) => e.property === 'reason')).toBe(true);
    const missing = await validate(dtoFor({ reason: '' }));
    expect(missing.some((e) => e.property === 'reason')).toBe(true);
  });

  it('refuses with ATTENDANCE_POLICY_NOT_CONFIGURED when no policy is published', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.correct(ACTOR, TENANT, [], COMMIT, dtoFor()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_POLICY_NOT_CONFIGURED,
    });
    expect(prisma.attendance_corrections.create).not.toHaveBeenCalled();
  });

  it('refuses with the same ATTENDANCE_POLICY_NOT_CONFIGURED when the window is not configured', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce({
      configuration: { sessions: [{ id: 'morning' }], statuses: ['PRESENT'] },
    });

    await expect(
      service.correct(ACTOR, TENANT, [], COMMIT, dtoFor()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_POLICY_NOT_CONFIGURED,
    });
    expect(prisma.attendance_corrections.create).not.toHaveBeenCalled();
  });

  it('refuses a correction outside the published correction window', async () => {
    prisma.attendance_commits.findFirst.mockResolvedValueOnce(
      commitRow({ committed_at: new Date(Date.now() - 30 * DAY) }),
    );

    await expect(
      service.correct(ACTOR, TENANT, [], COMMIT, dtoFor()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_CORRECTION_WINDOW_CLOSED,
    });
    expect(prisma.attendance_corrections.create).not.toHaveBeenCalled();
  });

  it('refuses a correction for a learner with no committed mark in the commit', async () => {
    prisma.attendance_commit_marks.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.correct(ACTOR, TENANT, [], COMMIT, dtoFor()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_MARK_NOT_FOUND,
    });
    expect(prisma.attendance_corrections.create).not.toHaveBeenCalled();
  });

  it('re-checks the actor authority for the cohort and refuses when it is gone', async () => {
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValueOnce(
      undefined,
    );

    await expect(
      service.correct(ACTOR, TENANT, [], COMMIT, dtoFor()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.attendance_corrections.create).not.toHaveBeenCalled();
  });

  it('scopes the commit, session, policy and correction lookups to the tenant AND school', async () => {
    await service.correct(ACTOR, TENANT, [], COMMIT, dtoFor());

    expect(prisma.attendance_commits.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: COMMIT, tenant_id: TENANT }),
        select: expect.objectContaining({ organization_id: true }),
      }),
    );
    expect(prisma.attendance_sessions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: SESSION,
          tenant_id: TENANT,
          organization_id: ORG,
        }),
      }),
    );
    expect(prisma.attendance_policy_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          status: 'published',
        }),
      }),
    );
    expect(prisma.attendance_corrections.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          intent_id: INTENT,
        }),
      }),
    );
  });

  it('replays the same intent as the same correction, with no second append', async () => {
    prisma.attendance_corrections.findFirst.mockResolvedValueOnce(
      correctionRow(),
    );

    const view = await service.correct(ACTOR, TENANT, [], COMMIT, dtoFor());

    expect(view.correction_id).toBe(CORRECTION);
    expect(prisma.attendance_corrections.create).not.toHaveBeenCalled();
  });

  it('refuses a different correction on a used intent as ATTENDANCE_INTENT_CONFLICT', async () => {
    prisma.attendance_corrections.findFirst.mockResolvedValueOnce(
      correctionRow(),
    );

    await expect(
      service.correct(ACTOR, TENANT, [], COMMIT, dtoFor({ status: 'ABSENT' })),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_INTENT_CONFLICT });
    expect(prisma.attendance_corrections.create).not.toHaveBeenCalled();
  });

  it('turns a concurrent correction of the same version into ATTENDANCE_CORRECTION_CONFLICT (one wins)', async () => {
    prisma.attendance_corrections.create.mockRejectedValueOnce(
      uniqueViolation(),
    );

    await expect(
      service.correct(ACTOR, TENANT, [], COMMIT, dtoFor()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
    });
  });

  it('refuses an unknown commit as not found', async () => {
    prisma.attendance_commits.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.correct(ACTOR, TENANT, [], COMMIT, dtoFor()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_COMMIT_NOT_FOUND,
    });
  });
});
