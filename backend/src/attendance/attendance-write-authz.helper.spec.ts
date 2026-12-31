import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { createAttendanceRecord } from './attendance-write-authz.helper';
import { captureGrantStore } from './attendance-capture-grant.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/**
 * R113-37 (completion): the tenant-calendar day guard was originally wired into
 * the BULK mark path only, leaving POST /attendance/records — the SINGLE-record
 * write — bounded by @IsReasonableDate alone. That validator was deliberately
 * widened to UTC-today + 1 so a UTC+ tenant's legitimate local "today" is no
 * longer 400'd (a 400 is not a connectivity error, so the Flutter client dropped
 * those marks instead of queueing them). The widening is only safe where the
 * exact tenant-calendar bound is enforced on the write path — so it has to be
 * enforced HERE too, not just on the bulk one.
 *
 * The two cases below are the two halves of that bound, and a single-day
 * off-by-one flips one into the other.
 */
describe('createAttendanceRecord — tenant-calendar day guard', () => {
  const prisma = staffedAt(
    {
      // FR-002: the caller holds the capture grant in the class's school.
      ...captureGrantStore([{ organizationId: 'org-1' }]),
      profiles: { findUnique: jest.fn() },
      tenants: { findUnique: jest.fn() },
      classes: { findFirst: jest.fn() },
      user_roles: { findMany: jest.fn() },
      staff: { findFirst: jest.fn() },
      class_sections: { findMany: jest.fn() },
      class_subjects: { findFirst: jest.fn() },
      attendance_records: { create: jest.fn() },
    },
    'org-1',
  );
  const svc = prisma as unknown as PrismaService;

  beforeEach(() => {
    // 22:00 UTC on the 20th is already 01:00 on the 21st in Nairobi (UTC+3):
    // the tenant's school day is 2026-03-21 while UTC-today is still 2026-03-20.
    jest.useFakeTimers().setSystemTime(new Date('2026-03-20T22:00:00Z'));
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    prisma.tenants.findUnique.mockResolvedValue({ timezone: 'Africa/Nairobi' });
    prisma.classes.findFirst.mockResolvedValue({
      id: 'class-1',
      class_teacher_id: null,
      organization_id: 'org-1',
    });
    // ...and teaches the class (a privileged row no longer bypasses this).
    prisma.class_subjects.findFirst.mockResolvedValue({ id: 'cs-1' });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
      { role: 'teacher', organization_id: null },
    ]);
    prisma.attendance_records.create.mockResolvedValue({ id: 'rec-1' });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  const create = (date: string, roles: string[] = ['admin']) =>
    createAttendanceRecord(
      svc,
      'admin-1',
      {
        class_id: 'class-1',
        date: date as unknown as Date,
        tenant_id: 'tenant-1',
      },
      roles,
    );

  it("accepts the tenant's local today even though it is TOMORROW in UTC", async () => {
    // Sanity-anchor the fixture: the submitted day really is ahead of UTC-today,
    // so this test is meaningless if the clock ever stops being faked.
    expect(new Date().toISOString().slice(0, 10)).toBe('2026-03-20');

    await expect(create('2026-03-21')).resolves.toEqual({ id: 'rec-1' });

    expect(prisma.attendance_records.create).toHaveBeenCalledTimes(1);
    const written = prisma.attendance_records.create.mock.calls[0][0].data;
    expect((written.date as Date).toISOString()).toBe(
      '2026-03-21T00:00:00.000Z',
    );
    // The TENANT's zone is what was consulted — not the (UTC) server's.
    expect(prisma.tenants.findUnique).toHaveBeenCalledWith({
      where: { id: 'tenant-1' },
      select: { timezone: true },
    });
  });

  it("rejects the day after the tenant's own today with the bulk path's 400", async () => {
    const error = await create('2026-03-22').catch((e: DomainException) => e);

    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.ATTENDANCE_DATE_INVALID,
    );
    expect((error as DomainException).getStatus()).toBe(400);
    expect((error as DomainException).message).toBe(
      'Attendance cannot be marked for a future date',
    );
    expect((error as DomainException).details).toEqual({
      date: '2026-03-22',
      tenantToday: '2026-03-21',
    });

    // The guard sits immediately after tenant resolution: the class is never
    // even looked up (assertClassInTenant / assertCanMarkClass both read
    // classes.findFirst), and no row is written.
    expect(prisma.classes.findFirst).not.toHaveBeenCalled();
    expect(prisma.attendance_records.create).not.toHaveBeenCalled();
  });

  // The tenant-day bound is a bound, not a role check: a privileged caller
  // cannot back-door a future record either.
  it('rejects a far-future day for a plain teacher as well', async () => {
    await expect(create('2026-04-30', ['teacher'])).rejects.toThrow(
      'Attendance cannot be marked for a future date',
    );
    expect(prisma.attendance_records.create).not.toHaveBeenCalled();
  });
});
