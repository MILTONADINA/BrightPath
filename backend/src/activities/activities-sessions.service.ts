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

import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import {
  findActivitySessionPage,
  SessionListFilters,
  sessionListWhere,
} from './activities-sessions-page.helper';
import {
  assertOperableActivity,
  resolveSessionScopeWhere,
} from './activities-scope.helper';
import { ACTIVITIES_OPERATOR_ROLES } from './activities-access';
import { UserRole } from '../auth/roles.decorator';

const SESSION_READ_ROLES = [...ACTIVITIES_OPERATOR_ROLES, UserRole.STUDENT];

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
    // activity_id comes from the URL and Prisma bypasses RLS: confirm the
    // activity is in the caller's tenant AND school scope (404 on miss) so a
    // session is never attached to a foreign activity (INV-TENANCY-002).
    await assertOperableActivity(
      this.prisma,
      input.tenant_id,
      input.actor_user_id,
      input.activity_id,
    );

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
    filters: SessionListFilters | undefined,
    actorUserId: string,
  ) {
    const where = await sessionListWhere(
      this.prisma,
      tenantId,
      await resolveSessionScopeWhere(
        this.prisma,
        tenantId,
        actorUserId,
        SESSION_READ_ROLES,
      ),
      filters,
    );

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
    input: SessionUpdateInput,
    actorUserId: string,
  ) {
    const scoped = await resolveSessionScopeWhere(
      this.prisma,
      tenantId,
      actorUserId,
    );
    const session = await this.appliedOnly(() =>
      this.prisma.activity_sessions.findFirst({
        where: { id, tenant_id: tenantId, ...scoped },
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

  async cancelSession(
    id: string,
    tenantId: string,
    reason: string,
    actorUserId: string,
  ) {
    const scoped = await resolveSessionScopeWhere(
      this.prisma,
      tenantId,
      actorUserId,
    );
    const session = await this.appliedOnly(() =>
      this.prisma.activity_sessions.findFirst({
        where: { id, tenant_id: tenantId, ...scoped },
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
    actorUserId: string,
  ) {
    const row = await persistSessionAttendance(
      this.prisma,
      sessionId,
      tenantId,
      attendees,
      await resolveSessionScopeWhere(this.prisma, tenantId, actorUserId),
    );
    return toSessionResponse(row);
  }
}
