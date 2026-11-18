import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ExamClockProvenance } from './university-exam-clock.helper';
import type { ExamScheduleProvenance } from './university-exam-schedule.helper';
import { DEFAULT_EXAM_MODE } from './university-exam-mode.helper';
import {
  CreateExamRegistrationDto,
  CreateExamTimetableDto,
} from './dto/university-exams.dto';

const isUniqueConflict = (error: unknown): boolean =>
  (error as { code?: unknown })?.code === 'P2002';

/** Database-arbitrated registration create; the unique index closes TOCTOU. */
export async function createExamRegistration(
  prisma: PrismaService,
  tenantId: string,
  dto: CreateExamRegistrationDto,
  provenance: ExamClockProvenance & { period_version: number },
) {
  try {
    return await prisma.university_exam_registrations.create({
      data: {
        tenant_id: tenantId,
        exam_period_id: dto.exam_period_id,
        course_registration_id: dto.course_registration_id,
        student_id: dto.student_id ?? null,
        status: 'pending',
        registered_at: provenance.registered_instant,
        period_version: provenance.period_version,
        registered_instant: provenance.registered_instant,
        registered_local_time: provenance.registered_local_time,
        clock_timezone: provenance.clock_timezone,
        calendar_id: provenance.calendar_id,
        clock_source: provenance.clock_source,
      },
    });
  } catch (error) {
    if (isUniqueConflict(error)) {
      throw new ConflictException(
        'This course is already registered for the exam period',
      );
    }
    throw error;
  }
}

/**
 * Database-arbitrated timetable create. A racing retry reads and returns the
 * row that won the natural-key insert, preserving the endpoint's idempotency.
 */
export async function createExamTimetable(
  prisma: PrismaService,
  tenantId: string,
  dto: CreateExamTimetableDto,
  startTime: Date,
  endTime: Date,
  schedule: ExamScheduleProvenance,
) {
  try {
    return await prisma.university_exam_timetable.create({
      data: {
        tenant_id: tenantId,
        exam_period_id: dto.exam_period_id,
        course_offering_id: dto.course_offering_id,
        exam_venue_id: dto.exam_venue_id ?? null,
        component_id: dto.component_id ?? null,
        exam_mode: dto.exam_mode ?? DEFAULT_EXAM_MODE,
        exam_date: new Date(dto.exam_date),
        start_time: startTime,
        end_time: endTime,
        school_timezone: schedule.school_timezone,
        calendar_id: schedule.calendar_id,
        start_instant: schedule.start_instant,
        end_instant: schedule.end_instant,
      },
    });
  } catch (error) {
    if (!isUniqueConflict(error)) throw error;
    const winner = await prisma.university_exam_timetable.findFirst({
      where: {
        tenant_id: tenantId,
        exam_period_id: dto.exam_period_id,
        course_offering_id: dto.course_offering_id,
        component_id: dto.component_id ?? null,
      },
    });
    if (winner) return winner;
    throw error;
  }
}
