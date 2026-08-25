// INV-TRUTH-006 — an exhaustive edge pager MUST carry a ceiling the request
// cannot exceed, and exceeding it MUST be reported as an error.
//
// Before this fix every exhaustive read under supabase/functions bounded the
// DATABASE page and left the ACCUMULATED result unbounded:
//
//   _shared/paginated-read.ts:20  `for (let from = 0;; from += pageSize) { …
//       rows.push(...batch) }` — no accumulated-row check, no PayloadTooLarge
//       branch; inherited by get-attendance-report (caller-widenable date
//       range), get-class-performance and download-submissions.
//   generate-pdf-report/index.ts  five branches paging attendance_entries,
//       grades, students, payments and invoices with predicates that are tenant
//       + soft-delete only (attendance/grades accept NO narrowing at all, and
//       the finance date filters are optional), so the total is a pure function
//       of tenant size. The only two outcomes were a complete array or the
//       isolate dying.
//
// The backend has had `assertMaterializationWithinLimit` since R121 with 44
// call sites; nothing under supabase/functions had ever mentioned it.
//
// Run:
//   deno test --no-lock --no-check --allow-read \
//     supabase/functions/_shared/materialization-limit_test.ts
import {
  assert,
  assertEquals,
  assertRejects,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  assertMaterializationWithinLimit,
  boundedPageLoader,
  EDGE_MATERIALIZATION_MAX_ROWS,
  MaterializationLimitExceededError,
} from "./materialization-limit.ts";
import { fetchAllPaginatedRows } from "./paginated-read.ts";

const functionsDir = new URL("../", import.meta.url);

async function source(path: string): Promise<string> {
  return await Deno.readTextFile(new URL(path, functionsDir));
}

Deno.test("the ceiling refuses the page that would cross it, before it lands", () => {
  assertMaterializationWithinLimit(0, 10, "unit", 10);
  assertMaterializationWithinLimit(9, 1, "unit", 10);
  assertThrows(
    () => assertMaterializationWithinLimit(9, 2, "unit", 10),
    MaterializationLimitExceededError,
  );
  // A non-count is treated as over the limit, never trusted.
  assertThrows(
    () => assertMaterializationWithinLimit(Number.NaN, 1, "unit", 10),
    MaterializationLimitExceededError,
  );
  assertEquals(EDGE_MATERIALIZATION_MAX_ROWS, 200_000);
});

Deno.test("the refusal is a stated error, not a silent truncation", () => {
  const error = new MaterializationLimitExceededError("Grades report", 200_000);
  assert(error.message.includes("Grades report"));
  assert(error.message.includes("200000"));
  // Nothing internal reaches the caller.
  assertEquals(
    error.publicMessage,
    "This report is too large to generate; narrow the requested range",
  );
});

Deno.test("boundedPageLoader stops an unbounded pager mid-flight", async () => {
  let pagesRead = 0;
  // The source is FINITE on purpose: without the bound this loop must FAIL
  // observably rather than hang, or the check could never be mutation-proven.
  const loader = boundedPageLoader<{ id: number }>(
    (from) => {
      pagesRead += 1;
      return Promise.resolve({
        data: Array.from({ length: pagesRead <= 20 ? 10 : 1 }, (_, i) => ({
          id: from + i,
        })),
        error: null,
      });
    },
    "Unbounded report",
    25,
  );
  // The pager is the pre-fix, ceiling-free loop: it only ever stops on a short
  // page or on a throw. With the bound in place it stops on the throw.
  await assertRejects(
    async () => {
      for (let from = 0;; from += 10) {
        const page = await loader(from, from + 9);
        if ((page.data ?? []).length < 10) return;
      }
    },
    MaterializationLimitExceededError,
  );
  assertEquals(pagesRead, 3);
});

Deno.test("a query failure still belongs to the pager, not the ceiling", async () => {
  const loader = boundedPageLoader<{ id: number }>(
    () => Promise.resolve({ data: null, error: { message: "TAGGED_FAILURE" } }),
    "Failing report",
    1,
  );
  const page = await loader(0, 9);
  assertEquals(page.error, { message: "TAGGED_FAILURE" });
});

Deno.test("fetchAllPaginatedRows fails closed instead of paging forever", async () => {
  let pagesRead = 0;
  await assertRejects(
    () =>
      fetchAllPaginatedRows<{ id: number }>(
        (from) => {
          pagesRead += 1;
          // Finite, so removing the ceiling FAILS this test instead of hanging.
          return Promise.resolve({
            data: Array.from({ length: pagesRead <= 20 ? 500 : 1 }, (_, i) => ({
              id: from + i,
            })),
            error: null,
          });
        },
        500,
        "Class attendance report",
        1_200,
      ),
    MaterializationLimitExceededError,
  );
  // Two full pages materialised; the third was refused before it entered memory.
  assertEquals(pagesRead, 3);
});

Deno.test("routine reads are untouched by the ceiling", async () => {
  const rows = await fetchAllPaginatedRows<{ id: number }>(
    (from, to) =>
      Promise.resolve({
        data: Array.from({ length: 1001 }, (_, id) => ({ id })).slice(
          from,
          to + 1,
        ),
        error: null,
      }),
  );
  assertEquals(rows.length, 1001);
});

Deno.test("every exhaustive report read is wired through a ceiling", async () => {
  const pdfReport = await source("generate-pdf-report/index.ts");
  assertEquals(
    pdfReport.match(/fetchStableReportRows\(\s*\n\s*boundedPageLoader\(/g)
      ?.length,
    5,
    "all five generate-pdf-report branches must bound what they materialise",
  );
  const reportQuery = await source("generate-pdf-report/report-query.ts");
  assert(
    /fetchStableReportRows[\s\S]*?fetchAllReportRows\(/.test(reportQuery),
    "stable report reads must inherit the shared materialization ceiling",
  );
  assert(
    /MaterializationLimitExceededError/.test(pdfReport) &&
      /status:\s*413/.test(pdfReport),
    "generate-pdf-report must answer an over-ceiling report with a stated 413",
  );

  const attendance = await source("get-attendance-report/index.ts");
  assert(
    /fetchAllStableKeysetRows(?:ByIdBatches)?\(/.test(attendance) &&
      /MaterializationLimitExceededError/.test(attendance) &&
      /status:\s*413/.test(attendance),
    "get-attendance-report must answer an over-ceiling window with a stated 413",
  );

  // The shared pager is where the class lives: every consumer inherits it.
  const pager = await source("_shared/paginated-read.ts");
  assert(
    /assertMaterializationWithinLimit\(\s*rows\.length,\s*batch\.length/
      .test(pager),
    "fetchAllPaginatedRows must charge each page against the ceiling",
  );
});
