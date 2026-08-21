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

Deno.test("R97-49: attendance entry paging includes rows beyond one page", async () => {
  const rows = Array.from({ length: 101 }, (_, index) => ({
    status: index === 100 ? "absent" : "present",
  }));
  const ranges: Array<[number, number]> = [];

  const result = await fetchAllAttendanceEntries((from, to) => {
    ranges.push([from, to]);
    return Promise.resolve({ data: rows.slice(from, to + 1), error: null });
  });

  assertEquals(result.length, 101);
  assertEquals(result[100].status, "absent");
  assertEquals(ranges, [[0, 99], [100, 199]]);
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
    "attendance query failed",
  );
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
    lte(column, value) {
      calls.push(["lte", column, value]);
      return query;
    },
    order(column, options) {
      calls.push(["order", column, options]);
      return query;
    },
    range(from, to): PromiseLike<AttendancePageResult> {
      calls.push(["range", String(from), to]);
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

  await page(0, 99);

  assertEquals(calls, [
    ["eq", "student_id", "student-1"],
    ["eq", "tenant_id", "tenant-1"],
    ["eq", "attendance_record.tenant_id", "tenant-1"],
    ["gte", "attendance_record.date", "2026-01-05"],
    ["lte", "attendance_record.date", "2026-04-10"],
    ["order", "id", { ascending: true }],
    ["range", "0", 99],
  ]);
});

Deno.test("a cumulative report (no term) keeps reading the full history", async () => {
  const calls: FilterCall[] = [];
  const page = studentAttendancePage(() => recordingQuery(calls), {
    studentId: "student-1",
    tenantId: "tenant-1",
    bounds: termAttendanceBounds(null),
  });

  await page(0, 99);

  assertEquals(
    calls.filter(([op]) => op === "gte" || op === "lte"),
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
