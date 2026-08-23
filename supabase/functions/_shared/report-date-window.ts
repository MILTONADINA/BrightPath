/**
 * INV-TRUTH-006 — a report window a caller supplies MUST be validated and
 * bounded. `get-attendance-report` took `body.start_date` / `body.end_date`
 * through a presence check only (`if (!classSectionId || !startDate ||
 * !endDate)`) and interpolated them straight into
 * `.gte("attendance_records.date", startDate)`, so
 * `{"start_date":"1900-01-01","end_date":"2999-12-31"}` drove an exhaustive
 * pager whose total was entirely caller-controlled.
 *
 * The window is bounded to one academic year: attendance/report windows are
 * per-term or per-year in every UI that calls these functions
 * (apps/portal/src/components/reports/AttendanceReportCard.tsx binds two date
 * inputs). A wider request is REFUSED with a stated reason — never silently
 * clamped, which would answer a different question than the one asked.
 */

/** One academic year, inclusive of both endpoints. */
export const MAX_REPORT_WINDOW_DAYS = 366;

const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

export type ParsedDateWindow =
  | { ok: true; startDate: string; endDate: string }
  | { ok: false; error: string };

/** Strict UTC-midnight calendar day; rejects 2026-02-30 and friends. */
function calendarDay(value: unknown, name: string): string | null {
  if (typeof value !== "string" || !CALENDAR_DAY.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10) === value ? value : null;
}

export function parseReportDateWindow(
  rawStart: unknown,
  rawEnd: unknown,
  maxDays: number = MAX_REPORT_WINDOW_DAYS,
): ParsedDateWindow {
  const startDate = calendarDay(rawStart, "start_date");
  const endDate = calendarDay(rawEnd, "end_date");
  if (!startDate || !endDate) {
    return {
      ok: false,
      error: "start_date and end_date must be YYYY-MM-DD calendar dates",
    };
  }
  if (startDate > endDate) {
    return { ok: false, error: "start_date must be on or before end_date" };
  }
  const spanDays = Math.round(
    (Date.parse(`${endDate}T00:00:00.000Z`) -
      Date.parse(`${startDate}T00:00:00.000Z`)) / MS_PER_DAY,
  ) + 1;
  if (spanDays > maxDays) {
    return {
      ok: false,
      error:
        `Report window must not exceed ${maxDays} days; narrow start_date/end_date`,
    };
  }
  return { ok: true, startDate, endDate };
}
