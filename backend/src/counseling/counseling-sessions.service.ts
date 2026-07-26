import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingCreateSessionDto } from './dto/create-counseling-session.dto';
import { CounselingUpdateSessionDto } from './dto/update-counseling-session.dto';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import {
  SessionRow,
  fetchStudentNames,
  toDateOnly,
  toTime,
  toSessionResponse,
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

  private async withStudents(tenantId: string, rows: SessionRow[]) {
    const map = await fetchStudentNames(
      this.prisma,
      tenantId,
      rows.map((r) => r.student_id),
    );
    return rows.map((r) => toSessionResponse(r, map.get(r.student_id) ?? null));
  }

  async create(tenantId: string, dto: CounselingCreateSessionDto) {
    await assertStudentInTenant(this.prisma, tenantId, dto.student_id);
    if (dto.counselor_id)
      await assertStaffInTenant(this.prisma, tenantId, dto.counselor_id);
    const dateSource =
      dto.session_date ?? dto.date ?? (await this.todayLocal(tenantId));
    const timeSource =
      dto.session_time ?? (dto.date ? dto.date.slice(11, 19) : undefined);
    const data: Prisma.counseling_sessionsUncheckedCreateInput = {
      tenant_id: tenantId,
      student_id: dto.student_id,
      counselor_id: dto.counselor_id ?? null,
      session_date: toDateOnly(dateSource),
      session_time: timeSource ? toTime(timeSource) : null,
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
    const rows = await this.prisma.counseling_sessions.findMany({
      where,
      orderBy: [{ session_date: 'desc' }, { session_time: 'desc' }],
      take: 100,
    });
    return this.withStudents(tenantId, rows);
  }

  async findByStudent(tenantId: string, studentId: string) {
    const rows = await this.prisma.counseling_sessions.findMany({
      where: { tenant_id: tenantId, student_id: studentId },
      orderBy: [{ session_date: 'desc' }, { session_time: 'desc' }],
      take: 100,
    });
    return this.withStudents(tenantId, rows);
  }

  async upcomingForCounselor(tenantId: string, counselorId: string) {
    const rows = await this.prisma.counseling_sessions.findMany({
      where: {
        tenant_id: tenantId,
        counselor_id: counselorId,
        status: 'scheduled',
        session_date: { gte: toDateOnly(await this.todayLocal(tenantId)) },
      },
      orderBy: [{ session_date: 'asc' }, { session_time: 'asc' }],
      take: 100,
    });
    return this.withStudents(tenantId, rows);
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
    set('status', dto.status);
    set('session_type', dto.session_type ?? dto.type);
    set('reason', dto.reason ?? dto.summary);
    set('confidential', dto.confidential ?? dto.is_confidential);
    const dateSrc = dto.session_date ?? dto.date;
    if (dateSrc) data.session_date = toDateOnly(dateSrc);
    if (dto.session_time) data.session_time = toTime(dto.session_time);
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
