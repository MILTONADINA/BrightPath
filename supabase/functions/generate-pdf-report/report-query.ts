import {
  assertMaterializationWithinLimit,
  EDGE_MATERIALIZATION_MAX_ROWS,
} from "../_shared/materialization-limit.ts";

export type FinanceReportFilters = {
  startDate: string | null;
  endDate: string | null;
  studentId: string | null;
};

export type ParsedFinanceReportFilters =
  | { ok: true; filters: FinanceReportFilters }
  | { ok: false; error: string };

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ALLOWED_FILTERS = new Set([
  "start_date",
  "startDate",
  "end_date",
  "endDate",
  "student_id",
  "studentId",
]);

function aliasedValue(
  raw: Record<string, unknown>,
  snake: string,
  camel: string,
): { value: unknown; error?: string } {
  const snakeValue = raw[snake];
  const camelValue = raw[camel];
  if (
    snakeValue !== undefined && camelValue !== undefined &&
    snakeValue !== camelValue
  ) {
    return { value: undefined, error: `${snake} and ${camel} conflict` };
  }
  return { value: snakeValue ?? camelValue };
}

function reportDate(
  value: unknown,
  name: string,
): { value: string | null; error?: string } {
  if (value === undefined || value === null || value === "") {
    return { value: null };
  }
  if (typeof value !== "string") {
    return { value: null, error: `${name} must be a date string` };
  }
  const date = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { value: null, error: `${name} must start with YYYY-MM-DD` };
  }
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    return { value: null, error: `${name} is not a real calendar date` };
  }
  return { value: date };
}

export function parseFinanceReportFilters(
  raw: unknown,
): ParsedFinanceReportFilters {
  if (raw === undefined || raw === null) {
    return {
      ok: true,
      filters: { startDate: null, endDate: null, studentId: null },
    };
  }
  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "filters must be an object" };
  }
  const record = raw as Record<string, unknown>;
  const unsupported = Object.keys(record).find((key) =>
    !ALLOWED_FILTERS.has(key)
  );
  if (unsupported) {
    return {
      ok: false,
      error: `Unsupported finance report filter: ${unsupported}`,
    };
  }

  const startAlias = aliasedValue(record, "start_date", "startDate");
  const endAlias = aliasedValue(record, "end_date", "endDate");
  const studentAlias = aliasedValue(record, "student_id", "studentId");
  const aliasError = startAlias.error ?? endAlias.error ?? studentAlias.error;
  if (aliasError) return { ok: false, error: aliasError };

  const start = reportDate(startAlias.value, "start_date");
  const end = reportDate(endAlias.value, "end_date");
  if (start.error || end.error) {
    return { ok: false, error: start.error ?? end.error! };
  }
  if (start.value && end.value && start.value > end.value) {
    return { ok: false, error: "start_date must be on or before end_date" };
  }

  const studentValue = studentAlias.value;
  const studentId =
    studentValue === undefined || studentValue === null || studentValue === ""
      ? null
      : typeof studentValue === "string" && UUID.test(studentValue)
      ? studentValue
      : null;
  if (
    studentValue !== undefined && studentValue !== null &&
    studentValue !== "" && !studentId
  ) {
    return { ok: false, error: "student_id must be a UUID" };
  }

  return {
    ok: true,
    filters: { startDate: start.value, endDate: end.value, studentId },
  };
}

type ReportPage<T> = { data: T[] | null; error: unknown };

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    return String(error.message);
  }
  return String(error);
}

/**
 * Accumulate every page of a report query.
 *
 * INV-TRUTH-006: `pageSize` bounds the DATABASE page, NOT the accumulated
 * result. Without the ceiling below this loop had exactly two outcomes — a
 * complete array, or an out-of-memory death of the isolate — because the total
 * is a pure function of tenant size (attendance/grades/payments/invoices are
 * monotonically growing ledgers) or of the caller-supplied `start_date` /
 * `end_date` range. All five report branches route through here, so this is the
 * one place the ceiling has to live.
 *
 * The ceiling is a module constant shared with every other edge pager
 * (`_shared/materialization-limit.ts`) and is NOT reachable from a request; the
 * `limit` parameter exists so tests can exercise the enforcement branch. Going
 * over it raises `MaterializationLimitExceededError` — a stated "narrow the
 * request" failure, never a silently truncated report.
 */
export async function fetchAllReportRows<T>(
  loadPage: (from: number, to: number) => PromiseLike<ReportPage<T>>,
  pageSize = 1000,
  context = "PDF report query",
  limit: number = EDGE_MATERIALIZATION_MAX_ROWS,
): Promise<T[]> {
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 1000) {
    throw new Error("Report page size must be between 1 and 1000");
  }
  const rows: T[] = [];
  for (let from = 0;; from += pageSize) {
    const page = await loadPage(from, from + pageSize - 1);
    if (page.error) {
      throw new Error(`Report query failed: ${errorText(page.error)}`);
    }
    const batch = page.data ?? [];
    // Fail closed BEFORE the page enters memory, never after.
    assertMaterializationWithinLimit(rows.length, batch.length, context, limit);
    rows.push(...batch);
    if (batch.length < pageSize) return rows;
  }
}

export class ReportSnapshotChangedError extends Error {
  constructor(context: string) {
    super(`${context} changed while it was being materialized`);
    this.name = "ReportSnapshotChangedError";
  }
}

/**
 * Optimistic snapshot validation for Edge/PostgREST, which cannot hold one SQL
 * transaction across HTTP pages. Two consecutive complete, identically ordered
 * materializations must match byte-for-byte. A write between pages therefore
 * causes a restart; continuous churn fails closed rather than returning a
 * plausible mixture of database generations.
 */
export async function fetchStableReportRows<T>(
  loadPage: (from: number, to: number) => PromiseLike<ReportPage<T>>,
  pageSize = 1000,
  context = "PDF report query",
  limit: number = EDGE_MATERIALIZATION_MAX_ROWS,
  maxPasses = 3,
): Promise<T[]> {
  if (!Number.isInteger(maxPasses) || maxPasses < 2) {
    throw new Error("Stable report reads require at least two passes");
  }
  let prior: T[] | null = null;
  let priorEncoding: string | null = null;
  for (let pass = 0; pass < maxPasses; pass++) {
    const current = await fetchAllReportRows(
      loadPage,
      pageSize,
      context,
      limit,
    );
    const encoding = JSON.stringify(current);
    if (priorEncoding !== null && encoding === priorEncoding) return current;
    prior = current;
    priorEncoding = encoding;
  }
  // Retain `prior` in the control flow so future diagnostics can safely attach
  // row counts without ever returning the unstable materialization.
  void prior;
  throw new ReportSnapshotChangedError(context);
}
