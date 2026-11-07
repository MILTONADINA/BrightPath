import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  SessionCreateInput,
  SessionUpdateInput,
  toSessionCreateData,
  toSessionResponse,
} from './activities-sessions.helpers';
import {
  persistSessionAttendance,
  sessionUpdateData,
} from './activities-session-write.helper';

import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import { findActivitySessionPage } from './activities-sessions-page.helper';
import {
  activityOrganizationWhere,
  sessionOrganizationWhere,
} from './activities-scope.helper';
import { ACTIVITIES_OPERATOR_ROLES } from './activities-access';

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

  /** Session predicate for the caller's schools (operators only). */
  private operatorSessionScope(tenantId: string, actorUserId: string) {
    return sessionOrganizationWhere(
      this.prisma,
      tenantId,
      actorUserId,
      ACTIVITIES_OPERATOR_ROLES,
    );
  }

  /** The session row only when the caller's school covers it; 404 otherwise. */
  private async operatorSession(
    id: string,
    tenantId: string,
    actorUserId: string,
  ) {
    const schoolWhere = await this.operatorSessionScope(tenantId, actorUserId);
    const session = await this.appliedOnly(() =>
      this.prisma.activity_sessions.findFirst({
        where: { id, tenant_id: tenantId, ...schoolWhere },
      }),
    );
    if (!session) throw new NotFoundException('Session not found');
    return session;
  }

  async createSession(input: SessionCreateInput, actorUserId: string) {
    // Tenant guard: activity_id arrives from the URL path param and Prisma
    // bypasses RLS, so the FK only needs the activity to exist in SOME tenant.
    // Without this check a tenant-A caller could POST a session against a
    // tenant-B activityId — the row would be stamped tenant_id=A but reference
    // a foreign activity, corrupting data and later leaking tenant-B activity
    // details through findSessions' include:{ extra_curricular_activities:true }
    // join. Confirm the activity belongs to the caller's tenant AND school
    // (404 on miss) before the create, mirroring the sibling enrollStudent FK guard.
    const activity = await this.prisma.extra_curricular_activities.findFirst({
      where: {
        id: input.activity_id,
        tenant_id: input.tenant_id,
        ...(await activityOrganizationWhere(
          this.prisma,
          input.tenant_id,
          actorUserId,
          ACTIVITIES_OPERATOR_ROLES,
        )),
      },
      select: { id: true },
    });
    if (!activity) throw new NotFoundException('Activity not found');

    return this.appliedOnly(() =>
      this.prisma.activity_sessions.create({
        data: toSessionCreateData(input),
      }),
    );
  }

  async findSessions(
    tenantId: string,
    actorUserId: string,
    filters?: {
      activityId?: string;
      fromDate?: Date;
      toDate?: Date;
      upcoming?: boolean;
      page?: number;
      limit?: number;
    },
  ) {
    const where: Prisma.activity_sessionsWhereInput = {
      tenant_id: tenantId,
      ...(await this.operatorSessionScope(tenantId, actorUserId)),
    };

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

  async updateSession(
    id: string,
    tenantId: string,
    actorUserId: string,
    input: SessionUpdateInput,
  ) {
    const session = await this.operatorSession(id, tenantId, actorUserId);
    return this.appliedOnly(() =>
      this.prisma.activity_sessions.update({
        where: { id, tenant_id: tenantId },
        data: sessionUpdateData(session, input),
      }),
    );
  }

  async cancelSession(
    id: string,
    tenantId: string,
    actorUserId: string,
    reason: string,
  ) {
    await this.operatorSession(id, tenantId, actorUserId);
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
    actorUserId: string,
    attendees: { studentId: string; present: boolean }[],
  ) {
    const row = await persistSessionAttendance(
      this.prisma,
      sessionId,
      tenantId,
      attendees,
      await this.operatorSessionScope(tenantId, actorUserId),
    );
    return toSessionResponse(row);
  }
}
