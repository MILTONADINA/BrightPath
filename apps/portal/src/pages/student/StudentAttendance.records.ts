import { endOfMonth, format, startOfMonth } from "date-fns";
import { studentPortalService } from "@/lib/api/student-portal";

/**
 * BUG-05: the attendance page counted whatever the read returned, so a body
 * that was not the documented row list (the paged `{ data, meta }` envelope
 * before the read layer unwrapped it) crashed the screen with
 * `attendanceRecords.filter is not a function`.
 *
 * The backend projects each attendance entry as `{ status, date }`
 * (findStudentAttendanceRecords selects attendance_entries.status and
 * attendance_records.date) and lib/api/student-portal/attendance-pages.ts
 * already walks the `{ data, meta }` envelope. What is left to trust is the
 * row, so every row is checked here before the page counts it: a malformed body
 * must reach the retryable error state, never render as a fake day or a
 * fabricated 0% month.
 *
 * `status` stays a plain string on purpose: the page tolerates a status this
 * build does not know yet (it renders the raw label and leaves it out of the
 * rate) rather than hiding a real attendance day — see
 * tests/pages/attendance-excused-and-unknown.test.tsx.
 */
export interface StudentAttendanceWireRow {
  date: string;
  status: string;
}

const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isStatusText = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "";

/** A `@db.Date` calendar day: `YYYY-MM-DD` that really exists (no 2026-02-30). */
const isCalendarDay = (value: unknown): value is string => {
  if (typeof value !== "string" || !CALENDAR_DAY.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
};

export function parseStudentAttendanceRows(raw: unknown): StudentAttendanceWireRow[] {
  if (!Array.isArray(raw)) {
    throw new Error("Student attendance response was not a list of records");
  }
  return raw.map((row, index) => {
    if (!isRecord(row)) {
      throw new Error(`Student attendance record ${index} was not an object`);
    }
    if (!isStatusText(row.status)) {
      throw new Error(`Student attendance record ${index} had no status`);
    }
    if (!isCalendarDay(row.date)) {
      throw new Error(`Student attendance record ${index} had no valid calendar date`);
    }
    return { status: row.status, date: row.date };
  });
}

export interface StudentAttendanceMonthQuery {
  studentId: string;
  tenantId: string;
  month: Date;
}

/** One calendar month of the signed-in student's attendance, validated. */
export async function fetchStudentAttendanceMonth({
  studentId,
  tenantId,
  month,
}: StudentAttendanceMonthQuery): Promise<StudentAttendanceWireRow[]> {
  const rows = await studentPortalService.getAttendanceRecords(
    studentId,
    tenantId,
    format(startOfMonth(month), "yyyy-MM-dd"),
    format(endOfMonth(month), "yyyy-MM-dd")
  );
  return parseStudentAttendanceRows(rows);
}
