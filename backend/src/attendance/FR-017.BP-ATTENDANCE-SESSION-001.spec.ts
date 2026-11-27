import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { validate } from 'class-validator';
import { AttendanceConfiguredSessionService } from './attendance-configured-session.service';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { OpenConfiguredSessionDto } from './dto/attendance-configured-session.dto';

jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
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

describe('BP-ATTENDANCE-SESSION-001 FR-017 opening a session returns one configured aggregate for an authorized cohort, date and assignment', () => {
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
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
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
        const id =
          data.configured_session_id === 'morning' ? SESSION_AM : SESSION_PM;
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

  it('BP-ATTENDANCE-SESSION-001 FR-017: two same-day sessions stay distinct and each learner starts UNMARKED under its roster and policy versions', async () => {
    const morning = await service.open(ACTOR, TENANT, [], openDto());
    const afternoon = await service.open(
      ACTOR,
      TENANT,
      [],
      openDto({ intent_id: INTENT_PM, configured_session_id: 'afternoon' }),
    );
    expect(morning.id).not.toBe(afternoon.id);
    expect([morning.id, afternoon.id]).toEqual([SESSION_AM, SESSION_PM]);
    for (const call of prisma.attendance_session_marks.createMany.mock.calls) {
      const data = call[0].data as { learner_id: string; status: string }[];
      expect(data.map((m) => m.status)).toEqual(['UNMARKED', 'UNMARKED']);
    }
    expect(morning).toMatchObject({
      policy_version_id: POLICY,
      roster_version: 2,
    });
  });

  it('BP-ATTENDANCE-SESSION-001 FR-017: a duplicate open or an intent reused for another session never selects or overwrites another aggregate', async () => {
    await service.open(ACTOR, TENANT, [], openDto());
    const dup = await service.open(
      ACTOR,
      TENANT,
      [],
      openDto({ intent_id: '00000000-0000-4000-8000-000000000009' }),
    );
    expect(dup.id).toBe(SESSION_AM);
    await expect(
      service.open(
        ACTOR,
        TENANT,
        [],
        openDto({ configured_session_id: 'afternoon' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_INTENT_CONFLICT });
    expect(prisma.attendance_sessions.create).toHaveBeenCalledTimes(1);
    expect(prisma.attendance_sessions.update).not.toHaveBeenCalled();
    expect(prisma.attendance_session_marks.updateMany).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-SESSION-001 FR-017: a wrong date shape or unconfigured session is refused before any aggregate is written', async () => {
    await expect(
      service.open(ACTOR, TENANT, [], openDto({ session_date: '2026-02-30' })),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_DATE_INVALID });
    for (const session_date of ['2026-11-10T00:00:00Z', '10/11/2026']) {
      const errors = await validate(openDto({ session_date }));
      expect(errors.some((e) => e.property === 'session_date')).toBe(true);
    }
    await expect(
      service.open(
        ACTOR,
        TENANT,
        [],
        openDto({ configured_session_id: 'evening' }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_SESSION_NOT_CONFIGURED,
    });
    expect(prisma.attendance_sessions.create).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-SESSION-001 FR-017: a removed assignment is refused before any read and lookups are tenant and school scoped', async () => {
    (resolveGrantedAttendanceCohort as jest.Mock).mockRejectedValueOnce(
      new ForbiddenException('Attendance class is outside your scope'),
    );
    await expect(
      service.open(ACTOR, TENANT, [], openDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.attendance_sessions.findFirst).not.toHaveBeenCalled();
    await service.open(ACTOR, TENANT, [], openDto());
    expect(prisma.attendance_sessions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
        }),
      }),
    );
  });
});
