// INV-TRUTH-006 — the report window a caller supplies MUST be validated and
// bounded before it drives an exhaustive read.
//
// get-attendance-report checked `if (!classSectionId || !startDate ||
// !endDate)` — presence only, no format and no width — and passed both values
// verbatim into `.gte("attendance_records.date", startDate)` /
// `.lte("attendance_records.date", endDate)` behind `fetchAllPaginatedRows`.
// The read is narrowed to one section, but the DATE dimension, the only one
// that grows without bound, was entirely caller-controlled:
// {"start_date":"1900-01-01","end_date":"2999-12-31"} on a 50-student section
// pages ~100k embedded rows and nothing rejected it.
//
// Run:
//   deno test --no-lock --no-check --allow-read \
//     supabase/functions/_shared/report-date-window_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  MAX_REPORT_WINDOW_DAYS,
  parseReportDateWindow,
} from "./report-date-window.ts";

Deno.test("a real term window is accepted unchanged", () => {
  assertEquals(parseReportDateWindow("2026-08-01", "2026-08-14"), {
    ok: true,
    startDate: "2026-08-01",
    endDate: "2026-08-14",
  });
  // The inclusive maximum is exactly one academic year.
  const maximum = parseReportDateWindow("2026-01-01", "2026-12-31");
  assertEquals(maximum.ok, true);
});

Deno.test("a caller-widened window is REFUSED, never silently clamped", () => {
  const widened = parseReportDateWindow("1900-01-01", "2999-12-31");
  assertEquals(widened.ok, false);
  assert(
    !widened.ok && widened.error.includes(String(MAX_REPORT_WINDOW_DAYS)),
    "the refusal must state the bound the caller has to respect",
  );
  // A clamped window would answer a DIFFERENT question than the one asked.
  assertEquals("startDate" in widened, false);
});

Deno.test("only real calendar days reach the query", () => {
  for (
    const [start, end] of [
      ["2026-02-30", "2026-03-01"],
      ["not-a-date", "2026-03-01"],
      ["2026-03-01", ""],
      ["2026-03-01T00:00:00Z", "2026-03-02"],
      [null, "2026-03-02"],
      [20260301, "2026-03-02"],
    ] as Array<[unknown, unknown]>
  ) {
    const parsed = parseReportDateWindow(start, end);
    assertEquals(parsed.ok, false, `${String(start)}..${String(end)}`);
  }
});

Deno.test("an inverted window is refused", () => {
  const parsed = parseReportDateWindow("2026-08-14", "2026-08-01");
  assertEquals(parsed.ok, false);
  assert(!parsed.ok && parsed.error.includes("on or before"));
});

Deno.test("get-attendance-report bounds its window before reading rows", async () => {
  const src = await Deno.readTextFile(
    new URL("../get-attendance-report/index.ts", import.meta.url),
  );
  const validation = src.indexOf("parseReportDateWindow(");
  const read = src.indexOf("fetchAllStableKeysetRows(");
  assert(validation >= 0, "the window must be validated, not merely present");
  assert(
    read > validation,
    "the window must be bounded BEFORE the stable exhaustive read runs",
  );
  assert(
    !/const\s+startDate\s*=\s*body\./.test(src) &&
      !/const\s+endDate\s*=\s*body\./.test(src),
    "raw body dates must not reach the query",
  );
});
