/**
 * Build a 1970-epoch Date for a `HH:mm[:ss]` string, matching the
 * `@db.Time` columns on `university_exam_timetable`. Extracted from
 * UniversityExamsService to keep that file under the 200-line service limit.
 */
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * FR-003: a period is created as a non-active draft. Only draft (or the legacy
 * 'planned' value, also non-active) may be requested; any availability state
 * must come from the publication lifecycle.
 */
export function assertPeriodStatusOnCreate(status?: string): void {
  if (status === undefined || status === 'draft' || status === 'planned') {
    return;
  }
  throw new BadRequestException(
    'Exam periods are created as drafts; publish them to open registration',
  );
}

export function toExamTime(value: string): Date {
  const full = /^\d{2}:\d{2}$/.test(value) ? `${value}:00` : value;
  return new Date(`1970-01-01T${full}Z`);
}

/**
 * R86 business-logic guard: reject a negative-duration exam period. Throws
 * BadRequestException when `end_date` is before `start_date`.
 */
export function assertPeriodDates(startDate: string, endDate: string): void {
  if (new Date(endDate) < new Date(startDate)) {
    throw new BadRequestException('end_date must not be before start_date');
  }
}

/**
 * R86 business-logic guard: reject a negative-duration exam slot. Returns the
 * parsed [start, end] Date pair; throws BadRequestException when `end` is at or
 * before `start`.
 */
export function parseSlotTimes(start: string, end: string): [Date, Date] {
  const startTime = toExamTime(start);
  const endTime = toExamTime(end);
  if (endTime <= startTime) {
    throw new BadRequestException('end_time must be after start_time');
  }
  return [startTime, endTime];
}

/**
 * Parse the slot first (preserving the established invalid-time response), then
 * validate the client-supplied offering before any timetable lookup or write.
 * Service-role Prisma bypasses RLS and the FK targets a bare offering id.
 */
export async function examSlot(
  prisma: PrismaService,
  tenantId: string,
  dto: {
    exam_period_id: string;
    course_offering_id: string;
    start_time: string;
    end_time: string;
    component_id?: string;
  },
): Promise<[Date, Date]> {
  const times = parseSlotTimes(dto.start_time, dto.end_time);
  const offering = await prisma.course_offerings.findFirst({
    where: { id: dto.course_offering_id, tenant_id: tenantId },
    select: { id: true },
  });
  if (!offering) {
    throw new NotFoundException('Course offering not found for this tenant');
  }
  // FR-008: a component must belong to this tenant, period and offering.
  if (dto.component_id) {
    const component = await prisma.university_exam_components.findFirst({
      where: {
        id: dto.component_id,
        tenant_id: tenantId,
        exam_period_id: dto.exam_period_id,
        course_offering_id: dto.course_offering_id,
      },
      select: { id: true },
    });
    if (!component) {
      throw new NotFoundException('Exam component not found for this slot');
    }
  }
  return times;
}
