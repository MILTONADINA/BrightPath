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
  assertStudentInTenant,
  assertStaffInTenant,
} from './counseling.helpers';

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

/**
 * Counseling sessions — tenant-scoped on top of RLS. `reason` is NOT NULL, so
 * create always derives one (summary → reason → notes → default); student
 * identity is joined via a second tenant-scoped query, not a Prisma include.
 * Lifecycle transitions live in CounselingSessionActionsService.
 */
@Injectable()
export class CounselingSessionsService {
  constructor(private readonly prisma: PrismaService) {}

  // Tenant-LOCAL "today" — session_date is @db.Date; server-UTC would store the
  // wrong calendar day (and skew the "upcoming" filters) near tenant midnight.
  private todayLocal(tenantId: string): Promise<string> {
    return resolveTenantLocalDate(this.prisma, tenantId);
  }

  async create(tenantId: string, dto: CounselingCreateSessionDto) {
    await assertStudentInTenant(this.prisma, tenantId, dto.student_id);
    if (dto.counselor_id)
      await assertStaffInTenant(this.prisma, tenantId, dto.counselor_id);
    const fallbackDate =
      dto.session_date || dto.date
        ? undefined
        : await this.todayLocal(tenantId);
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

  async findAll(tenantId: string, filters: SessionFilters = {}) {
    const where: Prisma.counseling_sessionsWhereInput = { tenant_id: tenantId };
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
    studentId: string,
    page: CounselingPageQueryDto = new CounselingPageQueryDto(),
  ) {
    return counselingSessionPage(
      this.prisma,
      tenantId,
      { tenant_id: tenantId, student_id: studentId },
      [{ session_date: 'desc' }, { session_time: 'desc' }, { id: 'desc' }],
      page,
    );
  }

  async upcomingForCounselor(
    tenantId: string,
    counselorId: string,
    page: CounselingPageQueryDto = new CounselingPageQueryDto(),
  ) {
    return counselingSessionPage(
      this.prisma,
      tenantId,
      {
        tenant_id: tenantId,
        counselor_id: counselorId,
        status: 'scheduled',
        session_date: { gte: toDateOnly(await this.todayLocal(tenantId)) },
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
      where: { id },
      data,
    });
    return composeSession(this.prisma, row);
  }

  async getStatistics(tenantId: string, counselorId?: string) {
    const where: Prisma.counseling_sessionsWhereInput = { tenant_id: tenantId };
    if (counselorId) where.counselor_id = counselorId;
    const rows = await this.prisma.counseling_sessions.findMany({
      // prisma-scan-allow-unbounded: tenant-scoped analytics aggregate that
      // must visit every matching session to derive byType/completed/upcoming.
      where,
      select: { session_type: true, status: true, session_date: true },
    });
    const today = await this.todayLocal(tenantId);
    const byType: Record<string, number> = {};
    let completedSessions = 0;
    let upcoming = 0;
    for (const r of rows) {
      const key = r.session_type?.trim() || 'unspecified';
      byType[key] = (byType[key] ?? 0) + 1;
      if (r.status === 'completed') completedSessions += 1;
      if (
        r.status === 'scheduled' &&
        r.session_date.toISOString().slice(0, 10) >= today
      ) {
        upcoming += 1;
      }
    }
    return { totalSessions: rows.length, completedSessions, byType, upcoming };
  }
}
