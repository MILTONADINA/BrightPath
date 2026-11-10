import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { examClockFor } from './university-exam-clock.helper';
import {
  CreateExamPeriodDto,
  CreateExamRegistrationDto,
  CreateExamTimetableDto,
  ListExamRegistrationsQueryDto,
} from './dto/university-exams.dto';
import {
  assertPeriodDates,
  assertPeriodStatusOnCreate,
  examSlot,
} from './university-exams.helpers';
import { assertExamVenueSchedulable } from './university-exam-venue-safety.helper';
import {
  assertExamModeApproved,
  DEFAULT_EXAM_MODE,
} from './university-exam-mode.helper';
import {
  assertRegistrationWindowOpen,
  assertWindowOrdered,
} from './university-exam-period-window.helper';
import {
  createExamRegistration,
  createExamTimetable,
} from './university-exam-write.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import {
  assertUniversityExamStudentScope,
  listUniversityExamRegistrations,
} from './university-exam-organization.helper';

/**
 * UniversityExamsService — tertiary exam periods, registrations and
 * timetable. Tenant is ALWAYS resolved from the caller JWT subject via
 * profiles, never trusted from the request body. Backs the portal
 * tertiary-exams.ts service.
 */
@Injectable()
export class UniversityExamsService {
  constructor(private readonly prisma: PrismaService) {}

  // ---- Periods ----
  /** List tertiary exam periods for the caller's tenant. */
  async listPeriods(
    context: UniversityAuthorizationContext,
    semesterId?: string,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;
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
  async listTimetable(
    context: UniversityAuthorizationContext,
    examPeriodId?: string,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;
    return this.prisma.university_exam_timetable.findMany({
      where: {
        tenant_id: tenantId,
        ...(examPeriodId ? { exam_period_id: examPeriodId } : {}),
      },
      orderBy: { exam_date: 'asc' },
      take: 500,
    });
  }

  async createPeriod(
    context: UniversityAuthorizationContext,
    dto: CreateExamPeriodDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;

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
    assertPeriodStatusOnCreate(dto.status);
    const windowOpens = dto.window_opens_at
      ? new Date(dto.window_opens_at)
      : null;
    const windowCloses = dto.window_closes_at
      ? new Date(dto.window_closes_at)
      : null;
    assertWindowOrdered(windowOpens, windowCloses);

    // FR-003: a period is created as a non-active draft; availability changes
    // only through publication (university-exam-period-lifecycle.service.ts).
    return this.prisma.university_exam_periods.create({
      data: {
        tenant_id: tenantId,
        semester_id: dto.semester_id,
        name: dto.name.trim(),
        start_date: new Date(dto.start_date),
        end_date: new Date(dto.end_date),
        status: 'draft',
        version: 1,
        window_opens_at: windowOpens,
        window_closes_at: windowCloses,
        window_start_inclusive: dto.window_start_inclusive ?? true,
        window_end_inclusive: dto.window_end_inclusive ?? false,
      },
    });
  }

  // ---- Registrations ----
  async listRegistrations(
    context: UniversityAuthorizationContext,
    query: ListExamRegistrationsQueryDto,
  ) {
    return listUniversityExamRegistrations(this.prisma, context, query);
  }

  async createRegistration(
    context: UniversityAuthorizationContext,
    dto: CreateExamRegistrationDto,
  ) {
    const { tenantId } = context;

    const period = await this.prisma.university_exam_periods.findFirst({
      where: { id: dto.exam_period_id, tenant_id: tenantId },
    });
    if (!period) {
      throw new NotFoundException('Exam period not found for this tenant');
    }
    // FR-003: only a published period inside its explicit window admits a
    // registration; a draft or superseded period denies.
    assertRegistrationWindowOpen(period, new Date());
    // FR-005: a registration made against a superseded period version is a
    // substituted aggregate and is refused, not silently re-bound.
    if (
      dto.expected_period_version !== undefined &&
      dto.expected_period_version !== period.version
    ) {
      throw new ConflictException(
        'Exam period version changed; re-read the period before registering',
      );
    }

    // Cross-tenant FK guard: the optional student_id is client-supplied and
    // Prisma bypasses RLS, so validate it belongs to the caller's tenant (404 on
    // miss) before stamping a registration row with our tenant_id. (No table
    // backs course_registration_id, so it cannot resolve a foreign-tenant join.)
    await assertUniversityExamStudentScope(
      this.prisma,
      context,
      dto.student_id,
    );

    const clock = await examClockFor(this.prisma, tenantId);
    return createExamRegistration(this.prisma, tenantId, dto, {
      ...clock,
      period_version: period.version,
    });
  }

  // ---- Timetable ----
  async createTimetableEntry(
    context: UniversityAuthorizationContext,
    dto: CreateExamTimetableDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;

    const period = await this.prisma.university_exam_periods.findFirst({
      where: { id: dto.exam_period_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!period) {
      throw new NotFoundException('Exam period not found for this tenant');
    }
    // FR-001: the slot's mode must be approved on its own; no other mode
    // (or the written default) substitutes for it.
    await assertExamModeApproved(
      this.prisma,
      tenantId,
      dto.exam_mode ?? DEFAULT_EXAM_MODE,
    );
    // R86 business-logic: reject a negative-duration slot (end at/before start).
    const [startTime, endTime] = await examSlot(this.prisma, tenantId, dto);
    // FR-009: the venue must be active, have capacity and hold current evidence
    // over this session's school-local interval (also covers tenant scope).
    await assertExamVenueSchedulable(this.prisma, tenantId, dto);

    return createExamTimetable(this.prisma, tenantId, dto, startTime, endTime);
  }
}
