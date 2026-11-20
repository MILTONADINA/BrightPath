import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { Prisma } from '@prisma/client';
import { AttendanceConfiguredCommitController } from './attendance-configured-commit.controller';
import { AttendanceConfiguredCommitService } from './attendance-configured-commit.service';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { CommitConfiguredSessionDto } from './dto/attendance-configured-commit.dto';
import { SKIP_IDEMPOTENCY_KEY } from '../common/skip-idempotency.decorator';
import { admitEffects } from '../common/custody/effect-cardinality.policy';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTOR,
  COMMIT,
  EFFECT,
  INTENT,
  LEARNER_A,
  LEARNER_C,
  MARKS,
  ORG,
  POLICY,
  SESSION,
  TENANT,
  commitDto,
  commitHarness,
  commitRow,
  sessionRow,
} from './attendance-commit-fixture.spec-helper';

jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });

describe('BP-ATTENDANCE-COMMIT-001 FR-006 one complete reviewed aggregate, one server-issued effect', () => {
  const h = commitHarness();
  let service: AttendanceConfiguredCommitService;
  beforeEach(async () => {
    h.reset();
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
    service = await h.build();
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-006: a mark set naming a learner twice is an incomplete aggregate and nothing is written', async () => {
    const dto = commitDto({
      marks: [...MARKS, { learner_id: LEARNER_A, status: 'ABSENT' }],
    });
    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, dto),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE,
    });
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-006: a learner who is not on the session roster is refused, never recorded as a fabricated mark', async () => {
    const dto = commitDto({
      marks: [...MARKS, { learner_id: LEARNER_C, status: 'PRESENT' }],
    });
    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, dto),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE,
    });
    expect(h.tx.attendance_commit_marks.createMany).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-006: every write of the aggregate carries the tenant, the school, the intent and the reviewed versions', async () => {
    await service.commit(ACTOR, TENANT, [], SESSION, commitDto());
    for (const [arg] of h.tx.attendance_session_marks.updateMany.mock.calls) {
      expect(arg.where).toMatchObject({
        tenant_id: TENANT,
        organization_id: ORG,
        session_id: SESSION,
      });
    }
    expect(h.tx.attendance_commits.create.mock.calls[0][0].data).toEqual({
      tenant_id: TENANT,
      organization_id: ORG,
      session_id: SESSION,
      intent_id: INTENT,
      base_roster_version: 3,
      policy_version_id: POLICY,
      entry_count: 2,
      committed_by: ACTOR,
    });
    const rows = h.tx.attendance_commit_marks.createMany.mock.calls[0][0].data;
    expect(rows).toHaveLength(2);
    for (const row of rows)
      expect(row).toMatchObject({
        tenant_id: TENANT,
        organization_id: ORG,
        commit_id: COMMIT,
        session_id: SESSION,
      });
    // The server issues effect_id; the request never supplies one.
    expect(
      h.tx.attendance_commits.create.mock.calls[0][0].data,
    ).not.toHaveProperty('effect_id');
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-006: a duplicate attempt that loses the unique race on the same intent returns the sole effect_id', async () => {
    h.prisma.attendance_commits.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValue(commitRow());
    h.tx.attendance_commits.create.mockRejectedValueOnce(unique());
    const view = await service.commit(ACTOR, TENANT, [], SESSION, commitDto());
    expect(view).toMatchObject({
      commit_id: COMMIT,
      effect_id: EFFECT,
      intent_id: INTENT,
      status: 'committed',
    });
    expect(h.tx.attendance_commits.create).toHaveBeenCalledTimes(1);
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-006: a closed session refuses another intent with ATTENDANCE_SESSION_COMMITTED and writes nothing', async () => {
    h.prisma.attendance_sessions.findFirst.mockResolvedValue(
      sessionRow({ status: 'committed' }),
    );
    await expect(
      service.commit(
        ACTOR,
        TENANT,
        [],
        SESSION,
        commitDto({ intent_id: '66666666-6666-4666-8666-0000000000ff' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_SESSION_COMMITTED });
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it.each([
    ['attendance.roster_conflict', ErrorCode.ATTENDANCE_ROSTER_CONFLICT],
    ['attendance.policy_conflict', ErrorCode.ATTENDANCE_POLICY_CONFLICT],
    ['attendance.commit_incomplete', ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE],
  ])(
    'BP-ATTENDANCE-COMMIT-001 FR-006: a database guard %s raised inside the unit is a typed conflict, not a partial commit',
    async (message, code) => {
      h.tx.attendance_commit_marks.createMany.mockRejectedValueOnce(
        new Error(`ERROR: ${message}`),
      );
      await expect(
        service.commit(ACTOR, TENANT, [], SESSION, commitDto()),
      ).rejects.toMatchObject({ code });
    },
  );

  it('BP-ATTENDANCE-COMMIT-001 FR-006: persistent serialization aborts are a retryable proven-no-effect refusal and never a second effect', async () => {
    const abort = new Prisma.PrismaClientKnownRequestError('abort', {
      code: 'P2034',
      clientVersion: 'test',
    });
    h.prisma.$transaction.mockRejectedValue(abort);
    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, commitDto()),
    ).rejects.toMatchObject({
      message: expect.stringContaining('retry'),
    });
    expect(h.prisma.$transaction).toHaveBeenCalledTimes(3);
    expect(h.tx.attendance_commits.create).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-006: the declared ZERO_OR_ONE cardinality admits the one commit effect and refuses a second distinct one', async () => {
    const view = await service.commit(ACTOR, TENANT, [], SESSION, commitDto());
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
            effectId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
            node: 'attendance_commit',
          },
        ],
      ),
    ).toEqual({
      ok: false,
      reason: 'CARDINALITY_EXCEEDED',
    });
    // A retry returns the same effect_id from the stored commit.
    h.prisma.attendance_commits.findFirst.mockResolvedValue(commitRow());
    const retry = await service.commit(ACTOR, TENANT, [], SESSION, commitDto());
    expect(retry.effect_id).toBe(view.effect_id);
  });
});

describe('BP-ATTENDANCE-COMMIT-001 FR-006 the request contract', () => {
  it('BP-ATTENDANCE-COMMIT-001 FR-006: a client-chosen effect_id, a missing intent or an empty mark set is refused at the boundary', async () => {
    const check = (body: Record<string, unknown>) =>
      validate(plainToInstance(CommitConfiguredSessionDto, body), {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
    const base = {
      intent_id: INTENT,
      base_roster_version: 3,
      policy_version_id: POLICY,
      marks: MARKS,
    };
    expect(await check(base)).toEqual([]);
    expect(
      (await check({ ...base, effect_id: EFFECT })).map((e) => e.property),
    ).toEqual(['effect_id']);
    expect(
      (await check({ ...base, intent_id: undefined })).map((e) => e.property),
    ).toEqual(['intent_id']);
    expect(
      (await check({ ...base, marks: [] })).map((e) => e.property),
    ).toEqual(['marks']);
    expect(
      (await check({ ...base, base_roster_version: 0 })).map((e) => e.property),
    ).toEqual(['base_roster_version']);
  });

  // Route-shape check ONLY. The commit route declares no @DurableMutation, so a
  // mandatory Idempotency-Key header bound to the intent digest is NOT proven here;
  // FR-006's "bound idempotency_key" clause stays unproven (idempotency is by
  // intent_id, proven above by the same-intent race and replay tests).
  it('BP-ATTENDANCE-COMMIT-001 FR-006: the commit route is not exempt from the global idempotency interceptor (route shape only; key binding is not proven)', () => {
    const handler = AttendanceConfiguredCommitController.prototype.commit;
    expect(Reflect.getMetadata(SKIP_IDEMPOTENCY_KEY, handler)).toBeUndefined();
    expect(Reflect.getMetadata('path', handler)).toBe(':id/commits');
  });
});
