import { Injectable, BadRequestException } from '@nestjs/common';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  examSessionScopeWhere,
  requireScopedExamSession,
} from './exams-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  assignInvigilatorForTenant,
  getInvigilatorAssignmentsForEntry,
  getStaffScheduleForTenant,
} from './exams-invigilation.helper';
import {
  CreateExamSessionDto,
  CreateExamTimetableEntryDto,
} from './dto/exams.dto';
import {
  createExamSessionForTenant,
  createExamTimetableEntryForTenant,
} from './exams-create.helper';
import { fetchExamTimetable } from './exams-learner-visibility.helper';
import { assertSessionRefsInTenant } from './exam-tenant-guard';
import { fetchExamSessionStatistics } from './exams-session-statistics.helper';

@Injectable()
export class ExamsSessionsService {
  constructor(private prisma: PrismaService) {}

  createSession(dto: CreateExamSessionDto, tenantId: string, userId: string) {
    // FK guards, org-stamp and the explicit allowlist live in the helper to keep
    // this service under the backend god-file line limit (R12-03).
    return createExamSessionForTenant(this.prisma, dto, tenantId, userId);
  }

  async findAllSessions(
    tenantId: string,
    scope: ActorOrganizationScope,
    academicYearId?: string,
  ) {
    const where: Prisma.exam_sessionsWhereInput = {
      tenant_id: tenantId,
      ...examSessionScopeWhere(scope),
    };
    if (academicYearId) {
      await assertSessionRefsInTenant(this.prisma, tenantId, {
        academic_year_id: academicYearId,
      });
      where.academic_year_id = academicYearId;
    }
    const sessions = await this.prisma.exam_sessions.findMany({
      where,
      take: 100,
      orderBy: { start_date: 'desc' },
      include: { _count: { select: { exam_timetable_entries: true } } },
    });
    return sessions.map((s) => ({
      ...s,
      exam_timetable_entries: { count: s._count.exam_timetable_entries },
    }));
  }

  async findOneSession(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope,
  ) {
    return requireScopedExamSession(this.prisma, id, tenantId, scope);
  }

  async updateSession(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    data: Prisma.exam_sessionsUncheckedUpdateInput,
  ) {
    const existing = await requireScopedExamSession(
      this.prisma,
      id,
      tenantId,
      scope,
    );
    // Re-run the create-path date invariant (exams-create.helper:39) over the
    // MERGED dates: a bare update admitted an end_date before start_date that
    // create() rejects. The patch fields are optional, so fall back to the
    // existing row's value for whichever date the PATCH omits.
    const start =
      data.start_date === undefined
        ? existing.start_date
        : new Date(data.start_date as string);
    const end =
      data.end_date === undefined
        ? existing.end_date
        : new Date(data.end_date as string);
    if (start && end && new Date(end) < new Date(start)) {
      throw new BadRequestException('end_date must not be before start_date');
    }
    // The @db.Date columns reject a bare date-only string ("2026-03-25", the
    // documented/portal <input type="date"> wire format) with a
    // PrismaClientValidationError → 500. Write the already-coerced Date locals
    // back into the payload so the update lands as a clean 200.
    if (data.start_date !== undefined) data.start_date = start;
    if (data.end_date !== undefined) data.end_date = end;
    // Tenant and school stay on the write itself, not only on the check above.
    return this.prisma.exam_sessions.update({
      where: { id, tenant_id: tenantId, AND: [examSessionScopeWhere(scope)] },
      data,
    });
  }

  createTimetableEntry(
    dto: CreateExamTimetableEntryDto,
    tenantId: string,
    scope: ActorOrganizationScope,
  ) {
    // FK guards, time coercion and the explicit allowlist live in the helper
    // (R12-02). All NOT-NULL columns are now required on the DTO.
    return createExamTimetableEntryForTenant(this.prisma, dto, tenantId, scope);
  }

  getTimetable(
    sessionId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    learnerOnly = false,
  ) {
    return fetchExamTimetable(
      this.prisma,
      sessionId,
      tenantId,
      scope,
      learnerOnly,
    );
  }

  getStatistics(
    examSessionId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
  ) {
    return fetchExamSessionStatistics(
      this.prisma,
      examSessionId,
      tenantId,
      scope,
    );
  }

  assignInvigilator(
    data: Parameters<typeof assignInvigilatorForTenant>[1],
    scope: ActorOrganizationScope,
  ) {
    return assignInvigilatorForTenant(this.prisma, data, scope);
  }

  getInvigilatorAssignments(
    entryId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
  ) {
    return getInvigilatorAssignmentsForEntry(
      this.prisma,
      entryId,
      tenantId,
      scope,
    );
  }

  getStaffSchedule(
    staffId: string,
    examSessionId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
  ) {
    return getStaffScheduleForTenant(
      this.prisma,
      staffId,
      examSessionId,
      tenantId,
      scope,
    );
  }
}
