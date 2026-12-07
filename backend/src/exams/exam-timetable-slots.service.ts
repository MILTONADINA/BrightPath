import { Injectable, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  CreateExamSlotDto,
  ListExamSlotsQueryDto,
  UpdateExamSlotDto,
} from './dto/exam-timetable-slots.dto';
import { createExamSlotOnce } from './exam-slot-create.helper';
import * as slotTime from './exam-slot-time-guard';
import * as slotScope from './exam-slot-scope.helper';
import * as slotRefs from './exam-slot-refs.helper';
import { requireExamFilters } from './exams-filter-scope.helper';

/** TERM-scoped exam slots; tenant from JWT, school from the caller's role
 * scope (SEC-009), soft deletes. course_id carries a LIVE FK to
 * `courses(id)`, so FK checks + list enrichment must use courses. */
@Injectable()
export class ExamTimetableSlotsService {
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

  private static toTime(this: void, value: string): Date {
    const full = /^\d{2}:\d{2}$/.test(value) ? `${value}:00` : value;
    return new Date(`1970-01-01T${full}Z`);
  }

  async list(
    userId: string,
    query: ListExamSlotsQueryDto,
    scope: ActorOrganizationScope,
  ) {
    const tenantId = await this.resolveTenant(userId);
    await requireExamFilters(this.prisma, tenantId, scope, {
      termId: query.term_id,
    });
    const rows = await this.prisma.exam_timetable_slots.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        ...(query.term_id ? { term_id: query.term_id } : {}),
        ...slotScope.examSlotScopeWhere(scope),
      },
      orderBy: [{ exam_date: 'asc' }, { start_time: 'asc' }],
      take: 100,
    });
    const ids = [...new Set(rows.map((r) => r.course_id))].filter(
      (id): id is string => !!id,
    );
    const courses = ids.length
      ? await this.prisma.courses.findMany({
          // prisma-scan-allow-unbounded: bounded by in:ids (fills Course column).
          where: { id: { in: ids }, tenant_id: tenantId },
          select: { id: true, course_code: true, course_name: true },
        })
      : [];
    const byId = new Map(
      courses.map((c) => [c.id, { code: c.course_code, name: c.course_name }]),
    );
    // @db.Time reads come back as 1970-01-01 Dates; clients need "HH:mm".
    return rows.map((r) => ({
      ...r,
      start_time: r.start_time?.toISOString().slice(11, 16) ?? null,
      end_time: r.end_time?.toISOString().slice(11, 16) ?? null,
      courses: r.course_id ? (byId.get(r.course_id) ?? null) : null,
    }));
  }

  async create(
    userId: string,
    dto: CreateExamSlotDto,
    scope: ActorOrganizationScope,
    namedOrganizationIds: readonly string[],
  ) {
    const tenantId = await this.resolveTenant(userId);
    const organizationId = await slotScope.resolveSlotOrganizationId(
      this.prisma,
      tenantId,
      scope,
      namedOrganizationIds,
    );
    await slotRefs.assertSlotTerm(this.prisma, tenantId, dto.term_id);
    await slotRefs.assertSlotCourse(this.prisma, tenantId, dto.course_id);
    if (dto.invigilator_id) {
      await slotScope.requireSlotInvigilator(
        this.prisma,
        dto.invigilator_id,
        tenantId,
        organizationId,
        scope,
      );
    }

    const examDate = new Date(dto.exam_date);
    const startTime = ExamTimetableSlotsService.toTime(dto.start_time);
    const endTime = ExamTimetableSlotsService.toTime(dto.end_time);
    slotTime.assertSlotTimes(startTime, endTime);

    // Idempotency: dedup a byte-identical re-submit on the full natural key.
    return createExamSlotOnce(this.prisma, {
      tenantId,
      organizationId,
      termId: dto.term_id,
      courseId: dto.course_id,
      examDate,
      startTime,
      endTime,
      venue: dto.venue?.trim() ?? null,
      invigilatorId: dto.invigilator_id ?? null,
    });
  }

  async update(
    userId: string,
    slotId: string,
    dto: UpdateExamSlotDto,
    scope: ActorOrganizationScope,
  ) {
    const tenantId = await this.resolveTenant(userId);
    // Tenant+school-scope the slot before mutating (guards IDOR); pull stored
    // times so a partial PATCH can be merged + re-validated.
    const existing = await slotScope.requireScopedExamSlot(
      this.prisma,
      slotId,
      tenantId,
      scope,
    );
    if (dto.term_id) {
      await slotRefs.assertSlotTerm(this.prisma, tenantId, dto.term_id);
    }
    if (dto.course_id) {
      await slotRefs.assertSlotCourse(this.prisma, tenantId, dto.course_id);
    }
    if (dto.invigilator_id) {
      await slotScope.requireSlotInvigilator(
        this.prisma,
        dto.invigilator_id,
        tenantId,
        existing.organization_id,
        scope,
      );
    }

    const toTime = ExamTimetableSlotsService.toTime;
    const data: Prisma.exam_timetable_slotsUpdateInput = {};
    if (dto.term_id !== undefined) data.term_id = dto.term_id;
    if (dto.course_id !== undefined) data.course_id = dto.course_id;
    if (dto.exam_date !== undefined) data.exam_date = new Date(dto.exam_date);
    if (dto.start_time !== undefined) data.start_time = toTime(dto.start_time);
    if (dto.end_time !== undefined) data.end_time = toTime(dto.end_time);
    if (dto.venue !== undefined) data.venue = dto.venue?.trim() ?? null;
    if (dto.invigilator_id !== undefined) {
      data.invigilator_id = dto.invigilator_id ?? null;
    }

    // Re-run the create-path time invariant over the MERGED times.
    slotTime.assertSlotTimesForUpdate(existing, dto, toTime);
    return this.prisma.exam_timetable_slots.update({
      where: this.scopedSlotWhere(slotId, tenantId, scope),
      data,
    });
  }

  async remove(userId: string, slotId: string, scope: ActorOrganizationScope) {
    const tenantId = await this.resolveTenant(userId);
    await slotScope.requireScopedExamSlot(this.prisma, slotId, tenantId, scope);
    await this.prisma.exam_timetable_slots.update({
      where: this.scopedSlotWhere(slotId, tenantId, scope),
      data: { deleted_at: new Date() },
    });
    return { success: true };
  }

  /** The write repeats the read's tenant + school predicate. */
  private scopedSlotWhere(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope,
  ): Prisma.exam_timetable_slotsWhereUniqueInput {
    return {
      id,
      tenant_id: tenantId,
      deleted_at: null,
      AND: [slotScope.examSlotScopeWhere(scope)],
    };
  }
}
