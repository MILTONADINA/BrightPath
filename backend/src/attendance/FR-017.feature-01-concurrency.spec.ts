import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { AttendanceCorrectionService } from './attendance-correction.service';
import { PrismaService } from '../prisma/prisma.service';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { CorrectAttendanceMarkDto } from './dto/attendance-correction.dto';
import { ErrorCode } from '../common/errors/error-codes';
import { admitEffects } from '../common/custody/effect-cardinality.policy';
import {
  ACTOR,
  COMMIT,
  EFFECT,
  INTENT,
  LEARNER_A,
  LEARNER_B,
  ORG,
  POLICY,
  SESSION,
  TENANT,
  commitDto,
  commitHarness,
  commitRow,
  sessionRow,
} from './attendance-commit-fixture.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';

jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });

const TITLE = 'FR-017 INV-CONC-002 INV-CONC-008 INV-CONC-015 INV-CONC-019';

describe(`${TITLE} commit effect cardinality, conflict evidence and base-version consumption`, () => {
  const h = commitHarness();
  beforeEach(() => {
    h.reset();
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
  });

  it(`${TITLE}: the one commit is bound to operation scope, intent and base versions, its effect is server-issued and a second distinct effect exceeds ZERO_OR_ONE`, async () => {
    const service = await h.build();
    const view = await service.commit(ACTOR, TENANT, [], SESSION, commitDto());
    expect(h.tx.attendance_commits.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      session_id: SESSION,
      intent_id: INTENT,
      base_roster_version: 3,
      policy_version_id: POLICY,
    });
    expect(
      h.tx.attendance_commits.create.mock.calls[0][0].data,
    ).not.toHaveProperty('effect_id');
    const declaration = {
      kind: 'ZERO_OR_ONE',
      node: 'attendance_commit',
    } as const;
    const issued = { effectId: view.effect_id, node: 'attendance_commit' };
    expect(admitEffects(declaration, [], [issued])).toEqual({
      ok: true,
      effects: [issued],
    });
    expect(
      admitEffects(
        declaration,
        [issued],
        [
          {
            effectId: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
            node: 'attendance_commit',
          },
        ],
      ),
    ).toEqual({ ok: false, reason: 'CARDINALITY_EXCEEDED' });
  });

  it(`${TITLE}: the same intent replays the one effect, and the same intent with different marks is a conflict that writes no second effect`, async () => {
    const service = await h.build();
    h.prisma.attendance_commits.findFirst.mockResolvedValue(commitRow());
    const replay = await service.commit(
      ACTOR,
      TENANT,
      [],
      SESSION,
      commitDto(),
    );
    expect(replay.effect_id).toBe(EFFECT);
    await expect(
      service.commit(
        ACTOR,
        TENANT,
        [],
        SESSION,
        commitDto({
          marks: [
            { learner_id: LEARNER_A, status: 'ABSENT' },
            { learner_id: LEARNER_B, status: 'ABSENT' },
          ],
        }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_INTENT_CONFLICT });
    expect(h.tx.attendance_commits.create).not.toHaveBeenCalled();
  });

  it(`${TITLE}: a stale roster base is refused with both versions as conflict evidence, nothing is written and the authored marks stay with the caller`, async () => {
    const service = await h.build();
    h.prisma.attendance_sessions.findFirst.mockResolvedValue(
      sessionRow({ roster_version: 4 }),
    );
    const dto = commitDto({ base_roster_version: 3 });
    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, dto),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_ROSTER_CONFLICT,
      details: { base_roster_version: 3, current_roster_version: 4 },
    });
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
    expect(dto.marks).toHaveLength(2);
  });

  it(`${TITLE}: a base-version guard raised by the database inside the commit unit is a typed roster conflict, never a partial commit`, async () => {
    const service = await h.build();
    h.tx.attendance_commit_marks.createMany.mockRejectedValueOnce(
      new Error('ERROR: attendance.roster_conflict'),
    );
    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, commitDto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_ROSTER_CONFLICT,
    });
  });
});

describe(`${TITLE} correction versions are append-only and consume the reviewed base atomically`, () => {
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
  const dto = (over: Record<string, unknown> = {}) =>
    plainToInstance(CorrectAttendanceMarkDto, {
      intent_id: INTENT,
      learner_id: LEARNER_A,
      status: 'ABSENT',
      reason: 'late reconciliation',
      base_version_no: 1,
      ...over,
    });
  let service: AttendanceCorrectionService;
  beforeEach(async () => {
    jest.clearAllMocks();
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
    prisma.attendance_commits.findFirst.mockResolvedValue(
      commitRow({ committed_at: new Date() }),
    );
    prisma.attendance_sessions.findFirst.mockResolvedValue({
      cohort_id: SESSION,
    });
    prisma.attendance_policy_versions.findFirst.mockResolvedValue({
      configuration: {
        correction_window_days: 7,
        statuses: ['PRESENT', 'ABSENT'],
      },
    });
    prisma.attendance_commit_marks.findFirst.mockResolvedValue({
      learner_id: LEARNER_A,
    });
    prisma.attendance_corrections.findFirst.mockResolvedValue(null);
    const module = await Test.createTestingModule({
      providers: [
        AttendanceCorrectionService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AttendanceCorrectionService);
  });

  it(`${TITLE}: a stale base version is refused and never rebased, so the current authoritative version is untouched`, async () => {
    prisma.attendance_corrections.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version_no: 3 });
    await expect(
      service.correct(ACTOR, TENANT, [], COMMIT, dto({ base_version_no: 1 })),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
    });
    expect(prisma.attendance_corrections.create).not.toHaveBeenCalled();
  });

  it(`${TITLE}: two corrections racing for the same base version yield one winner and the loser gets a conflict, not a second version`, async () => {
    prisma.attendance_corrections.create.mockRejectedValueOnce(unique());
    await expect(
      service.correct(ACTOR, TENANT, [], COMMIT, dto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
    });
    expect(prisma.attendance_corrections.create).toHaveBeenCalledTimes(1);
    expect(
      prisma.attendance_corrections.create.mock.calls[0][0].data.version_no,
    ).toBe(2);
  });

  it(`${TITLE}: reusing an intent for a different correction is a conflict that keeps the original version`, async () => {
    prisma.attendance_corrections.findFirst.mockResolvedValue({
      id: COMMIT,
      commit_id: COMMIT,
      learner_id: LEARNER_A,
      intent_id: INTENT,
      version_no: 2,
      status: 'PRESENT',
      reason: 'late reconciliation',
      policy_version_id: POLICY,
      corrected_by: ACTOR,
      corrected_at: new Date(),
    });
    await expect(
      service.correct(ACTOR, TENANT, [], COMMIT, dto({ status: 'ABSENT' })),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_INTENT_CONFLICT,
    });
    expect(prisma.attendance_corrections.create).not.toHaveBeenCalled();
  });
});
