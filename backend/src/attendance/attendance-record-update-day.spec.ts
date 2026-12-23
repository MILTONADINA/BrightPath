import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertAttendanceRecordUpdatable } from './attendance-record-authz.helper';
import { captureGrantStore } from './attendance-capture-grant.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/**
 * R120-1 / INV-VERIFY-013 — a fix addresses the CLASS, not the instance.
 *
 * R119 widened @IsReasonableDate from "UTC-today" to "UTC-today + 1 day" so a
 * UTC+ tenant's correct local today would stop being 400'd, and moved the real
 * bound to assertNotFutureTenantDay. It wired that guard into three of the four
 * attendance write paths. PATCH /attendance/records/:id was the fourth: it kept
 * the widened DTO bound and gained nothing in its place, so it began ACCEPTING a
 * school day that had not happened — a day it rejected BEFORE the widening, and
 * one the sibling POST on the same table still rejects.
 *
 * These two cases are the two halves of the bound; a single-day off-by-one flips
 * one into the other.
 */
describe('assertAttendanceRecordUpdatable — tenant-calendar day guard', () => {
  const prisma = staffedAt(
    {
      // FR-002: the caller holds the capture grant in the register's school.
      ...captureGrantStore([{ organizationId: 'org-1' }]),
      attendance_records: { findFirst: jest.fn() },
      tenants: { findUnique: jest.fn() },
      classes: { findFirst: jest.fn() },
      user_roles: { findMany: jest.fn() },
      staff: { findFirst: jest.fn() },
      class_sections: { findMany: jest.fn() },
      class_subjects: { findFirst: jest.fn() },
    },
    'org-1',
  );
  const svc = prisma as unknown as PrismaService;

  beforeEach(() => {
    // 22:00 UTC on the 20th is already 01:00 on the 21st in Nairobi (UTC+3):
    // the tenant's school day is 2026-03-21 while UTC-today is still 2026-03-20.
    jest.useFakeTimers().setSystemTime(new Date('2026-03-20T22:00:00Z'));
    prisma.attendance_records.findFirst.mockResolvedValue({
      id: 'rec-1',
      class_id: 'class-1',
      organization_id: 'org-1',
    });
    prisma.tenants.findUnique.mockResolvedValue({ timezone: 'Africa/Nairobi' });
    prisma.classes.findFirst.mockResolvedValue({
      class_teacher_id: null,
      organization_id: 'org-1',
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    // ...and teaches the class (a privileged row no longer bypasses this).
    prisma.class_subjects.findFirst.mockResolvedValue({ id: 'cs-1' });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  const update = (date?: string) =>
    assertAttendanceRecordUpdatable(
      svc,
      'rec-1',
      'tenant-1',
      date === undefined ? {} : { date },
      'admin-1',
      ['admin'],
    );

  it("accepts the tenant's local today even though it is TOMORROW in UTC", async () => {
    // Anchor the fixture: the submitted day really is ahead of UTC-today, so
    // this case is meaningless if the clock ever stops being faked.
    expect(new Date().toISOString().slice(0, 10)).toBe('2026-03-20');
    await expect(update('2026-03-21')).resolves.toBeUndefined();
  });

  it("rejects the day after the tenant's own today with the write paths' 400", async () => {
    await expect(update('2026-03-22')).rejects.toBeInstanceOf(DomainException);
    await update('2026-03-22').catch((error: DomainException) => {
      expect(error.code).toBe(ErrorCode.ATTENDANCE_DATE_INVALID);
      expect(error.getStatus()).toBe(400);
    });
  });

  it('still enforces mutability, and skips the day bound when no date is sent', async () => {
    // A stored day after the school's today: a bound applied to any day would
    // refuse this call.
    prisma.attendance_records.findFirst.mockResolvedValue({
      id: 'rec-1',
      class_id: 'class-1',
      organization_id: 'org-1',
      date: new Date('2026-04-01T00:00:00.000Z'),
    });
    await expect(update()).resolves.toBeUndefined();
    // Two calendar reads, both by the assignment check: the assignment end
    // (Feature 31 FR-002) and the employment end dates (FR-001). A day bound
    // would be a third.
    expect(prisma.tenants.findUnique).toHaveBeenCalledTimes(2);
    expect(prisma.tenants.findUnique).toHaveBeenCalledWith({
      where: { id: 'tenant-1' },
      select: { timezone: true },
    });

    // F-5: a missing register answers the no-grant refusal (403), not 404.
    prisma.attendance_records.findFirst.mockResolvedValueOnce(null);
    await expect(update('2026-03-21')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
