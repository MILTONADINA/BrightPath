import type { course_sessions, PrismaClient } from '@prisma/client';
import { TERTIARY_ATTENDANCE_BATCH_MAX_SESSIONS as MAX_SESSIONS } from './dto/session-batch.dto';
import { wholeOrRefuse } from './tertiary-attendance-ceiling.helper';
import type { CourseSessionVersion } from './tertiary-attendance-session-version.helper';
import type {
  TertiaryAttendanceDraftSession,
  TertiaryAttendanceScope,
} from './tertiary-attendance-store.port';
import { conflict } from './tertiary-attendance-prisma-values.helper';

export type SessionColumns = Pick<
  course_sessions,
  | 'offering_id'
  | 'period_id'
  | 'starts_at'
  | 'ends_at'
  | 'timezone'
  | 'calendar_version'
  | 'room_id'
  | 'staff_id'
  | 'timetable_version'
>;

export function sessionVersion(row: SessionColumns): CourseSessionVersion {
  return {
    offeringId: row.offering_id,
    periodId: row.period_id,
    startsAtIso: row.starts_at.toISOString(),
    endsAtIso: row.ends_at.toISOString(),
    timezone: row.timezone,
    calendarVersion: row.calendar_version,
    roomId: row.room_id,
    staffId: row.staff_id,
    timetableVersion: row.timetable_version,
  };
}

/** A submitted session as its stored columns read back: one instant, one id form. */
export function storedForm(
  s: TertiaryAttendanceDraftSession,
): TertiaryAttendanceDraftSession {
  const v = s.version;
  return {
    sessionKind: s.sessionKind,
    staffAssignmentId: s.staffAssignmentId.toLowerCase(),
    version: {
      ...v,
      offeringId: v.offeringId.toLowerCase(),
      periodId: v.periodId.toLowerCase(),
      startsAtIso: new Date(v.startsAtIso).toISOString(),
      endsAtIso: new Date(v.endsAtIso).toISOString(),
      roomId: v.roomId?.toLowerCase() ?? null,
      staffId: v.staffId.toLowerCase(),
    },
  };
}

/** The sessions of one batch, in the order they were drafted. */
export async function batchSessions(
  db: Pick<PrismaClient, 'course_sessions'>,
  scope: TertiaryAttendanceScope,
  batchId: string,
): Promise<TertiaryAttendanceDraftSession[]> {
  const rows = wholeOrRefuse(
    await db.course_sessions.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        batch_id: batchId,
      },
      orderBy: { batch_position: 'asc' },
      take: MAX_SESSIONS + 1,
    }),
    MAX_SESSIONS,
  );
  return rows.map((row) => {
    if (!row.staff_assignment_id) conflict();
    return {
      sessionKind: row.session_kind,
      staffAssignmentId: row.staff_assignment_id,
      version: sessionVersion(row),
    };
  });
}
