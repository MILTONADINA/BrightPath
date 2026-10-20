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
  toSessionTime,
} from './activities-sessions.helpers';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';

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

/** Replace a session's full attendance snapshot after validating its roster. */
export async function persistSessionAttendance(
  prisma: PrismaService,
  sessionId: string,
  tenantId: string,
  attendees: AttendanceInput[],
  scopeWhere: Prisma.activity_sessionsWhereInput,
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
            where: { id: sessionId, tenant_id: tenantId, ...scopeWhere },
            select: {
              id: true,
              activity_id: true,
              session_date: true,
              status: true,
            },
          });
          if (!session) throw new NotFoundException('Session not found');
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
                  tenant_id: tenantId,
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
              tenant_id: tenantId,
              ...scopeWhere,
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
            where: { id: sessionId, tenant_id: tenantId, ...scopeWhere },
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

/**
 * First-cancel-wins cancellation of a session already located in the caller's
 * scope. The `status: { not: 'cancelled' }` predicate sits on the write itself,
 * so a second cancel (under a new idempotency key, or racing the caller's
 * lookup) is a 409 and can never overwrite the stored reason.
 */
export async function cancelScopedSession(
  prisma: PrismaService,
  session: { id: string; status: string | null },
  tenantId: string,
  reason: string,
  scopeWhere: Prisma.activity_sessionsWhereInput,
) {
  if (session.status === 'cancelled') {
    throw new ConflictException('Session is already cancelled');
  }
  const where = { ...scopeWhere, id: session.id, tenant_id: tenantId };
  const cancelled = await prisma.activity_sessions.updateMany({
    where: { ...where, status: { not: 'cancelled' } },
    data: {
      status: 'cancelled',
      cancellation_reason: reason,
      updated_at: new Date(),
    },
  });
  if (cancelled.count !== 1) {
    throw new ConflictException('Session is already cancelled');
  }
  return prisma.activity_sessions.findFirstOrThrow({ where });
}
