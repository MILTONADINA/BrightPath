// Row FR-002 (BP-ATTENDANCE-CAPTURE-001): deliberate per-learner capture.
// Asserts: every roster learner initializes UNMARKED; UNMARKED is never a
// committable mark; an incomplete commit and a stale roster are refused with
// typed codes and no write; missing marks never count as absence; selecting
// absent sends no guardian notice (no approved source, LB-08).
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ErrorCode } from '../common/errors/error-codes';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notifications/notification.service';
import { PrismaService } from '../prisma/prisma.service';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { commitBulkAttendance } from './attendance-mark-transaction.helper';
import { AttendanceMarkService } from './attendance-mark.service';
import { createAttendanceMarkAuthorization } from './attendance-mark-authorization.helper';
import * as bulkPolicy from './attendance-bulk-policy.helper';
import { isAttendanceGuardianAbsenceNoticeApproved } from './attendance-guardian-notice-policy.helper';
import {
  countAttendanceEntries,
  projectAttendanceRate,
} from './attendance-projection-counts.helper';
import { CommitConfiguredSessionDto } from './dto/attendance-configured-commit.dto';
import {
  ACTOR,
  INTENT,
  LEARNER_A,
  LEARNER_B,
  ORG,
  SESSION,
  TENANT,
  commitDto,
  configuredPrismaMock,
  configuredServices,
  expectNoConfiguredWrite,
  openDto,
  sessionRow,
} from './attendance-capture.spec-helper';

jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));
// The legacy bulk mark path (AttendanceMarkService) keeps its own class seam.
jest.mock('./attendance-class-ownership.helper', () => ({
  ...jest.requireActual('./attendance-class-ownership.helper'),
  resolveAttendanceClassOrganizationFromSnapshot: jest
    .fn()
    .mockResolvedValue('22222222-2222-4222-8222-222222222222'),
}));
jest.mock('./attendance-tenant-day.helper', () => ({
  ...jest.requireActual('./attendance-tenant-day.helper'),
  assertNotFutureTenantDay: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./attendance-mark-transaction.helper', () => ({
  commitBulkAttendance: jest.fn(),
}));

describe('FR-002 attendance capture', () => {
  let prisma: ReturnType<typeof configuredPrismaMock>;
  beforeEach(() => {
    jest.clearAllMocks();
    prisma = configuredPrismaMock();
    (
      resolveGrantedAttendanceCohort as jest.Mock
    ).mockResolvedValue(ORG);
  });

  it('initializes every roster learner UNMARKED, never present', async () => {
    const { sessions } = configuredServices(prisma);
    await sessions.open(ACTOR, TENANT, [], openDto());
    const rows = prisma.attendance_session_marks.createMany.mock.calls[0][0]
      .data as { learner_id: string; status: string }[];
    expect(rows.map((r) => r.learner_id).sort()).toEqual(
      [LEARNER_A, LEARNER_B].sort(),
    );
    expect(rows.every((r) => r.status === 'UNMARKED')).toBe(true);
  });

  it('rejects UNMARKED as a committable mark at the DTO boundary', async () => {
    const dto = plainToInstance(CommitConfiguredSessionDto, {
      intent_id: INTENT,
      base_roster_version: 3,
      policy_version_id: '55555555-5555-4555-8555-555555555555',
      marks: [{ learner_id: LEARNER_A, status: 'UNMARKED' }],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('refuses an incomplete commit with ATTENDANCE_COMMIT_INCOMPLETE and writes nothing', async () => {
    prisma.attendance_sessions.findFirst.mockResolvedValue(sessionRow());
    const { commits } = configuredServices(prisma);
    await expect(
      commits.commit(
        ACTOR,
        TENANT,
        [],
        SESSION,
        commitDto({ marks: [{ learner_id: LEARNER_A, status: 'PRESENT' }] }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE });
    expectNoConfiguredWrite(prisma);
  });

  it('refuses a stale roster with ATTENDANCE_ROSTER_CONFLICT before reading the roster or writing', async () => {
    prisma.attendance_sessions.findFirst.mockResolvedValue(
      sessionRow({ roster_version: 4 }),
    );
    const { commits } = configuredServices(prisma);
    await expect(
      commits.commit(ACTOR, TENANT, [], SESSION, commitDto()),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_ROSTER_CONFLICT });
    expect(prisma.attendance_session_marks.findMany).not.toHaveBeenCalled();
    expectNoConfiguredWrite(prisma);
  });

  it('excludes UNMARKED entries from the projection denominator and never counts them absent', () => {
    const projection = projectAttendanceRate(
      countAttendanceEntries([
        { status: 'present', _count: { status: 3 } },
        { status: null, _count: { status: 5 } },
      ]),
    );
    expect(projection.absent).toBe(0);
    expect(projection.denominator).toBe(3);
    expect(projection.exclusions).toBe(5);
    expect(projection.exclusionBasis).toBe('UNMARKED');
  });

  describe('guardian absence notice', () => {
    const notifications = { notifyAbsence: jest.fn() };
    const audit = { log: jest.fn() };
    const markPrisma = { student_guardians: { findMany: jest.fn() } };
    let bulkSpy: jest.SpyInstance;
    beforeEach(() => {
      bulkSpy = jest
        .spyOn(bulkPolicy, 'isAttendanceBulkMarkingApproved')
        .mockReturnValue(true);
      (commitBulkAttendance as jest.Mock).mockResolvedValue({
        record: { id: 'record-1' },
        results: [{ student_id: LEARNER_A, status: 'absent' }],
        newlyAbsentStudentIds: [LEARNER_A],
      });
    });
    afterEach(() => bulkSpy.mockRestore());

    it('has no approved source, so it is denied by default', () => {
      expect(isAttendanceGuardianAbsenceNoticeApproved()).toBe(false);
    });

    it('sends no guardian message when a learner is marked absent', async () => {
      const service = new AttendanceMarkService(
        markPrisma as unknown as PrismaService,
        notifications as unknown as NotificationService,
        audit as unknown as AuditService,
      );
      await service.markBulkAttendance(
        createAttendanceMarkAuthorization({
          userId: ACTOR,
          tenantId: TENANT,
          authorizedRoleRows: [{ role: 'teacher', organization_id: null }],
          organizationScope: { tenantWide: true, organizationIds: [] },
        }),
        'class-1',
        new Date('2026-11-10'),
        [LEARNER_A],
        'absent',
      );
      await new Promise((resolve) => setImmediate(resolve));
      expect(markPrisma.student_guardians.findMany).not.toHaveBeenCalled();
      expect(notifications.notifyAbsence).not.toHaveBeenCalled();
    });
  });
});
