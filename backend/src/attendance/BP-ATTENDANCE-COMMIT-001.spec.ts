// Row BP-ATTENDANCE-COMMIT-001 (FR-006..FR-009, US-31.2).
// Guards asserted: explicit per-learner marks only (never default-present, never
// UNMARKED), complete roster coverage, stale roster and policy refusal, a published
// policy required, tenant AND school predicates, intent replay returns the one
// commit and its effect_id, and a different request on the same intent conflicts.
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AttendanceConfiguredCommitService } from './attendance-configured-commit.service';
import { PrismaService } from '../prisma/prisma.service';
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

const marksFor = (entries: [string, string][]) =>
  entries.map(([learner_id, status]) => ({ learner_id, status }));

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

const commitRow = (overrides: Record<string, unknown> = {}) => ({
  id: COMMIT,
  session_id: SESSION,
  intent_id: INTENT,
  effect_id: EFFECT,
  base_roster_version: 3,
  policy_version_id: POLICY,
  entry_count: 2,
  committed_at: new Date('2026-11-10T09:00:00Z'),
  ...overrides,
});

const dtoFor = (overrides: Record<string, unknown> = {}) =>
  plainToInstance(CommitConfiguredSessionDto, {
    intent_id: INTENT,
    base_roster_version: 3,
    policy_version_id: POLICY,
    marks: [
      { learner_id: LEARNER_A, status: 'PRESENT' },
      { learner_id: LEARNER_B, status: 'ABSENT' },
    ],
    ...overrides,
  });

const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });

describe('BP-ATTENDANCE-COMMIT-001 configured session commit', () => {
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
    prisma.attendance_policy_versions.findFirst.mockResolvedValue({
      id: POLICY,
      configuration: {
        sessions: [{ id: 'morning' }],
        statuses: ['PRESENT', 'ABSENT', 'EXCUSED'],
      },
    });
    prisma.attendance_session_marks.findMany.mockResolvedValue([
      { learner_id: LEARNER_A },
      { learner_id: LEARNER_B },
    ]);
    prisma.attendance_commit_marks.findMany.mockResolvedValue(
      marksFor([
        [LEARNER_A, 'PRESENT'],
        [LEARNER_B, 'ABSENT'],
      ]),
    );
    tx.student_enrollments.findMany.mockResolvedValue([
      { student_id: LEARNER_A },
      { student_id: LEARNER_B },
    ]);
    tx.attendance_commits.create.mockResolvedValue(commitRow());
  });

  it('commits one aggregate with explicit marks, the base roster and policy, and returns the effect id', async () => {
    const view = await service.commit(ACTOR, TENANT, [], SESSION, dtoFor());

    expect(tx.attendance_commits.create).toHaveBeenCalledTimes(1);
    expect(tx.attendance_commits.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      session_id: SESSION,
      intent_id: INTENT,
      base_roster_version: 3,
      policy_version_id: POLICY,
      entry_count: 2,
      committed_by: ACTOR,
    });
    const marks = tx.attendance_commit_marks.createMany.mock.calls[0][0].data;
    expect(marks).toEqual([
      expect.objectContaining({ learner_id: LEARNER_A, status: 'PRESENT' }),
      expect.objectContaining({ learner_id: LEARNER_B, status: 'ABSENT' }),
    ]);
    expect(view.effect_id).toBe(EFFECT);
    expect(view.status).toBe('committed');
  });

  it('never accepts UNMARKED or a learner without an explicit mark at the DTO boundary', async () => {
    const unmarked = await validate(
      dtoFor({ marks: [{ learner_id: LEARNER_A, status: 'UNMARKED' }] }),
    );
    expect(unmarked.length).toBeGreaterThan(0);

    const empty = await validate(dtoFor({ marks: [] }));
    expect(empty.some((e) => e.property === 'marks')).toBe(true);
  });

  it('refuses an incomplete aggregate (a roster learner without a mark) before any write', async () => {
    await expect(
      service.commit(
        ACTOR,
        TENANT,
        [],
        SESSION,
        dtoFor({ marks: [{ learner_id: LEARNER_A, status: 'PRESENT' }] }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a learner outside the roster and a duplicated learner as incomplete', async () => {
    const outsider = '12121212-1212-4212-8212-121212121212';
    await expect(
      service.commit(
        ACTOR,
        TENANT,
        [],
        SESSION,
        dtoFor({
          marks: [
            { learner_id: LEARNER_A, status: 'PRESENT' },
            { learner_id: outsider, status: 'ABSENT' },
          ],
        }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE });
    await expect(
      service.commit(
        ACTOR,
        TENANT,
        [],
        SESSION,
        dtoFor({
          marks: [
            { learner_id: LEARNER_A, status: 'PRESENT' },
            { learner_id: LEARNER_A, status: 'ABSENT' },
          ],
        }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a stale roster as ATTENDANCE_ROSTER_CONFLICT and never overwrites', async () => {
    await expect(
      service.commit(
        ACTOR,
        TENANT,
        [],
        SESSION,
        dtoFor({ base_roster_version: 2 }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_ROSTER_CONFLICT });
    expect(tx.attendance_commits.create).not.toHaveBeenCalled();
  });

  it('refuses when the published policy is no longer the one the session was opened against', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce({
      id: '00000000-0000-4000-8000-00000000000a',
    });

    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, dtoFor()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_POLICY_CONFLICT,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses with ATTENDANCE_POLICY_NOT_CONFIGURED when no policy is published (no default)', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, dtoFor()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_POLICY_NOT_CONFIGURED,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('scopes the session, the policy and the commit to the caller tenant AND school', async () => {
    await service.commit(ACTOR, TENANT, [], SESSION, dtoFor());

    expect(prisma.attendance_sessions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: SESSION, tenant_id: TENANT }),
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
    expect(prisma.attendance_commits.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          intent_id: INTENT,
        }),
      }),
    );
  });

  it('refuses a session whose school is not the actor authorized school', async () => {
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValueOnce(
      '99999999-9999-4999-8999-000000000000',
    );

    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, dtoFor()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('replays the same intent as the same commit and effect id, with no second write', async () => {
    prisma.attendance_commits.findFirst.mockResolvedValueOnce(commitRow());

    const view = await service.commit(ACTOR, TENANT, [], SESSION, dtoFor());

    expect(view.effect_id).toBe(EFFECT);
    expect(view.commit_id).toBe(COMMIT);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a different request on a used intent as ATTENDANCE_INTENT_CONFLICT', async () => {
    prisma.attendance_commits.findFirst.mockResolvedValueOnce(commitRow());
    prisma.attendance_commit_marks.findMany.mockResolvedValueOnce(
      marksFor([
        [LEARNER_A, 'ABSENT'],
        [LEARNER_B, 'ABSENT'],
      ]),
    );

    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, dtoFor()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_INTENT_CONFLICT,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('maps a database roster refusal raised inside the commit to ATTENDANCE_ROSTER_CONFLICT', async () => {
    tx.attendance_commits.create.mockRejectedValueOnce(
      new Error('attendance.roster_conflict'),
    );

    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, dtoFor()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_ROSTER_CONFLICT,
    });
  });

  it('turns a lost race on the same intent into the one commit', async () => {
    prisma.attendance_commits.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(commitRow());
    tx.attendance_commits.create.mockRejectedValueOnce(uniqueViolation());

    const view = await service.commit(ACTOR, TENANT, [], SESSION, dtoFor());

    expect(view.effect_id).toBe(EFFECT);
  });

  it('refuses a committed session under a new intent as ATTENDANCE_SESSION_COMMITTED', async () => {
    prisma.attendance_sessions.findFirst.mockResolvedValueOnce(
      sessionRow({ status: 'committed' }),
    );

    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, dtoFor()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_SESSION_COMMITTED,
    });
  });
});
