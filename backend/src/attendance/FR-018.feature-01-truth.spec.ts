import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AttendanceConfiguredSessionService } from './attendance-configured-session.service';
import { PrismaService } from '../prisma/prisma.service';
import { OpenConfiguredSessionDto } from './dto/attendance-configured-session.dto';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import {
  isLearnerOnly,
  learnerGradeVisibilityWhere,
} from '../grades/grades-learner-visibility.helper';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTOR,
  COHORT,
  INTENT,
  LEARNER_A,
  LEARNER_B,
  LEARNER_C,
  ORG,
  POLICY,
  SESSION,
  TENANT,
  commitDto,
  commitHarness,
  sessionRow,
} from './attendance-commit-fixture.spec-helper';

jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));

const TITLE = 'FR-018 INV-SEC-004 INV-SEC-005 INV-TRUTH-015';

describe(`${TITLE} unknown state is shown as unknown and no client value is authority`, () => {
  it(`${TITLE}: an opened session starts every learner UNMARKED, never present or defaulted`, async () => {
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
    const created: Record<string, any>[] = [];
    const row = sessionRow({ id: SESSION });
    const prisma: any = {
      attendance_sessions: {
        findFirst: jest.fn().mockResolvedValue(null),
        findFirstOrThrow: jest.fn().mockResolvedValue(row),
        create: jest.fn().mockResolvedValue({ id: SESSION }),
      },
      attendance_session_marks: {
        createMany: jest.fn(async ({ data }: any) => {
          created.push(...data);
          return { count: data.length };
        }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      attendance_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          id: POLICY,
          configuration: {
            sessions: [{ id: 'morning' }],
            statuses: ['PRESENT', 'ABSENT'],
          },
        }),
      },
      student_enrollments: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { student_id: LEARNER_A },
            { student_id: LEARNER_B },
          ]),
      },
      $transaction: jest.fn((fn: any) => fn(prisma)),
    };
    const module = await Test.createTestingModule({
      providers: [
        AttendanceConfiguredSessionService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    await module.get(AttendanceConfiguredSessionService).open(
      ACTOR,
      TENANT,
      [],
      plainToInstance(OpenConfiguredSessionDto, {
        intent_id: INTENT,
        cohort_id: COHORT,
        session_date: '2026-11-10',
        configured_session_id: 'morning',
      }),
    );
    expect(created.map((m) => m.learner_id).sort()).toEqual(
      [LEARNER_A, LEARNER_B].sort(),
    );
    expect(created.every((m) => m.status === 'UNMARKED')).toBe(true);
  });

  it(`${TITLE}: UNMARKED, totals, role, scope and publication state are not accepted from the client on a commit`, async () => {
    const check = (body: Record<string, unknown>) =>
      validate(commitDto(body), {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
    expect(await check({})).toEqual([]);
    const marks = [{ learner_id: LEARNER_A, status: 'UNMARKED' }];
    expect((await check({ marks })).map((e) => e.property)).toEqual(['marks']);
    const injected = await check({
      total: 2,
      present_count: 2,
      role: 'principal',
      school_id: ORG,
      organization_id: ORG,
      tenant_id: TENANT,
      published: true,
      status: 'committed',
    });
    expect(injected.map((e) => e.property).sort()).toEqual([
      'organization_id',
      'present_count',
      'published',
      'role',
      'school_id',
      'status',
      'tenant_id',
      'total',
    ]);
  });

  it(`${TITLE}: refusals and logs of an attendance commit carry no learner identity or mark status`, async () => {
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
    const h = commitHarness();
    h.reset();
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
    const service = await h.build();
    const spies = (['log', 'warn', 'error', 'debug', 'verbose'] as const).map(
      (m) =>
        jest.spyOn(Logger.prototype, m).mockImplementation(() => undefined),
    );
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    let incomplete: any;
    await service
      .commit(
        ACTOR,
        TENANT,
        [],
        SESSION,
        commitDto({
          marks: [{ learner_id: LEARNER_C, status: 'ABSENT' }],
        }),
      )
      .catch((e) => (incomplete = e));
    h.prisma.attendance_sessions.findFirst.mockResolvedValue(
      sessionRow({ roster_version: 9 }),
    );
    let stale: any;
    await service
      .commit(ACTOR, TENANT, [], SESSION, commitDto())
      .catch((e) => (stale = e));
    expect(incomplete.code).toBe(ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE);
    expect(stale.code).toBe(ErrorCode.ATTENDANCE_ROSTER_CONFLICT);
    const sink = JSON.stringify([
      incomplete.getResponse(),
      stale.getResponse(),
      ...spies.flatMap((s) => s.mock.calls),
      ...log.mock.calls,
    ]);
    for (const secret of [
      LEARNER_A,
      LEARNER_B,
      LEARNER_C,
      'ABSENT',
      'PRESENT',
    ]) {
      expect(sink).not.toContain(secret);
    }
    [...spies, log].forEach((s) => s.mockRestore());
  });

  it(`${TITLE}: a learner-only session never sees an unpublished grade, so an unentered or draft grade is not shown as zero or published`, () => {
    expect(isLearnerOnly(['student'])).toBe(true);
    expect(isLearnerOnly(['student', 'teacher'])).toBe(false);
    const learner = learnerGradeVisibilityWhere(true);
    // F-1 containment (d3af5601a1, feature 01 FR-014, O-01-2): a learner-only
    // read matches no legacy grade row; neither `verified_at` (approval
    // evidence) nor the legacy `released` status publishes to a learner.
    expect(learner).toEqual({
      assessments: { deleted_at: null },
      id: { in: [] },
    });
    expect(learner).not.toHaveProperty('OR');
    expect(learnerGradeVisibilityWhere(false)).not.toHaveProperty('OR');
  });
});
