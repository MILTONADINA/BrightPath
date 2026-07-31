import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { fetchAllAttendanceEntries } from "./attendance-entries.ts";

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

Deno.test("R97-49: report reads the canonical attendance pair with tenant scope", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const attendanceStart = source.indexOf("fetchAllAttendanceEntries");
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
    attendanceSource.includes('.eq("student_id", studentId)') &&
      attendanceSource.includes('.eq("tenant_id", tenantId)') &&
      attendanceSource.includes('.eq("attendance_record.tenant_id", tenantId)'),
    "service-role reads must scope both entry and parent record to the caller tenant",
  );
  assertEquals(
    /\.from\(\s*["']attendance["']\s*\)/.test(attendanceSource),
    false,
    "the legacy table is not populated by normal attendance marking",
  );
});
