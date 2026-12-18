import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingCreateSessionDto } from './dto/create-counseling-session.dto';
import { CounselingUpdateSessionDto } from './dto/update-counseling-session.dto';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { CounselingPageQueryDto } from './dto/counseling-page-query.dto';
import { counselingSessionPage } from './counseling-session-list.helper';
import { normalizeCounselingSchedule } from './counseling-session-schedule.helper';
import {
  toDateOnly,
  composeSession,
  assertSessionExists,
  assertStaffInTenant,
} from './counseling.helpers';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  assertCounselingStudentInScope,
  counselingSessionScopeWhere,
} from './counseling-organization-scope.helper';
import { getScopedCounselingStatistics } from './counseling-statistics.helper';

export interface SessionFilters {
  studentId?: string;
  counselorId?: string;
  sessionType?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  cursor?: string;
  limit?: number;
}

/** Confidential sessions; lifecycle transitions live in the actions service. */
@Injectable()
export class CounselingSessionsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    tenantId: string,
    actorScope: ActorOrganizationScope | undefined,
    dto: CounselingCreateSessionDto,
  ) {
    await assertCounselingStudentInScope(
      this.prisma,
      tenantId,
      dto.student_id,
      actorScope,
    );
    if (dto.counselor_id)
      await assertStaffInTenant(this.prisma, tenantId, dto.counselor_id);
    const fallbackDate =
      dto.session_date || dto.date
        ? undefined
        : await resolveTenantLocalDate(this.prisma, tenantId);
    const schedule = await normalizeCounselingSchedule(
      this.prisma,
      tenantId,
      dto,
      fallbackDate,
    );
    const data: Prisma.counseling_sessionsUncheckedCreateInput = {
      tenant_id: tenantId,
      student_id: dto.student_id,
      counselor_id: dto.counselor_id ?? null,
      session_date: schedule.sessionDate!,
      session_time: schedule.sessionTime ?? null,
      session_type: dto.session_type ?? dto.type ?? null,
      duration_minutes: dto.duration_minutes ?? null,
      reason: dto.reason ?? dto.summary ?? dto.notes ?? 'Counseling session',
      notes: dto.notes ?? null,
      recommendations: dto.recommendations ?? null,
      follow_up_required: dto.follow_up_required ?? false,
      follow_up_date: dto.follow_up_date
        ? toDateOnly(dto.follow_up_date)
        : null,
      status: dto.status ?? 'scheduled',
      parent_notified: dto.parent_notified ?? false,
      confidential: dto.confidential ?? dto.is_confidential ?? true,
    };
    const row = await this.prisma.counseling_sessions.create({ data });
    return composeSession(this.prisma, row);
  }

  async findAll(
    tenantId: string,
    actorScope: ActorOrganizationScope | undefined,
    filters: SessionFilters = {},
  ) {
    const where = counselingSessionScopeWhere(tenantId, actorScope);
    if (filters.studentId) where.student_id = filters.studentId;
    if (filters.counselorId) where.counselor_id = filters.counselorId;
    if (filters.sessionType) where.session_type = filters.sessionType;
    if (filters.status) where.status = filters.status;
    if (filters.startDate || filters.endDate) {
      where.session_date = {
        ...(filters.startDate ? { gte: toDateOnly(filters.startDate) } : {}),
        ...(filters.endDate ? { lte: toDateOnly(filters.endDate) } : {}),
      };
    }
    return counselingSessionPage(
      this.prisma,
      tenantId,
      where,
      [{ session_date: 'desc' }, { session_time: 'desc' }, { id: 'desc' }],
      filters,
    );
  }

  async findByStudent(
    tenantId: string,
    actorScope: ActorOrganizationScope | undefined,
    studentId: string,
    page: CounselingPageQueryDto = new CounselingPageQueryDto(),
    counselorId?: string,
  ) {
    return counselingSessionPage(
      this.prisma,
      tenantId,
      {
        ...counselingSessionScopeWhere(tenantId, actorScope),
        student_id: studentId,
        ...(counselorId ? { counselor_id: counselorId } : {}),
      },
      [{ session_date: 'desc' }, { session_time: 'desc' }, { id: 'desc' }],
      page,
    );
  }

  async upcomingForCounselor(
    tenantId: string,
    actorScope: ActorOrganizationScope | undefined,
    counselorId: string,
    page: CounselingPageQueryDto = new CounselingPageQueryDto(),
  ) {
    return counselingSessionPage(
      this.prisma,
      tenantId,
      {
        ...counselingSessionScopeWhere(tenantId, actorScope),
        counselor_id: counselorId,
        status: 'scheduled',
        session_date: {
          gte: toDateOnly(await resolveTenantLocalDate(this.prisma, tenantId)),
        },
      },
      [{ session_date: 'asc' }, { session_time: 'asc' }, { id: 'asc' }],
      page,
    );
  }

  async update(tenantId: string, id: string, dto: CounselingUpdateSessionDto) {
    await assertSessionExists(this.prisma, tenantId, id);
    if (dto.counselor_id)
      await assertStaffInTenant(this.prisma, tenantId, dto.counselor_id);
    const data: Prisma.counseling_sessionsUpdateInput = {
      updated_at: new Date(),
    };
    const d = data as Record<string, unknown>;
    const set = (k: string, v: unknown) => {
      if (v !== undefined) d[k] = v;
    };
    set('counselor_id', dto.counselor_id);
    set('duration_minutes', dto.duration_minutes);
    set('notes', dto.notes);
    set('recommendations', dto.recommendations);
    set('follow_up_required', dto.follow_up_required);
    set('parent_notified', dto.parent_notified);
    set('session_type', dto.session_type ?? dto.type);
    set('reason', dto.reason ?? dto.summary);
    set('confidential', dto.confidential ?? dto.is_confidential);
    const schedule = await normalizeCounselingSchedule(
      this.prisma,
      tenantId,
      dto,
    );
    if (schedule.sessionDate) data.session_date = schedule.sessionDate;
    if (schedule.sessionTime) data.session_time = schedule.sessionTime;
    if (dto.follow_up_date)
      data.follow_up_date = toDateOnly(dto.follow_up_date);
    const row = await this.prisma.counseling_sessions.update({
      where: { id, tenant_id: tenantId },
      data,
    });
    return composeSession(this.prisma, row);
  }

  getStatistics(
    tenantId: string,
    actorScope: ActorOrganizationScope | undefined,
    counselorId?: string,
  ) {
    return getScopedCounselingStatistics(
      this.prisma,
      tenantId,
      counselorId,
      actorScope,
    );
  }
}
