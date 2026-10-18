import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  SessionCreateInput,
  SessionUpdateInput,
  toSessionDate,
  toSessionTime,
  durationMinutes,
  toSessionResponse,
} from './activities-sessions.helpers';
import {
  mergedSessionTiming,
  persistSessionAttendance,
} from './activities-session-write.helper';

import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import { findActivitySessionPage } from './activities-sessions-page.helper';

export type { SessionCreateInput, SessionUpdateInput };

@Injectable()
export class ActivitiesSessionsService {
  constructor(private prisma: PrismaService) {}

  /**
   * INV-CONTRACT-008: `activity_sessions.status`, `.cancellation_reason`,
   * `.attendance_present_count`, `.attendance_total_count` and the entire
   * `activity_session_attendance` table exist only in the unapplied
   * 20260817020000_w008_activity_session_attendance.sql. Every session read is
   * unprojected (so it SELECTs `status`) and every write sets it, so the live
   * schema answers 42703/42P01 — surfacing as an opaque 500.
   *
   * A session's status is what makes "cancelled" distinguishable from
   * "scheduled"; defaulting it would assert a state the database never
   * recorded, and dropping the attendance include would report every session as
   * having no attendees. Neither is honest, so the feature fails CLOSED with a
   * 503 that names the migration.
   */
  private appliedOnly<T>(run: () => Promise<T>): Promise<T> {
    return requireAppliedSchema(
      'Activity sessions',
      PENDING_MIGRATION.ACTIVITY_SESSION_ATTENDANCE,
      run,
    );
  }

  async createSession(input: SessionCreateInput) {
    // Tenant guard: activity_id arrives from the URL path param and Prisma
    // bypasses RLS, so the FK only needs the activity to exist in SOME tenant.
    // Without this check a tenant-A caller could POST a session against a
    // tenant-B activityId — the row would be stamped tenant_id=A but reference
    // a foreign activity, corrupting data and later leaking tenant-B activity
    // details through findSessions' include:{ extra_curricular_activities:true }
    // join. Confirm the activity belongs to the caller's tenant (404 on miss)
    // before the create, mirroring the sibling enrollStudent FK guard.
    const activity = await this.prisma.extra_curricular_activities.findFirst({
      where: {
        id: input.activity_id,
        tenant_id: input.tenant_id,
      },
      select: { id: true },
    });
    if (!activity) throw new NotFoundException('Activity not found');

    // Allowlisted column map — never spread the wire DTO into Prisma.
    const data: Prisma.activity_sessionsUncheckedCreateInput = {
      tenant_id: input.tenant_id,
      activity_id: input.activity_id,
      session_date: toSessionDate(input.session_date),
      ...(input.start_time
        ? { session_time: toSessionTime(input.start_time) }
        : {}),
      duration_minutes: durationMinutes(input.start_time, input.end_time),
      location: input.location ?? null,
      description: input.notes ?? null,
      status: input.status ?? 'scheduled',
    };
    return this.appliedOnly(() =>
      this.prisma.activity_sessions.create({ data }),
    );
  }

  async findSessions(
    tenantId: string,
    filters?: {
      activityId?: string;
      fromDate?: Date;
      toDate?: Date;
      upcoming?: boolean;
      page?: number;
      limit?: number;
    },
  ) {
    const where: Prisma.activity_sessionsWhereInput = { tenant_id: tenantId };

    if (filters?.activityId) where.activity_id = filters.activityId;
    if (filters?.upcoming) {
      // session_date is @db.Date: start-of-tenant-local-day INCLUDES today.
      where.session_date = {
        gte: await startOfTenantLocalDay(this.prisma, tenantId),
      };
    }
    if (filters?.fromDate || filters?.toDate) {
      where.session_date = {};
      if (filters?.fromDate) where.session_date.gte = filters.fromDate;
      if (filters?.toDate) where.session_date.lte = filters.toDate;
    }

    const page = await this.appliedOnly(() =>
      findActivitySessionPage(
        this.prisma,
        where,
        filters?.page ?? 1,
        filters?.limit ?? 25,
      ),
    );
    // Emit both the real columns and the portal's wire vocabulary so the list
    // view renders start_time/end_time/notes/status instead of blank cells.
    return { ...page, data: page.data.map(toSessionResponse) };
  }

  async updateSession(id: string, tenantId: string, input: SessionUpdateInput) {
    const session = await this.appliedOnly(() =>
      this.prisma.activity_sessions.findFirst({
        where: { id, tenant_id: tenantId },
      }),
    );
    if (!session) throw new NotFoundException('Session not found');

    // Allowlisted column map — only patch the wire fields that were sent, and
    // translate them to real columns (never spread the DTO raw into Prisma).
    const data: Prisma.activity_sessionsUncheckedUpdateInput = {
      updated_at: new Date(),
    };
    if (input.session_date !== undefined)
      data.session_date = toSessionDate(input.session_date);
    Object.assign(data, mergedSessionTiming(session, input));
    if (input.location !== undefined) data.location = input.location ?? null;
    if (input.notes !== undefined) data.description = input.notes ?? null;
    if (input.status !== undefined) data.status = input.status ?? 'scheduled';

    return this.appliedOnly(() =>
      this.prisma.activity_sessions.update({
        where: { id, tenant_id: tenantId },
        data,
      }),
    );
  }

  async cancelSession(id: string, tenantId: string, reason: string) {
    const session = await this.appliedOnly(() =>
      this.prisma.activity_sessions.findFirst({
        where: { id, tenant_id: tenantId },
      }),
    );
    if (!session) throw new NotFoundException('Session not found');
    return this.appliedOnly(() =>
      this.prisma.activity_sessions.update({
        where: { id, tenant_id: tenantId },
        data: { status: 'cancelled', cancellation_reason: reason },
      }),
    );
  }

  async recordSessionAttendance(
    sessionId: string,
    tenantId: string,
    attendees: { studentId: string; present: boolean }[],
  ) {
    const row = await persistSessionAttendance(
      this.prisma,
      sessionId,
      tenantId,
      attendees,
    );
    return toSessionResponse(row);
  }
}
