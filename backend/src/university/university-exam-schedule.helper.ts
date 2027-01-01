import { findSemester, institutionCalendar } from './school-semester.helper';
/**
 * FR-007 exam schedule provenance. A tertiary slot is scheduled against its
 * exact course offering, inside its exam period, with an authoritative
 * school-local interval converted to canonical instants in the tenant timezone
 * and the exam calendar version. Display codes and free text grant nothing.
 */
import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { EXAM_CALENDAR_ID } from './university-exam-clock.helper';
import { localWallTimeToInstant } from './university-exam-venue-safety.helper';

export interface ExamSchedulePeriod {
  semester_id: string | null;
  start_date: Date | null;
  end_date: Date | null;
}

export interface ExamScheduleProvenance {
  school_timezone: string;
  calendar_id: string;
  start_instant: Date;
  end_instant: Date;
}

export interface ExamScheduleSlot {
  course_offering_id: string;
  exam_date: string;
  start_time: string;
  end_time: string;
}

/** Tenant school timezone (tenant-scoped); absent tenant is not found. */
export async function tenantTimezone(
  prisma: Prisma.TransactionClient,
  tenantId: string,
): Promise<string> {
  const tenant = await prisma.tenants.findFirst({
    where: { id: tenantId },
    select: { timezone: true },
  });
  if (!tenant) throw new NotFoundException('Tenant not found');
  return tenant.timezone;
}

/** Date-only comparison on the `@db.Date` period boundaries (YYYY-MM-DD). */
function assertDateInPeriod(period: ExamSchedulePeriod, examDate: string) {
  const day = examDate.slice(0, 10);
  const starts = period.start_date?.toISOString().slice(0, 10);
  const ends = period.end_date?.toISOString().slice(0, 10);
  if ((starts && day < starts) || (ends && day > ends)) {
    throw new BadRequestException(
      'Exam date falls outside the exam period dates',
    );
  }
}

/**
 * The offering must sit in the period's academic scope: same academic year and
 * semester number. A period without a semester has no scope to compare, so the
 * check applies only once a semester is attached (open question).
 */
async function assertOfferingInPeriodScope(
  prisma: PrismaService,
  tenantId: string,
  period: ExamSchedulePeriod,
  offeringId: string,
): Promise<void> {
  if (!period.semester_id) return;
  const [semester, offering] = await Promise.all([
    findSemester(prisma, tenantId, institutionCalendar, {
      id: period.semester_id,
    }),
    prisma.course_offerings.findFirst({
      where: { id: offeringId, tenant_id: tenantId },
      select: { academic_year_id: true, semester: true },
    }),
  ]);
  if (!semester) {
    throw new NotFoundException('Semester not found for this tenant');
  }
  if (
    !offering ||
    offering.academic_year_id !== semester.academic_year_id ||
    offering.semester !== semester.semester_number
  ) {
    throw new BadRequestException(
      'Course offering is outside the exam period academic scope',
    );
  }
}

/**
 * Build the canonical schedule for a draft slot. Refuses an interval that does
 * not end after it starts (in canonical instants), a date outside the period,
 * and an offering outside the period's academic scope — all before any write.
 */
export async function buildExamSchedule(
  prisma: PrismaService,
  tenantId: string,
  slot: ExamScheduleSlot,
  period: ExamSchedulePeriod,
): Promise<ExamScheduleProvenance> {
  const timezone = await tenantTimezone(prisma, tenantId);
  const start = localWallTimeToInstant(
    slot.exam_date,
    slot.start_time,
    timezone,
  );
  const end = localWallTimeToInstant(slot.exam_date, slot.end_time, timezone);
  if (end.getTime() <= start.getTime()) {
    throw new BadRequestException(
      'Scheduled interval must end after it starts',
    );
  }
  assertDateInPeriod(period, slot.exam_date);
  await assertOfferingInPeriodScope(
    prisma,
    tenantId,
    period,
    slot.course_offering_id,
  );
  return {
    school_timezone: timezone,
    calendar_id: EXAM_CALENDAR_ID,
    start_instant: start,
    end_instant: end,
  };
}
