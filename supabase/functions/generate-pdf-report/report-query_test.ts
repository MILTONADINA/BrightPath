import {
  assert,
  assertEquals,
  assertFalse,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  fetchAllReportRows,
  fetchStableReportRows,
  parseFinanceReportFilters,
} from "./report-query.ts";

const STUDENT = "11111111-1111-4111-8111-111111111111";
const indexSource = await Deno.readTextFile(
  new URL("./index.ts", import.meta.url),
);

Deno.test("finance filters accept snake/camel aliases and normalize dates", () => {
  assertEquals(
    parseFinanceReportFilters({
      start_date: "2026-07-01T12:34:00Z",
      endDate: "2026-07-31",
      student_id: STUDENT,
    }),
    {
      ok: true,
      filters: {
        startDate: "2026-07-01",
        endDate: "2026-07-31",
        studentId: STUDENT,
      },
    },
  );
});

Deno.test("finance filters reject lies instead of silently ignoring them", () => {
  assertEquals(parseFinanceReportFilters({ status: "pending" }), {
    ok: false,
    error: "Unsupported finance report filter: status",
  });
  assertEquals(parseFinanceReportFilters({ start_date: "2026-02-31" }), {
    ok: false,
    error: "start_date is not a real calendar date",
  });
  assertEquals(
    parseFinanceReportFilters({
      start_date: "2026-08-02",
      end_date: "2026-08-01",
    }),
    { ok: false, error: "start_date must be on or before end_date" },
  );
  assertEquals(parseFinanceReportFilters({ student_id: "not-a-uuid" }), {
    ok: false,
    error: "student_id must be a UUID",
  });
});

Deno.test("paged report reads include rows beyond the first server page", async () => {
  const source = Array.from({ length: 1001 }, (_, index) => index);
  const ranges: Array<[number, number]> = [];
  const rows = await fetchAllReportRows((from, to) => {
    ranges.push([from, to]);
    return Promise.resolve({ data: source.slice(from, to + 1), error: null });
  });

  assertEquals(rows.length, 1001);
  assertEquals(rows[1000], 1000);
  assertEquals(ranges, [[0, 999], [1000, 1999]]);
});

Deno.test("paged report reads fail closed on a resolved query error", async () => {
  await assertRejects(
    () =>
      fetchAllReportRows(() =>
        Promise.resolve({
          data: null,
          error: { message: "database unavailable" },
        })
      ),
    Error,
    "Report query failed: database unavailable",
  );
});

Deno.test("report materialization restarts after an inter-page generation change", async () => {
  const generations = [
    [{ id: "a", status: "pending" }, { id: "mixed", status: "paid" }],
    [{ id: "a", status: "paid" }, { id: "b", status: "paid" }],
    [{ id: "a", status: "paid" }, { id: "b", status: "paid" }],
  ];
  let pass = 0;
  const rows = await fetchStableReportRows(
    (from) => {
      const current = generations[Math.min(pass, generations.length - 1)];
      const data = from === 0 ? current : [];
      pass++;
      return Promise.resolve({ data, error: null });
    },
    1000,
    "Concurrent financial report",
  );
  assertEquals(rows, generations[2]);
  assertEquals(pass, 3);
});

Deno.test("continuously changing report generations fail closed", async () => {
  let generation = 0;
  await assertRejects(
    () =>
      fetchStableReportRows(
        () =>
          Promise.resolve({
            data: [{ id: "invoice", version: generation++ }],
            error: null,
          }),
        1000,
        "Churning financial report",
        50_000,
        3,
      ),
    Error,
    "changed while it was being materialized",
  );
});

Deno.test("attendance report pages the canonical entry/record source", () => {
  const attendanceCase = indexSource.slice(
    indexSource.indexOf('case "attendance"'),
    indexSource.indexOf('case "grades"'),
  );
  assert(
    attendanceCase.includes('.from("attendance_entries")') &&
      attendanceCase.includes("attendance_records!inner(date)") &&
      attendanceCase.includes("fetchStableReportRows("),
    "attendance reports must page current attendance entries joined to records",
  );
  assert(
    attendanceCase.includes('.eq("tenant_id", profile.tenant_id)') &&
      attendanceCase.includes(
        '.eq("attendance_record.tenant_id", profile.tenant_id)',
      ),
    "service-role reads must tenant-scope both canonical attendance tables",
  );
  assertFalse(
    attendanceCase.includes('.from("attendance")') ||
      attendanceCase.includes(".limit(500)"),
    "the dead legacy source and silent 500-row truncation must be absent",
  );
});

for (
  const [start, end, predicates] of [
    [
      'case "fee_collection"',
      'case "student_list"',
      ['.eq("student.tenant_id", profile.tenant_id)'],
    ],
    [
      'case "grades"',
      'case "financial"',
      [
        '.eq("student.tenant_id", profile.tenant_id)',
        '.eq("subject.tenant_id", profile.tenant_id)',
      ],
    ],
    [
      'case "financial"',
      "default:",
      ['.eq("student.tenant_id", profile.tenant_id)'],
    ],
  ] as const
) {
  Deno.test(`INV-TENANCY-004: ${start} scopes every embedded tenant relation`, () => {
    const block = indexSource.slice(
      indexSource.indexOf(start),
      indexSource.indexOf(end, indexSource.indexOf(start)),
    );
    for (const predicate of predicates) {
      assert(block.includes(predicate), `missing ${predicate}`);
    }
  });
}
