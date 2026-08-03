import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  fetchAllReportRows,
  parseFinanceReportFilters,
} from "./report-query.ts";

const STUDENT = "11111111-1111-4111-8111-111111111111";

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
