// Row FR-006 (BP-ATTENDANCE-COMMIT-001, US-31.2, BP-ATTENDANCE-COMMIT-AC-001).
// A configured-session commit is one complete reviewed aggregate with a stable
// intent_id, a base roster version and a policy version. Duplicate transport
// attempts (distinct request ids), a lost response and a process restart all
// target the same aggregate and return the same sole server-issued effect_id.
// An unmarked, added or removed learner, a stale roster, a stale policy or a
// removed assignment is a typed conflict or a refusal, with no missing or
// fabricated mark and no extra effect.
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
const NEW_POLICY = '55555555-5555-4555-8555-000000000002';
const INTENT = '66666666-6666-4666-8666-666666666666';
const SESSION = '77777777-7777-4777-8777-777777777777';
const COMMIT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const EFFECT = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const LEARNER_A = '88888888-8888-4888-8888-888888888888';
const LEARNER_B = '99999999-9999-4999-8999-999999999999';
const LEARNER_C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const MARKS = [
  { learner_id: LEARNER_A, status: 'PRESENT' },
  { learner_id: LEARNER_B, status: 'ABSENT' },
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

const commitRow = (overrides: Record<string, unknown> = {}) => ({
  id: COMMIT,
  organization_id: ORG,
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
    marks: MARKS,
    ...overrides,
  });

const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });

describe('FR-006 one complete aggregate, one server-issued effect', () => {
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

  /** A fresh service instance stands in for a restarted process. */
  const buildService = async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceConfiguredCommitService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    return module.get(AttendanceConfiguredCommitService);
  };

  /** Server state: after the first create, intent lookups find the stored commit. */
  const persistOnCreate = () => {
    let stored: ReturnType<typeof commitRow> | null = null;
    prisma.attendance_commits.findFirst.mockImplementation(async () => stored);
    tx.attendance_commits.create.mockImplementation(async () => {
      stored = commitRow();
      return stored;
    });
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
        statuses: ['PRESENT', 'ABSENT', 'EXCUSED'],
      },
    });
    prisma.attendance_session_marks.findMany.mockResolvedValue([
      { learner_id: LEARNER_A },
      { learner_id: LEARNER_B },
    ]);
    prisma.attendance_commit_marks.findMany.mockResolvedValue(MARKS);
    tx.student_enrollments.findMany.mockResolvedValue([
      { student_id: LEARNER_A },
      { student_id: LEARNER_B },
    ]);
    tx.attendance_commits.create.mockResolvedValue(commitRow());
    service = await buildService();
  });

  it('returns the same sole effect_id for the same intent sent under two distinct request ids', async () => {
    persistOnCreate();

    // The request id is transport metadata; only intent_id identifies the aggregate.
    const first = await service.commit(ACTOR, TENANT, [], SESSION, dtoFor());
    const second = await service.commit(ACTOR, TENANT, [], SESSION, dtoFor());

    expect(first.effect_id).toBe(EFFECT);
    expect(second.effect_id).toBe(EFFECT);
    expect(second.commit_id).toBe(first.commit_id);
    expect(tx.attendance_commits.create).toHaveBeenCalledTimes(1);
    expect(tx.attendance_commit_marks.createMany).toHaveBeenCalledTimes(1);
  });

  it('answers a retry after a lost response with the committed effect, not a second write', async () => {
    persistOnCreate();
    // The first response is lost by the client; the server committed anyway.
    await service.commit(ACTOR, TENANT, [], SESSION, dtoFor());
    prisma.attendance_sessions.findFirst.mockResolvedValue(
      sessionRow({ status: 'committed' }),
    );

    const retry = await service.commit(ACTOR, TENANT, [], SESSION, dtoFor());

    expect(retry.effect_id).toBe(EFFECT);
    expect(retry.status).toBe('committed');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('replays the same aggregate after a process restart (new service instance)', async () => {
    persistOnCreate();
    await service.commit(ACTOR, TENANT, [], SESSION, dtoFor());
    prisma.attendance_sessions.findFirst.mockResolvedValue(
      sessionRow({ status: 'committed' }),
    );

    const restarted = await buildService();
    const replay = await restarted.commit(ACTOR, TENANT, [], SESSION, dtoFor());

    expect(replay.effect_id).toBe(EFFECT);
    expect(tx.attendance_commits.create).toHaveBeenCalledTimes(1);
  });

  it('never lets the client choose the effect_id: it is issued by the server', async () => {
    const forged = plainToInstance(CommitConfiguredSessionDto, {
      ...dtoFor(),
      effect_id: '00000000-0000-4000-8000-0000000000ff',
    });
    const errors = await validate(forged, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.some((e) => e.property === 'effect_id')).toBe(true);

    await service.commit(ACTOR, TENANT, [], SESSION, dtoFor());
    const data = tx.attendance_commits.create.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('effect_id');
  });

  it('refuses an unmarked learner: UNMARKED is not committable and a missing mark is incomplete', async () => {
    const unmarked = await validate(
      dtoFor({
        marks: [
          { learner_id: LEARNER_A, status: 'PRESENT' },
          { learner_id: LEARNER_B, status: 'UNMARKED' },
        ],
      }),
    );
    expect(unmarked.length).toBeGreaterThan(0);

    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, dtoFor({ marks: [MARKS[0]] })),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses when a learner was added to the roster after the marks were taken', async () => {
    prisma.attendance_session_marks.findMany.mockResolvedValue([
      { learner_id: LEARNER_A },
      { learner_id: LEARNER_B },
      { learner_id: LEARNER_C },
    ]);

    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, dtoFor()),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE });
    expect(tx.attendance_commits.create).not.toHaveBeenCalled();
  });

  it('refuses a mark for a learner removed from the roster (no fabricated mark)', async () => {
    prisma.attendance_session_marks.findMany.mockResolvedValue([
      { learner_id: LEARNER_A },
    ]);

    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, dtoFor()),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE });
    expect(tx.attendance_session_marks.updateMany).not.toHaveBeenCalled();
  });

  it('returns a typed roster conflict carrying both versions for a stale roster', async () => {
    prisma.attendance_sessions.findFirst.mockResolvedValue(
      sessionRow({ roster_version: 4 }),
    );

    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, dtoFor()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_ROSTER_CONFLICT,
      details: { base_roster_version: 3, current_roster_version: 4 },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('returns a typed policy conflict carrying both versions for a stale policy', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValue({
      id: NEW_POLICY,
      configuration: { sessions: [{ id: 'morning' }], statuses: ['PRESENT'] },
    });

    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, dtoFor()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_POLICY_CONFLICT,
      details: {
        submitted_policy_version_id: POLICY,
        current_policy_version_id: NEW_POLICY,
      },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a teacher whose assignment was removed before the commit', async () => {
    (resolveGrantedAttendanceCohort as jest.Mock).mockRejectedValueOnce(
      new ForbiddenException('Attendance class is outside your scope'),
    );

    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, dtoFor()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.attendance_commits.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('turns a concurrent commit by another intent into a closed session, with no extra effect', async () => {
    prisma.attendance_commits.findFirst.mockResolvedValue(null);
    tx.attendance_commits.create.mockRejectedValueOnce(uniqueViolation());

    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, dtoFor()),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_SESSION_COMMITTED });
    expect(tx.attendance_commits.create).toHaveBeenCalledTimes(1);
  });

  it('writes exactly the submitted marks: no learner is defaulted, every status is the one chosen', async () => {
    await service.commit(ACTOR, TENANT, [], SESSION, dtoFor());

    const updates = tx.attendance_session_marks.updateMany.mock.calls.map(
      ([arg]) => [arg.data.status, arg.where.learner_id.in],
    );
    expect(updates).toEqual([
      ['PRESENT', [LEARNER_A]],
      ['ABSENT', [LEARNER_B]],
    ]);
    const stored = tx.attendance_commit_marks.createMany.mock.calls[0][0].data;
    expect(stored).toHaveLength(2);
    expect(
      stored.map((m: { learner_id: string; status: string }) => [
        m.learner_id,
        m.status,
      ]),
    ).toEqual([
      [LEARNER_A, 'PRESENT'],
      [LEARNER_B, 'ABSENT'],
    ]);
  });
});
