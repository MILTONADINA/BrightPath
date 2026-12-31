import { EDGE_MATERIALIZATION_MAX_ROWS } from "../_shared/materialization-limit.ts";
import { fetchAllStableKeysetRows } from "../_shared/paginated-read.ts";
import {
  CORRECTIONS_TENANT,
  type CorrectionVersion,
  withEffectiveMark,
} from "../_shared/attendance-effective-mark.ts";

export interface StudentAttendanceEntry {
  id: string;
  status: string;
  organization_id?: string | null;
  attendance_entry_corrections?: CorrectionVersion[] | null;
  // supabase-js infers embedded relations as arrays when generated relation
  // metadata is unavailable; runtime PostgREST returns the many-to-one record.
  // The report only needs the entry status, so accept either representation.
  attendance_record?:
    | { date?: string | null }
    | Array<{ date?: string | null }>
    | null;
}

export interface AttendancePageResult {
  data: StudentAttendanceEntry[] | null;
  error: unknown;
}

export type FetchAttendancePage = (
  afterId: string | null,
  createdAtCutoff: string,
  pageSize: number,
) => PromiseLike<AttendancePageResult>;

// INV-CONTRACT-006 — a term-labelled report MUST count the term's attendance.
// The canonical bound is `attendanceWhere` in
// backend/src/academic/report-cards/report-cards.helpers.ts, which constrains
// `attendance_records.date` to `[term.start_date, term.end_date]`. This
// function used to be handed an UNBOUNDED student query while the response was
// stamped `period: { term_id: termId }`, so a term holding 8 present / 2 absent
// days inside a lifetime of 20 present / 20 absent was published as "40 days,
// 50%" instead of "10 days, 80%".
//
// `attendance_records.date`, `terms.start_date` and `terms.end_date` are all
// `@db.Date` (backend/prisma/schema.prisma + 0_baseline/migration.sql;
// applied-ddl.sql changes none of them) — CALENDAR DAYS, not instants. They are
// therefore compared as `YYYY-MM-DD` text: no timezone conversion may be
// applied to either side (INV-TIME-001 does not license shifting a stored
// calendar day into a tenant zone here — the term bounds are stored in the same
// calendar-day space as the marks).

export interface AttendanceTermBounds {
  start: string | null;
  end: string | null;
}

export interface AttendanceTermSource {
  start_date?: string | Date | null;
  end_date?: string | Date | null;
}

/** Normalise a `@db.Date` term bound to the `YYYY-MM-DD` day it names. */
function calendarDay(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  const text = value instanceof Date
    ? value.toISOString()
    : String(value).trim();
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(text);
  return match ? match[1] : null;
}

export function termAttendanceBounds(
  term: AttendanceTermSource | null | undefined,
): AttendanceTermBounds {
  return {
    start: calendarDay(term?.start_date),
    end: calendarDay(term?.end_date),
  };
}

export interface AttendanceQuery {
  eq(column: string, value: unknown): AttendanceQuery;
  gte(column: string, value: unknown): AttendanceQuery;
  gt(column: string, value: unknown): AttendanceQuery;
  lte(column: string, value: unknown): AttendanceQuery;
  order(column: string, options: { ascending: boolean }): AttendanceQuery;
  limit(count: number): PromiseLike<AttendancePageResult>;
}

export interface StudentAttendanceScope {
  studentId: string;
  tenantId: string;
  bounds: AttendanceTermBounds;
}

/**
 * Build the paged reader for one student's attendance, tenant-scoping BOTH
 * sides of the service-role join (Prisma/PostgREST run as service_role and
 * BYPASS RLS, so the explicit tenant predicates are the only isolation) and
 * applying the term's calendar-day bounds when a term was requested. A
 * cumulative report passes empty bounds and reads the full history.
 */
export function studentAttendancePage(
  open: () => AttendanceQuery,
  scope: StudentAttendanceScope,
): FetchAttendancePage {
  return (afterId, createdAtCutoff, pageSize) => {
    let query = open()
      .eq("student_id", scope.studentId)
      .eq("tenant_id", scope.tenantId)
      .eq("attendance_record.tenant_id", scope.tenantId)
      .eq(CORRECTIONS_TENANT, scope.tenantId)
      .lte("created_at", createdAtCutoff);
    if (scope.bounds.start) {
      query = query.gte("attendance_record.date", scope.bounds.start);
    }
    if (scope.bounds.end) {
      query = query.lte("attendance_record.date", scope.bounds.end);
    }
    if (afterId !== null) query = query.gt("id", afterId);
    return query.order("id", { ascending: true }).limit(pageSize);
  };
}

const PAGE_SIZE = 100;

/**
 * Read every canonical entry in stable, bounded PostgREST pages, each with the
 * mark in force (a correction replaces the stored status).
 */
export async function fetchAllAttendanceEntries(
  fetchPage: FetchAttendancePage,
  limit: number = EDGE_MATERIALIZATION_MAX_ROWS,
): Promise<StudentAttendanceEntry[]> {
  const rows = await fetchAllStableKeysetRows(fetchPage, {
    pageSize: PAGE_SIZE,
    context: "Student-report attendance history",
    limit,
  });
  return rows.map((row) => withEffectiveMark(row));
}
