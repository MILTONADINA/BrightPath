// Row US-01.3 (BP-ATTENDANCE-BULK-001): an approved bulk status only after
// deliberate review. With bulk disabled (the only state an approved source
// allows today) a bulk present request never silently marks anyone, stale
// rosters stay typed conflicts, and the canonical commit path still needs one
// explicit mark per learner, so a "mark all present" cannot be smuggled in.
import { ErrorCode } from '../common/errors/error-codes';
import type { AuditService } from '../audit/audit.service';
import type { NotificationService } from '../notifications/notification.service';
import type { PrismaService } from '../prisma/prisma.service';
import { resolveAuthorizedAttendanceClassOrganization } from './attendance-class-ownership.helper';
import { createAttendanceMarkAuthorization } from './attendance-mark-authorization.helper';
import { AttendanceMarkService } from './attendance-mark.service';
import {
  ACTOR,
  LEARNER_A,
  ORG,
  SESSION,
  TENANT,
  commitDto,
  configuredPrismaMock,
  configuredServices,
  expectNoConfiguredWrite,
  sessionRow,
} from './attendance-capture.spec-helper';

jest.mock('./attendance-class-ownership.helper', () => ({
  ...jest.requireActual('./attendance-class-ownership.helper'),
  resolveAuthorizedAttendanceClassOrganization: jest.fn(),
}));

describe('US-01.3 approved-only bulk attendance', () => {
  let prisma: ReturnType<typeof configuredPrismaMock>;
  beforeEach(() => {
    jest.clearAllMocks();
    prisma = configuredPrismaMock();
    (
      resolveAuthorizedAttendanceClassOrganization as jest.Mock
    ).mockResolvedValue(ORG);
  });

  it('a bulk present request while disabled marks nobody and messages nobody', async () => {
    const writes = { attendance_records: { upsert: jest.fn() } };
    const notify = { notifyAbsence: jest.fn() };
    const service = new AttendanceMarkService(
      writes as unknown as PrismaService,
      notify as unknown as NotificationService,
      { log: jest.fn() } as unknown as AuditService,
    );
    await expect(
      service.markBulkAttendance(
        createAttendanceMarkAuthorization({
          userId: ACTOR,
          tenantId: TENANT,
          authorizedRoleRows: [{ role: 'teacher', organization_id: null }],
          organizationScope: { tenantWide: true, organizationIds: [] },
        }),
        'class-1',
        new Date('2026-11-10'),
        [LEARNER_A],
        'present',
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_BULK_MARKING_NOT_APPROVED,
    });
    expect(writes.attendance_records.upsert).not.toHaveBeenCalled();
    expect(notify.notifyAbsence).not.toHaveBeenCalled();
  });

  it('the canonical commit still needs one explicit mark per learner (no implied mark-all)', async () => {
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

  it('a stale roster with a bulk-derived aggregate is a typed conflict and never overwrites', async () => {
    prisma.attendance_sessions.findFirst.mockResolvedValue(
      sessionRow({ roster_version: 9 }),
    );
    const { commits } = configuredServices(prisma);
    await expect(
      commits.commit(ACTOR, TENANT, [], SESSION, commitDto()),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_ROSTER_CONFLICT });
    expectNoConfiguredWrite(prisma);
  });
});
