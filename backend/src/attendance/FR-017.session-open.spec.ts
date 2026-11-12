// Row FR-017 (BP-ATTENDANCE-SESSION-001, BP-BLUEPRINT-0053-R02-AC-001).
// Opening or selecting a session returns one configured session aggregate for
// an authorized cohort, date and assignment. Two same-day sessions stay
// distinct; learners initialize UNMARKED and the aggregate keeps its roster and
// policy versions. A wrong session, date or timezone shape, a removed
// assignment, a duplicate open or a reused intent never selects or overwrites
// another aggregate.
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { validate } from 'class-validator';
import { AttendanceConfiguredSessionService } from './attendance-configured-session.service';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveAuthorizedAttendanceClassOrganization } from './attendance-class-ownership.helper';
import { OpenConfiguredSessionDto } from './dto/attendance-configured-session.dto';

jest.mock('./attendance-class-ownership.helper', () => ({
  ...jest.requireActual('./attendance-class-ownership.helper'),
  resolveAuthorizedAttendanceClassOrganization: jest.fn(),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const COHORT = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const POLICY = '55555555-5555-4555-8555-555555555555';
const INTENT_AM = '66666666-6666-4666-8666-666666666666';
const INTENT_PM = '66666666-6666-4666-8666-000000000002';
const SESSION_AM = '77777777-7777-4777-8777-777777777777';
const SESSION_PM = '77777777-7777-4777-8777-000000000002';
const LEARNER_A = '88888888-8888-4888-8888-888888888888';
const LEARNER_B = '99999999-9999-4999-8999-999999999999';

type Row = {
  id: string;
  organization_id: string;
  cohort_id: string;
  session_date: Date;
  configured_session_id: string;
  policy_version_id: string;
  roster_version: number;
  status: string;
  opened_at: Date;
  open_intent_id: string | null;
};

const openDto = (overrides: Partial<OpenConfiguredSessionDto> = {}) =>
  Object.assign(new OpenConfiguredSessionDto(), {
    intent_id: INTENT_AM,
    cohort_id: COHORT,
    session_date: '2026-11-10',
    configured_session_id: 'morning',
    ...overrides,
  });

describe('FR-017 opening a configured session selects exactly one aggregate', () => {
  const rows: Row[] = [];
  const prisma = {
    attendance_sessions: {
      findFirst: jest.fn(),
      findFirstOrThrow: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    attendance_session_marks: {
      createMany: jest.fn(),
      findMany: jest.fn(),
      updateMany: jest.fn(),
    },
    attendance_policy_versions: { findFirst: jest.fn() },
    student_enrollments: { findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  let service: AttendanceConfiguredSessionService;

  /** A tiny in-memory table keyed exactly as the service queries it. */
  const matches = (row: Row, where: Record<string, unknown>) =>
    Object.entries(where).every(([key, value]) => {
      const actual = (row as unknown as Record<string, unknown>)[key];
      if (value instanceof Date && actual instanceof Date) {
        return value.getTime() === actual.getTime();
      }
      return actual === value || key === 'tenant_id';
    });

  beforeEach(async () => {
    jest.clearAllMocks();
    rows.length = 0;
    prisma.$transaction.mockImplementation(
      async (fn: (tx: typeof prisma) => unknown) => fn(prisma),
    );
    (
      resolveAuthorizedAttendanceClassOrganization as jest.Mock
    ).mockResolvedValue(ORG);
    prisma.attendance_policy_versions.findFirst.mockResolvedValue({
      id: POLICY,
      configuration: {
        sessions: [{ id: 'morning' }, { id: 'afternoon' }],
        statuses: ['PRESENT', 'ABSENT'],
      },
    });
    prisma.student_enrollments.findMany.mockResolvedValue([
      { student_id: LEARNER_B },
      { student_id: LEARNER_A },
    ]);
    prisma.attendance_sessions.findFirst.mockImplementation(
      async ({ where }: { where: Record<string, unknown> }) =>
        rows.find((r) => matches(r, where)) ?? null,
    );
    prisma.attendance_sessions.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => {
        const id = data.configured_session_id === 'morning' ? SESSION_AM : SESSION_PM;
        rows.push({
          id,
          organization_id: data.organization_id as string,
          cohort_id: data.cohort_id as string,
          session_date: data.session_date as Date,
          configured_session_id: data.configured_session_id as string,
          policy_version_id: data.policy_version_id as string,
          roster_version: 2,
          status: 'open',
          opened_at: new Date('2026-11-10T06:00:00Z'),
          open_intent_id: data.open_intent_id as string,
        });
        return { id };
      },
    );
    prisma.attendance_sessions.findFirstOrThrow.mockImplementation(
      async ({ where }: { where: { id: string } }) =>
        rows.find((r) => r.id === where.id),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceConfiguredSessionService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AttendanceConfiguredSessionService);
  });

  it('keeps two same-day configured sessions on one cohort distinct', async () => {
    const morning = await service.open(ACTOR, TENANT, [], openDto());
    const afternoon = await service.open(
      ACTOR,
      TENANT,
      [],
      openDto({ intent_id: INTENT_PM, configured_session_id: 'afternoon' }),
    );

    expect(morning.id).toBe(SESSION_AM);
    expect(afternoon.id).toBe(SESSION_PM);
    expect(morning.configured_session_id).toBe('morning');
    expect(afternoon.configured_session_id).toBe('afternoon');
    expect(prisma.attendance_sessions.create).toHaveBeenCalledTimes(2);
  });

  it('initializes every roster learner UNMARKED and keeps the roster and policy versions', async () => {
    const view = await service.open(ACTOR, TENANT, [], openDto());

    const marks = prisma.attendance_session_marks.createMany.mock.calls[0][0].data;
    expect(marks.map((m: { learner_id: string }) => m.learner_id)).toEqual([
      LEARNER_A,
      LEARNER_B,
    ]);
    expect(marks.every((m: { status: string }) => m.status === 'UNMARKED')).toBe(
      true,
    );
    expect(view.policy_version_id).toBe(POLICY);
    expect(view.roster_version).toBe(2);
    expect(view.status).toBe('open');
  });

  it('retries each session to its own aggregate with no second roster', async () => {
    await service.open(ACTOR, TENANT, [], openDto());
    await service.open(
      ACTOR,
      TENANT,
      [],
      openDto({ intent_id: INTENT_PM, configured_session_id: 'afternoon' }),
    );

    const retryAm = await service.open(ACTOR, TENANT, [], openDto());
    const retryPm = await service.open(
      ACTOR,
      TENANT,
      [],
      openDto({ intent_id: INTENT_PM, configured_session_id: 'afternoon' }),
    );

    expect(retryAm.id).toBe(SESSION_AM);
    expect(retryPm.id).toBe(SESSION_PM);
    expect(prisma.attendance_sessions.create).toHaveBeenCalledTimes(2);
    expect(prisma.attendance_session_marks.createMany).toHaveBeenCalledTimes(2);
  });

  it('returns the one existing aggregate for a duplicate open under a new intent, never overwriting it', async () => {
    await service.open(ACTOR, TENANT, [], openDto());

    const duplicate = await service.open(
      ACTOR,
      TENANT,
      [],
      openDto({ intent_id: '00000000-0000-4000-8000-000000000009' }),
    );

    expect(duplicate.id).toBe(SESSION_AM);
    expect(prisma.attendance_sessions.create).toHaveBeenCalledTimes(1);
    expect(prisma.attendance_sessions.update).not.toHaveBeenCalled();
    expect(prisma.attendance_session_marks.updateMany).not.toHaveBeenCalled();
  });

  it('refuses an intent reused for another session instead of selecting a different aggregate', async () => {
    await service.open(ACTOR, TENANT, [], openDto());

    await expect(
      service.open(
        ACTOR,
        TENANT,
        [],
        openDto({ configured_session_id: 'afternoon' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_INTENT_CONFLICT });
    expect(prisma.attendance_sessions.create).toHaveBeenCalledTimes(1);
  });

  it('refuses a session id the published policy does not configure', async () => {
    await expect(
      service.open(
        ACTOR,
        TENANT,
        [],
        openDto({ configured_session_id: 'evening' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_SESSION_NOT_CONFIGURED });
    expect(prisma.attendance_sessions.create).not.toHaveBeenCalled();
  });

  it('refuses an impossible local date before any read', async () => {
    await expect(
      service.open(ACTOR, TENANT, [], openDto({ session_date: '2026-02-30' })),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_DATE_INVALID });
    expect(resolveAuthorizedAttendanceClassOrganization).not.toHaveBeenCalled();
  });

  it('accepts only a local calendar date, never a timestamp with a zone, and never shifts the day', async () => {
    for (const session_date of ['2026-11-10T00:00:00Z', '2026-11-10+03:00', '10/11/2026']) {
      const errors = await validate(openDto({ session_date }));
      expect(errors.some((e) => e.property === 'session_date')).toBe(true);
    }

    await service.open(ACTOR, TENANT, [], openDto());
    const data = prisma.attendance_sessions.create.mock.calls[0][0].data;
    expect((data.session_date as Date).toISOString()).toBe(
      '2026-11-10T00:00:00.000Z',
    );
  });

  it('opens a different date as a different aggregate', async () => {
    await service.open(ACTOR, TENANT, [], openDto());
    prisma.attendance_sessions.create.mockImplementationOnce(async () => {
      rows.push({ ...rows[0], id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', session_date: new Date('2026-11-11T00:00:00Z'), open_intent_id: INTENT_PM });
      return { id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd' };
    });

    const nextDay = await service.open(
      ACTOR,
      TENANT,
      [],
      openDto({ intent_id: INTENT_PM, session_date: '2026-11-11' }),
    );

    expect(nextDay.id).not.toBe(SESSION_AM);
    expect(nextDay.session_date).toBe('2026-11-11');
  });

  it('refuses a teacher whose assignment was removed before any read or write', async () => {
    (
      resolveAuthorizedAttendanceClassOrganization as jest.Mock
    ).mockRejectedValueOnce(
      new ForbiddenException('Attendance class is outside your scope'),
    );

    await expect(
      service.open(ACTOR, TENANT, [], openDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.attendance_sessions.findFirst).not.toHaveBeenCalled();
    expect(prisma.attendance_sessions.create).not.toHaveBeenCalled();
  });

  it('scopes the natural-key lookup to tenant, school, cohort, date and configured session', async () => {
    await service.open(ACTOR, TENANT, [], openDto());

    expect(prisma.attendance_sessions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          cohort_id: COHORT,
          configured_session_id: 'morning',
          session_date: new Date('2026-11-10T00:00:00Z'),
        }),
      }),
    );
  });
});
