import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  durationMinutes,
  SessionUpdateInput,
  toSessionDate,
  toSessionTime,
} from './activities-sessions.helpers';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';

/**
 * FR-008 legacy leaf predicate for activity_sessions (organization_id added by
 * *_activity_legacy_leaf_scope.sql). The row's own organization_id must be one
 * of the caller's leaves AND its parent activity must sit in the same leaves.
 * A tenant-wide principal still requires a non-NULL organization_id: an
 * unbackfilled or ambiguous row is treated as not found (fail closed, never a
 * wildcard). The composite FK keeps the row's leaf equal to its activity's.
 */
export async function sessionLeafWhere(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[],
): Promise<Prisma.activity_sessionsWhereInput> {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
  if (scope.tenantWide) {
    return {
      organization_id: { not: null },
      extra_curricular_activities: { tenant_id: tenantId },
    };
  }
  const leaves = { in: scope.organizationIds };
  return {
    organization_id: leaves,
    extra_curricular_activities: {
      tenant_id: tenantId,
      organization_id: leaves,
    },
  };
}

type StoredTiming = {
  session_time: Date | null;
  duration_minutes: number | null;
};

function hhmm(value: Date | null): string | undefined {
  return value?.toISOString().slice(11, 16);
}

function storedEnd(session: StoredTiming): string | undefined {
  if (!session.session_time || session.duration_minutes == null)
    return undefined;
  return new Date(
    session.session_time.getTime() + session.duration_minutes * 60_000,
  )
    .toISOString()
    .slice(11, 16);
}

/** Merge a partial clock patch with the persisted interval before deriving it. */
export function mergedSessionTiming(
  session: StoredTiming,
  input: SessionUpdateInput,
): Pick<
  Prisma.activity_sessionsUncheckedUpdateInput,
  'session_time' | 'duration_minutes'
> {
  if (input.start_time === undefined && input.end_time === undefined) return {};
  const start = input.start_time ?? hhmm(session.session_time);
  const end = input.end_time ?? storedEnd(session);
  if (!start || !end) {
    throw new BadRequestException(
      'Both a start time and an effective end time are required',
    );
  }
  const minutes = durationMinutes(start, end);
  if (minutes == null) {
    throw new BadRequestException('Session end time must be after start time');
  }

  return {
    ...(input.start_time !== undefined
      ? { session_time: toSessionTime(input.start_time) }
      : {}),
    duration_minutes: minutes,
  };
}

type AttendanceInput = { studentId: string; present: boolean };

/** Allowlisted update map: only the wire fields that were sent, as real columns. */
export function sessionUpdateData(
  session: StoredTiming,
  input: SessionUpdateInput,
): Prisma.activity_sessionsUncheckedUpdateInput {
  const data: Prisma.activity_sessionsUncheckedUpdateInput = {
    updated_at: new Date(),
  };
  if (input.session_date !== undefined)
    data.session_date = toSessionDate(input.session_date);
  Object.assign(data, mergedSessionTiming(session, input));
  if (input.location !== undefined) data.location = input.location ?? null;
  if (input.notes !== undefined) data.description = input.notes ?? null;
  if (input.status !== undefined) data.status = input.status ?? 'scheduled';
  return data;
}

/** Replace a session's full attendance snapshot after validating its roster. */
export async function persistSessionAttendance(
  prisma: PrismaService,
  sessionId: string,
  tenantId: string,
  attendees: AttendanceInput[],
  schoolWhere: Prisma.activity_sessionsWhereInput,
) {
  const studentIds = attendees.map(({ studentId }) => studentId);
  if (new Set(studentIds).size !== studentIds.length) {
    throw new BadRequestException('Each student may appear only once');
  }

  // INV-CONTRACT-008: this transaction reads `activity_sessions.status`, writes
  // the two attendance counters and replaces rows in `activity_session_
  // attendance` — a column set and a table that exist only in the unapplied
  // 20260817020000. The first statement (the `status` projection at the session
  // lookup) already raises 42703, so the Serializable transaction aborts and
  // attendance is never recorded. There is no partial mode worth shipping: a
  // roster snapshot that cannot be stored must not report success, so fail
  // CLOSED with a 503 that names the migration rather than an opaque 500.
  return requireAppliedSchema(
    'Activity session attendance',
    PENDING_MIGRATION.ACTIVITY_SESSION_ATTENDANCE,
    () =>
      prisma.$transaction(
        async (tx) => {
          const session = await tx.activity_sessions.findFirst({
            where: { id: sessionId, tenant_id: tenantId, ...schoolWhere },
            select: {
              id: true,
              activity_id: true,
              organization_id: true,
              session_date: true,
              status: true,
            },
          });
          // FR-008: a NULL-leaf row is not found, whatever schoolWhere allowed.
          if (!session?.organization_id) {
            throw new NotFoundException('Session not found');
          }
          const leaf = {
            tenant_id: tenantId,
            organization_id: session.organization_id,
          };
          if (session.status === 'cancelled') {
            throw new ConflictException(
              'Attendance cannot be recorded for a cancelled session',
            );
          }

          const roster = studentIds.length
            ? await tx.activity_participation.findMany({
                // prisma-scan-allow-unbounded: bounded by the DTO's 500-student
                // attendee cap; every submitted student must be roster-validated.
                where: {
                  ...leaf,
                  activity_id: session.activity_id,
                  student_id: { in: studentIds },
                  joined_date: { lte: session.session_date },
                  OR: [
                    { left_date: null },
                    { left_date: { gte: session.session_date } },
                  ],
                },
                select: { student_id: true },
              })
            : [];
          const rosterIds = new Set(roster.map(({ student_id }) => student_id));
          const invalid = studentIds.filter(
            (studentId) => !rosterIds.has(studentId),
          );
          if (invalid.length) {
            throw new BadRequestException(
              `Students are not on the activity roster: ${invalid.join(', ')}`,
            );
          }

          const presentCount = attendees.filter(
            ({ present }) => present,
          ).length;
          const claimed = await tx.activity_sessions.updateMany({
            where: {
              id: sessionId,
              ...leaf,
              status: { not: 'cancelled' },
            },
            data: {
              attendance_taken: true,
              attendance_present_count: presentCount,
              attendance_total_count: attendees.length,
              updated_at: new Date(),
            },
          });
          if (claimed.count !== 1) {
            throw new ConflictException(
              'Attendance cannot be recorded for a cancelled session',
            );
          }

          await tx.activity_session_attendance.deleteMany({
            where: { tenant_id: tenantId, session_id: sessionId },
          });
          if (attendees.length) {
            await tx.activity_session_attendance.createMany({
              data: attendees.map(({ studentId, present }) => ({
                tenant_id: tenantId,
                session_id: sessionId,
                student_id: studentId,
                present,
              })),
            });
          }

          return tx.activity_sessions.findFirstOrThrow({
            where: { id: sessionId, ...leaf },
            include: {
              extra_curricular_activities: true,
              activity_session_attendance: { orderBy: { student_id: 'asc' } },
            },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      ),
  );
}
