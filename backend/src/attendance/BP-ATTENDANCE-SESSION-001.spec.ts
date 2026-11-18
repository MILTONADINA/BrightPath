// Row BP-ATTENDANCE-SESSION-001 (FR-017, US-31.2).
// Guards asserted: tenant AND school predicate on every read/write, no default-present
// (every learner starts UNMARKED), intent replay returns one aggregate, duplicate
// day/session never overwrites, unconfigured policy refuses, pagination is bounded.
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AttendanceConfiguredSessionService } from './attendance-configured-session.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { resolveAttendanceScope } from './attendance-organization-scope.helper';
import { assertAttendanceClassReadable } from './attendance-read-scope.helper';
import {
  ConfiguredSessionsQueryDto,
  OpenConfiguredSessionDto,
} from './dto/attendance-configured-session.dto';

jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));
jest.mock('./attendance-organization-scope.helper', () => ({
  ...jest.requireActual('./attendance-organization-scope.helper'),
  resolveAttendanceScope: jest.fn(),
}));
jest.mock('./attendance-read-scope.helper', () => ({
  ...jest.requireActual('./attendance-read-scope.helper'),
  assertAttendanceClassReadable: jest.fn(),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const COHORT = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const POLICY = '55555555-5555-4555-8555-555555555555';
const INTENT = '66666666-6666-4666-8666-666666666666';
const SESSION = '77777777-7777-4777-8777-777777777777';
/** OWNER-GRANT-001: a current projection grant at the session school. */
const SCHOOL_GRANTS = {
  grants: [
    { organizationId: ORG, role: 'teacher' as const, capability: 'BP-ATTENDANCE-PROJECTION-001' as const },
  ],
};
const LEARNER_A = '88888888-8888-4888-8888-888888888888';
const LEARNER_B = '99999999-9999-4999-8999-999999999999';

const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });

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
  open_intent_id: INTENT,
  ...overrides,
});

const openDto = (overrides: Partial<OpenConfiguredSessionDto> = {}) =>
  Object.assign(new OpenConfiguredSessionDto(), {
    intent_id: INTENT,
    cohort_id: COHORT,
    session_date: '2026-11-10',
    configured_session_id: 'morning',
    ...overrides,
  });

describe('BP-ATTENDANCE-SESSION-001 configured attendance sessions', () => {
  let service: AttendanceConfiguredSessionService;
  const prisma = {
    attendance_sessions: {
      findFirst: jest.fn(),
      findFirstOrThrow: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
    },
    attendance_session_marks: {
      createMany: jest.fn(),
      findMany: jest.fn(),
    },
    attendance_policy_versions: { findFirst: jest.fn() },
    student_enrollments: { findMany: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(
      async (fn: (tx: typeof prisma) => unknown) => fn(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceConfiguredSessionService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AttendanceConfiguredSessionService);
    (
      resolveGrantedAttendanceCohort as jest.Mock
    ).mockResolvedValue(ORG);
    (resolveAttendanceScope as jest.Mock).mockResolvedValue({
      tenantId: TENANT,
      organizationId: ORG,
    });
    (assertAttendanceClassReadable as jest.Mock).mockResolvedValue(undefined);
    prisma.attendance_sessions.findFirst.mockResolvedValue(null);
    prisma.attendance_policy_versions.findFirst.mockResolvedValue({
      id: POLICY,
      configuration: { sessions: [{ id: 'morning' }], statuses: ['PRESENT'] },
    });
    prisma.student_enrollments.findMany.mockResolvedValue([
      { student_id: LEARNER_A },
      { student_id: LEARNER_B },
      { student_id: LEARNER_A },
    ]);
    prisma.attendance_sessions.create.mockResolvedValue({ id: SESSION });
    prisma.attendance_sessions.findFirstOrThrow.mockResolvedValue(
      sessionRow({ roster_version: 3 }),
    );
  });

  it('opens one aggregate, starts every learner UNMARKED and stamps the policy version', async () => {
    const view = await service.open(ACTOR, TENANT, [], openDto());

    expect(prisma.attendance_sessions.create).toHaveBeenCalledTimes(1);
    const created = prisma.attendance_sessions.create.mock.calls[0][0].data;
    expect(created).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      cohort_id: COHORT,
      configured_session_id: 'morning',
      policy_version_id: POLICY,
      opened_by: ACTOR,
      open_intent_id: INTENT,
    });
    const marks =
      prisma.attendance_session_marks.createMany.mock.calls[0][0].data;
    expect(marks).toHaveLength(2);
    expect(
      marks.every((m: { status: string }) => m.status === 'UNMARKED'),
    ).toBe(true);
    expect(view.policy_version_id).toBe(POLICY);
    expect(view.roster_version).toBe(3);
  });

  it('applies tenant AND school predicates to the intent lookup', async () => {
    await service.open(ACTOR, TENANT, [], openDto());

    expect(prisma.attendance_sessions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          open_intent_id: INTENT,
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
  });

  it('replays the same intent as the same aggregate with no second effect', async () => {
    prisma.attendance_sessions.findFirst.mockResolvedValueOnce(sessionRow());

    const view = await service.open(ACTOR, TENANT, [], openDto());

    expect(view.id).toBe(SESSION);
    expect(prisma.attendance_sessions.create).not.toHaveBeenCalled();
    expect(prisma.attendance_session_marks.createMany).not.toHaveBeenCalled();
  });

  it('refuses an intent reused for a different session with ATTENDANCE_INTENT_CONFLICT', async () => {
    prisma.attendance_sessions.findFirst.mockResolvedValueOnce(
      sessionRow({ session_date: new Date('2026-11-09T00:00:00Z') }),
    );

    await expect(
      service.open(ACTOR, TENANT, [], openDto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_INTENT_CONFLICT,
    });
    expect(prisma.attendance_sessions.create).not.toHaveBeenCalled();
  });

  it('returns the one existing aggregate for a same-day same-session open and never overwrites it', async () => {
    prisma.attendance_sessions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(sessionRow({ open_intent_id: null }));

    const view = await service.open(
      ACTOR,
      TENANT,
      [],
      openDto({ intent_id: '00000000-0000-4000-8000-000000000001' }),
    );

    expect(view.id).toBe(SESSION);
    expect(prisma.attendance_sessions.create).not.toHaveBeenCalled();
  });

  it('refuses with ATTENDANCE_POLICY_NOT_CONFIGURED when no published policy exists (no default policy)', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.open(ACTOR, TENANT, [], openDto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_POLICY_NOT_CONFIGURED,
    });
    expect(prisma.attendance_sessions.create).not.toHaveBeenCalled();
  });

  it('refuses a configured session id the published policy does not configure', async () => {
    await expect(
      service.open(
        ACTOR,
        TENANT,
        [],
        openDto({ configured_session_id: 'evening' }),
      ),
    ).rejects.toBeInstanceOf(DomainException);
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

  it('refuses a cohort outside the caller scope before any read or write', async () => {
    // OWNER-GRANT-001 seam: an unassigned or ungranted cohort is refused (throws).
    (
      resolveGrantedAttendanceCohort as jest.Mock
    ).mockRejectedValueOnce(new ForbiddenException('Attendance class is outside your scope'));

    await expect(
      service.open(ACTOR, TENANT, [], openDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.attendance_sessions.findFirst).not.toHaveBeenCalled();
    expect(prisma.attendance_sessions.create).not.toHaveBeenCalled();
  });

  it('turns a lost race on the same intent into the one committed aggregate', async () => {
    prisma.attendance_sessions.create.mockRejectedValueOnce(uniqueViolation());
    prisma.attendance_sessions.findFirst
      .mockResolvedValueOnce(null) // intent lookup before the write
      .mockResolvedValueOnce(null) // natural-key lookup before the write
      .mockResolvedValueOnce(sessionRow()); // winner found by intent after the race

    const view = await service.open(ACTOR, TENANT, [], openDto());

    expect(view.id).toBe(SESSION);
  });

  it('lists a cohort with tenant and school predicates and a bounded probe of limit+1', async () => {
    prisma.attendance_sessions.findMany.mockResolvedValueOnce([sessionRow()]);

    const page = await service.list(
      ACTOR,
      TENANT,
      SCHOOL_GRANTS,
      {
        cohort_id: COHORT,
        limit: 20,
      } as ConfiguredSessionsQueryDto,
    );

    expect(prisma.attendance_sessions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          cohort_id: COHORT,
        }),
        take: 21,
      }),
    );
    expect(page.meta).toEqual({ limit: 20, hasMore: false, nextCursor: null });
  });

  it('refuses a session outside the caller school as not found', async () => {
    prisma.attendance_sessions.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.get(
        ACTOR,
        TENANT,
        SCHOOL_GRANTS,
        SESSION,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_SESSION_NOT_FOUND,
    });
    expect(prisma.attendance_sessions.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: SESSION,
          tenant_id: TENANT,
          organization_id: { in: [ORG] },
        }),
      }),
    );
  });

  it('rejects a list page size above 100 at the DTO boundary', async () => {
    const query = plainToInstance(ConfiguredSessionsQueryDto, {
      cohort_id: COHORT,
      limit: 101,
    });
    const errors = await validate(query);

    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });
});
