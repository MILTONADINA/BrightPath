import { Prisma } from '@prisma/client';

/**
 * The portal speaks a friendlier session vocabulary (start_time/end_time/notes/
 * status) that does NOT match the activity_sessions columns (session_time,
 * duration_minutes, description, outcome, location). These helpers translate the
 * wire payload to real columns on write and emit BOTH vocabularies on read, so
 * the round-trip is honest regardless of which field the UI reads (mirrors the
 * dual-vocabulary counseling.helpers `toSessionResponse`). A raw `{...dto}`
 * spread previously threw PrismaClientValidationError ("Unknown argument
 * start_time") → unhandled 500, and the list view rendered blank cells because
 * it read start_time/end_time/status off rows that only carry the real columns.
 */

/** Wire shape the portal POSTs to /activities/:id/sessions (and PATCHes). */
export interface SessionCreateInput {
  tenant_id: string;
  actor_user_id: string;
  activity_id: string;
  session_date: string;
  start_time?: string;
  end_time?: string;
  location?: string;
  notes?: string;
  status?: string;
}

export type SessionUpdateInput = Omit<
  SessionCreateInput,
  'tenant_id' | 'actor_user_id' | 'activity_id' | 'session_date'
> & { session_date?: string };

/** Parse YYYY-MM-DD (or full ISO) into a UTC-midnight Date for @db.Date. */
export function toSessionDate(value: string): Date {
  return new Date(`${value.slice(0, 10)}T00:00:00Z`);
}

/** Parse HH:mm or HH:mm:ss into a 1970-epoch Date for the @db.Time column. */
export function toSessionTime(value: string): Date {
  const full = /^\d{2}:\d{2}$/.test(value) ? `${value}:00` : value;
  return new Date(`1970-01-01T${full.slice(0, 8)}Z`);
}

/** Whole minutes between two HH:mm times (same day); null if not derivable. */
export function durationMinutes(start?: string, end?: string): number | null {
  if (!start || !end) return null;
  const s = toSessionTime(start).getTime();
  const e = toSessionTime(end).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return null;
  return Math.round((e - s) / 60000);
}

/** Render a stored @db.Time Date back to HH:mm for the portal. */
function timeStr(value: Date | null): string | null {
  return value ? value.toISOString().slice(11, 16) : null;
}

/** Derive an HH:mm end-time from a start-time + duration (for round-tripping). */
function endTimeStr(start: Date | null, minutes: number | null): string | null {
  if (!start || minutes == null) return null;
  return new Date(start.getTime() + minutes * 60000)
    .toISOString()
    .slice(11, 16);
}

type SessionListRow = Prisma.activity_sessionsGetPayload<{
  include: { extra_curricular_activities: true };
}>;

type SessionRow = SessionListRow &
  Prisma.activity_sessionsGetPayload<{
    include: { activity_session_attendance: true };
  }>;

/**
 * List projection: the session columns plus the attendance COUNTS. The
 * per-student roster is never part of a list row — it is neither fetched nor
 * returned, so a page of sessions cannot over-fetch or disclose who attended.
 * Emits both the real columns AND the wire vocabulary (start_time/end_time/
 * notes/status) so ExtraCurricularManager's table renders real data.
 */
export function toSessionListResponse(row: SessionListRow) {
  const start = timeStr(row.session_time);
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    activity_id: row.activity_id,
    session_date: row.session_date.toISOString().slice(0, 10),
    session_time: start,
    start_time: start,
    end_time: endTimeStr(row.session_time, row.duration_minutes),
    duration_minutes: row.duration_minutes,
    location: row.location,
    description: row.description,
    notes: row.description,
    outcome: row.outcome,
    status: row.status,
    cancellation_reason: row.cancellation_reason,
    attendance_taken: row.attendance_taken,
    attendance_present_count: row.attendance_present_count,
    attendance_total_count: row.attendance_total_count,
    extra_curricular_activities: row.extra_curricular_activities,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

/** Single-session response: the list projection plus the attendance roster. */
export function toSessionResponse(row: SessionRow) {
  return {
    ...toSessionListResponse(row),
    attendees: (row.activity_session_attendance ?? []).map((entry) => ({
      studentId: entry.student_id,
      present: entry.present,
    })),
  };
}
