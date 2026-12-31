import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  AttendancePageResult,
  AttendanceQuery,
  fetchAllAttendanceEntries,
  studentAttendancePage,
  termAttendanceBounds,
} from "./attendance-entries.ts";
import { MaterializationLimitExceededError } from "../_shared/materialization-limit.ts";

Deno.test("R97-49: attendance entry paging includes rows beyond one page", async () => {
  const rows = Array.from({ length: 101 }, (_, index) => ({
    id: String(index).padStart(3, "0"),
    status: index === 100 ? "absent" : "present",
  }));
  const cursors: Array<string | null> = [];

  const result = await fetchAllAttendanceEntries((afterId, _cutoff, size) => {
    cursors.push(afterId);
    return Promise.resolve({
      data: rows.filter((row) => afterId === null || row.id > afterId).slice(
        0,
        size,
      ),
      error: null,
    });
  });

  assertEquals(result.length, 101);
  assertEquals(result[100].status, "absent");
  assertEquals(cursors, [null, "099", null, "099"]);
});

Deno.test("R97-49: a resolved PostgREST attendance error fails closed", async () => {
  await assertRejects(
    () =>
      fetchAllAttendanceEntries(() =>
        Promise.resolve({
          data: null,
          error: { message: "relation unavailable" },
        })
      ),
    Error,
    "Stable report query failed",
  );
});

Deno.test("INV-TRUTH-006: an oversized attendance history fails at the hard ceiling", async () => {
  let pages = 0;
  const error = await assertRejects(
    () =>
      fetchAllAttendanceEntries((afterId, _cutoff, size) => {
        pages++;
        const start = afterId === null ? 0 : Number(afterId) + 1;
        return Promise.resolve({
          data: Array.from({ length: size }, (_, offset) => ({
            id: String(start + offset).padStart(4, "0"),
            status: "present",
          })),
          error: null,
        });
      }, 250),
    MaterializationLimitExceededError,
  );

  assertEquals(error.context, "Student-report attendance history");
  assertEquals(pages, 3);
});

type FilterCall = [string, string, unknown];

/** Records every predicate the builder is asked for. */
function recordingQuery(calls: FilterCall[]): AttendanceQuery {
  const query: AttendanceQuery = {
    eq(column, value) {
      calls.push(["eq", column, value]);
      return query;
    },
    gte(column, value) {
      calls.push(["gte", column, value]);
      return query;
    },
    gt(column, value) {
      calls.push(["gt", column, value]);
      return query;
    },
    lte(column, value) {
      calls.push(["lte", column, value]);
      return query;
    },
    order(column, options) {
      calls.push(["order", column, options]);
      return query;
    },
    limit(count): PromiseLike<AttendancePageResult> {
      calls.push(["limit", "count", count]);
      return Promise.resolve({ data: [], error: null });
    },
  };
  return query;
}

Deno.test("INV-CONTRACT-006: a term-scoped report bounds attendance by the term's days", async () => {
  const calls: FilterCall[] = [];
  const page = studentAttendancePage(() => recordingQuery(calls), {
    studentId: "student-1",
    tenantId: "tenant-1",
    bounds: termAttendanceBounds({
      start_date: "2026-01-05",
      end_date: "2026-04-10",
    }),
  });

  await page(null, "2026-08-25T00:00:00.000Z", 100);

  assertEquals(calls, [
    ["eq", "student_id", "student-1"],
    ["eq", "tenant_id", "tenant-1"],
    ["eq", "attendance_record.tenant_id", "tenant-1"],
    ["eq", "attendance_entry_corrections.tenant_id", "tenant-1"],
    ["lte", "created_at", "2026-08-25T00:00:00.000Z"],
    ["gte", "attendance_record.date", "2026-01-05"],
    ["lte", "attendance_record.date", "2026-04-10"],
    ["order", "id", { ascending: true }],
    ["limit", "count", 100],
  ]);
});

Deno.test("a cumulative report (no term) keeps reading the full history", async () => {
  const calls: FilterCall[] = [];
  const page = studentAttendancePage(() => recordingQuery(calls), {
    studentId: "student-1",
    tenantId: "tenant-1",
    bounds: termAttendanceBounds(null),
  });

  await page(null, "2026-08-25T00:00:00.000Z", 100);

  assertEquals(
    calls.filter(([, column]) => column === "attendance_record.date"),
    [],
  );
  assertEquals(calls[0], ["eq", "student_id", "student-1"]);
});

Deno.test("@db.Date term bounds are calendar days, never shifted by a timezone", () => {
  assertEquals(
    termAttendanceBounds({
      start_date: "2026-01-05",
      end_date: "2026-04-10",
    }),
    { start: "2026-01-05", end: "2026-04-10" },
  );
  // A timestamp-shaped value names the same calendar day; nothing is converted.
  assertEquals(
    termAttendanceBounds({
      start_date: "2026-01-05T00:00:00+00:00",
      end_date: new Date("2026-04-10T00:00:00Z"),
    }),
    { start: "2026-01-05", end: "2026-04-10" },
  );
  // A half-open term still bounds the side it knows.
  assertEquals(
    termAttendanceBounds({ start_date: "2026-01-05", end_date: null }),
    { start: "2026-01-05", end: null },
  );
  assertEquals(termAttendanceBounds(null), { start: null, end: null });
  assertEquals(termAttendanceBounds({ start_date: "not-a-date" }), {
    start: null,
    end: null,
  });
});

Deno.test("R97-49: report reads the canonical attendance pair with tenant scope", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const attendanceStart = source.indexOf("studentAttendancePage(");
  const attendanceSource = source.slice(attendanceStart);

  assert(
    attendanceStart >= 0 &&
      attendanceSource.includes('.from("attendance_entries")'),
    "reports must read the entries written by current attendance workflows",
  );
  assert(
    attendanceSource.includes("attendance_records!inner(date)"),
    "each status must join its canonical attendance record/date",
  );
  assert(
    attendanceSource.includes("{ studentId, tenantId, bounds: termBounds }"),
    "service-role reads must scope entry + parent record to the caller tenant and the requested term",
  );
  assertEquals(
    /\.from\(\s*["']attendance["']\s*\)/.test(attendanceSource),
    false,
    "the legacy table is not populated by normal attendance marking",
  );
});

Deno.test("INV-CONTRACT-006: an unresolvable term never renders as lifetime attendance", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const termRead = source.indexOf('.from("terms")');
  assert(termRead >= 0, "a term-labelled report must resolve its term");
  const guard = source.slice(
    termRead,
    source.indexOf("studentAttendancePage("),
  );
  assert(guard.includes('.eq("tenant_id", tenantId)'));
  assert(guard.includes("if (termError)"));
  assert(guard.includes('error: "Term not found"'));
  assert(guard.includes("termBounds = termAttendanceBounds(term)"));
});

Deno.test("BP-ATTENDANCE-CORRECT-001: the student report counts the corrected mark", async () => {
  const row = {
    id: "001",
    status: "absent",
    organization_id: "school-1",
    attendance_entry_corrections: [
      { status: "present", version_no: 3, organization_id: "school-1" },
      { status: "late", version_no: 2, organization_id: "school-1" },
    ],
  };

  const result = await fetchAllAttendanceEntries((afterId) =>
    Promise.resolve({ data: afterId === null ? [row] : [], error: null })
  );

  assertEquals(result.map((entry) => entry.status), ["present"]);
});
