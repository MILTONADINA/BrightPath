import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateExamTimetableDto } from './dto/university-exams.dto';
import { examSlot } from './university-exams.helpers';
import { assertExamVenueSchedulable } from './university-exam-venue-safety.helper';
import {
  assertExamModeApproved,
  DEFAULT_EXAM_MODE,
} from './university-exam-mode.helper';
import { buildExamSchedule } from './university-exam-schedule.helper';
import { createExamTimetable } from './university-exam-write.helper';

/**
 * Draft a tertiary timetable slot. Every refusal happens before the write: the
 * period must belong to the tenant, the slot's mode must be approved (FR-001),
 * the interval and offering must be valid (FR-008), the canonical schedule must
 * fit the period and academic scope (FR-007), and the venue must be safe (FR-009).
 */
export async function createTimetableSlot(
  prisma: PrismaService,
  tenantId: string,
  dto: CreateExamTimetableDto,
) {
  const period = await prisma.university_exam_periods.findFirst({
    where: { id: dto.exam_period_id, tenant_id: tenantId },
    select: { id: true, semester_id: true, start_date: true, end_date: true },
  });
  if (!period) {
    throw new NotFoundException('Exam period not found for this tenant');
  }
  await assertExamModeApproved(
    prisma,
    tenantId,
    dto.exam_mode ?? DEFAULT_EXAM_MODE,
  );
  const [startTime, endTime] = await examSlot(prisma, tenantId, dto);
  const schedule = await buildExamSchedule(prisma, tenantId, dto, period);
  await assertExamVenueSchedulable(prisma, tenantId, dto);
  return createExamTimetable(
    prisma,
    tenantId,
    dto,
    startTime,
    endTime,
    schedule,
  );
}
