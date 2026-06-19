import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertStudentInTenant } from '../counseling/counseling.helpers';
import {
  CreateExamPeriodDto,
  CreateExamRegistrationDto,
  CreateExamTimetableDto,
  ListExamRegistrationsQueryDto,
} from './dto/university-exams.dto';
import {
  assertExamVenueInTenant,
  assertPeriodDates,
  parseSlotTimes,
} from './university-exams.helpers';

/**
 * UniversityExamsService — tertiary exam periods, registrations and
 * timetable. Tenant is ALWAYS resolved from the caller JWT subject via
 * profiles, never trusted from the request body. Backs the portal
 * tertiary-exams.ts service.
 */
@Injectable()
export class UniversityExamsService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new BadRequestException('No tenant resolved for caller');
    }
    return profile.tenant_id;
  }

  // ---- Periods ----
  /** List tertiary exam periods for the caller's tenant. */
  async listPeriods(userId: string, semesterId?: string) {
    const tenantId = await this.resolveTenant(userId);
    return this.prisma.university_exam_periods.findMany({
      where: {
        tenant_id: tenantId,
        ...(semesterId ? { semester_id: semesterId } : {}),
      },
      orderBy: { created_at: 'desc' },
      take: 200,
    });
  }

  /** List tertiary exam timetable entries for the caller's tenant. */
  async listTimetable(userId: string, examPeriodId?: string) {
    const tenantId = await this.resolveTenant(userId);
    return this.prisma.university_exam_timetable.findMany({
      where: {
        tenant_id: tenantId,
        ...(examPeriodId ? { exam_period_id: examPeriodId } : {}),
      },
      orderBy: { exam_date: 'asc' },
      take: 500,
    });
  }

  async createPeriod(userId: string, dto: CreateExamPeriodDto) {
    const tenantId = await this.resolveTenant(userId);

    // The semester must belong to the caller's tenant (guards IDOR).
    const semester = await this.prisma.semesters.findFirst({
      where: { id: dto.semester_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!semester) {
      throw new NotFoundException('Semester not found for this tenant');
    }

    // R86 business-logic: reject a negative-duration period (end before start).
    assertPeriodDates(dto.start_date, dto.end_date);

    return this.prisma.university_exam_periods.create({
      data: {
        tenant_id: tenantId,
        semester_id: dto.semester_id,
        name: dto.name.trim(),
        start_date: new Date(dto.start_date),
        end_date: new Date(dto.end_date),
        status: dto.status ?? 'planned',
      },
    });
  }

  // ---- Registrations ----
  async listRegistrations(
    userId: string,
    query: ListExamRegistrationsQueryDto,
  ) {
    const tenantId = await this.resolveTenant(userId);
    return this.prisma.university_exam_registrations.findMany({
      where: {
        tenant_id: tenantId,
        ...(query.examPeriodId ? { exam_period_id: query.examPeriodId } : {}),
        ...(query.studentId ? { student_id: query.studentId } : {}),
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async createRegistration(userId: string, dto: CreateExamRegistrationDto) {
    const tenantId = await this.resolveTenant(userId);

    const period = await this.prisma.university_exam_periods.findFirst({
      where: { id: dto.exam_period_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!period) {
      throw new NotFoundException('Exam period not found for this tenant');
    }

    // Cross-tenant FK guard: the optional student_id is client-supplied and
    // Prisma bypasses RLS, so validate it belongs to the caller's tenant (404 on
    // miss) before stamping a registration row with our tenant_id. (No table
    // backs course_registration_id, so it cannot resolve a foreign-tenant join.)
    if (dto.student_id) {
      await assertStudentInTenant(this.prisma, tenantId, dto.student_id);
    }

    // unique(exam_period_id, course_registration_id) — block duplicate.
    const existing = await this.prisma.university_exam_registrations.findFirst({
      where: {
        tenant_id: tenantId,
        exam_period_id: dto.exam_period_id,
        course_registration_id: dto.course_registration_id,
      },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(
        'This course is already registered for the exam period',
      );
    }

    return this.prisma.university_exam_registrations.create({
      data: {
        tenant_id: tenantId,
        exam_period_id: dto.exam_period_id,
        course_registration_id: dto.course_registration_id,
        student_id: dto.student_id ?? null,
        status: dto.status ?? 'registered',
        registered_at: new Date(),
      },
    });
  }

  // ---- Timetable ----
  async createTimetableEntry(userId: string, dto: CreateExamTimetableDto) {
    const tenantId = await this.resolveTenant(userId);

    const period = await this.prisma.university_exam_periods.findFirst({
      where: { id: dto.exam_period_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!period) {
      throw new NotFoundException('Exam period not found for this tenant');
    }
    await assertExamVenueInTenant(this.prisma, tenantId, dto.exam_venue_id);

    // R86 business-logic: reject a negative-duration slot (end at/before start).
    const [startTime, endTime] = parseSlotTimes(dto.start_time, dto.end_time);

    // R86 idempotency: dedup on the natural key (tenant, exam period, course
    // offering) so a retry returns the existing row instead of a duplicate.
    // Durable backstop: partial unique index proposed in
    // docs/audit/proposed-migrations/r86_assignment_unique_indexes.sql.
    const existing = await this.prisma.university_exam_timetable.findFirst({
      where: {
        tenant_id: tenantId,
        exam_period_id: dto.exam_period_id,
        course_offering_id: dto.course_offering_id,
      },
    });
    if (existing) return existing;

    return this.prisma.university_exam_timetable.create({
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
  }
}
