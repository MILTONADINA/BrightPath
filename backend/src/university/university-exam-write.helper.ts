import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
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
) {
  try {
    return await prisma.university_exam_registrations.create({
      data: {
        tenant_id: tenantId,
        exam_period_id: dto.exam_period_id,
        course_registration_id: dto.course_registration_id,
        student_id: dto.student_id ?? null,
        status: dto.status ?? 'registered',
        registered_at: new Date(),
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
) {
  try {
    return await prisma.university_exam_timetable.create({
      data: {
        tenant_id: tenantId,
        exam_period_id: dto.exam_period_id,
        course_offering_id: dto.course_offering_id,
        exam_venue_id: dto.exam_venue_id ?? null,
        exam_date: new Date(dto.exam_date),
        start_time: startTime,
        end_time: endTime,
      },
    });
  } catch (error) {
    if (!isUniqueConflict(error)) throw error;
    const winner = await prisma.university_exam_timetable.findFirst({
      where: {
        tenant_id: tenantId,
        exam_period_id: dto.exam_period_id,
        course_offering_id: dto.course_offering_id,
      },
    });
    if (winner) return winner;
    throw error;
  }
}
