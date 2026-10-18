// INV-TRUTH-006 — generate-pdf-report's pager MUST carry a ceiling.
//
// THE BUG: `fetchAllReportRows` looped `for (let from = 0;; from += pageSize)`
// and pushed every page into one array. `pageSize` (max 1000) bounded the
// DATABASE page, never the accumulated result, so the total was a pure function
// of tenant size — attendance, grades, payments and invoices are monotonically
// growing ledgers — or of the caller-supplied `start_date`/`end_date` range.
// All five report branches (index.ts:206, 262, 308, 345, 387) route through it,
// so no report type could fail at a stated ceiling: the only two outcomes were
// a complete array and an out-of-memory death of the isolate, surfacing as the
// generic 500 rather than "too many rows, narrow the request".
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/generate-pdf-report/report-ceiling_test.ts
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { fetchAllReportRows } from "./report-query.ts";
import {
  EDGE_MATERIALIZATION_MAX_ROWS,
  MaterializationLimitExceededError,
} from "../_shared/materialization-limit.ts";

/**
 * A finite stand-in for an oversized ledger. It stays full long past the
 * injected ceiling, then ends so removing the guard fails instead of hanging
 * the mutation run forever.
 */
function endlessLedger(pageSize: number) {
  let pagesServed = 0;
  return {
    pages: () => pagesServed,
    loadPage: (from: number, to: number) => {
      pagesServed++;
      return Promise.resolve({
        data: Array.from({
          length: pagesServed <= 20 ? to - from + 1 : 1,
        }, (_, i) => from + i),
        error: null,
      });
    },
    pageSize,
  };
}

Deno.test("INV-TRUTH-006: an endless ledger is refused, not paged forever", async () => {
  const ledger = endlessLedger(100);

  const error = await assertRejects(
    () =>
      fetchAllReportRows(
        ledger.loadPage,
        ledger.pageSize,
        "Fee collection report",
        250, // injected ceiling: the branch itself is what is under test
      ),
    MaterializationLimitExceededError,
  );

  assert(
    error.message.includes("narrow the request"),
    "the failure must name the remedy the caller has",
  );
  assertEquals(error.limit, 250);
  assertEquals(error.context, "Fee collection report");
  assert(
    ledger.pages() <= 3,
    `the pager must stop AT the ceiling, not keep reading (${ledger.pages()} pages)`,
  );
});

Deno.test("INV-TRUTH-006: the ceiling stops the read BEFORE the page is materialised", async () => {
  // 250-row ceiling, 100-row pages: page 3 would take the total to 300, so it
  // must be refused rather than pushed and then noticed.
  const seen: Array<[number, number]> = [];
  await assertRejects(
    () =>
      fetchAllReportRows(
        (from, to) => {
          seen.push([from, to]);
          return Promise.resolve({
            data: Array.from({ length: to - from + 1 }, (_, i) => from + i),
            error: null,
          });
        },
        100,
        "Attendance report",
        250,
      ),
    MaterializationLimitExceededError,
  );
  assertEquals(seen, [[0, 99], [100, 199], [200, 299]]);
});

Deno.test("a report that fits is still returned complete", async () => {
  // The ceiling must not truncate: a 1001-row report still arrives whole.
  const source = Array.from({ length: 1001 }, (_, i) => i);
  const rows = await fetchAllReportRows((from, to) =>
    Promise.resolve({ data: source.slice(from, to + 1), error: null })
  );
  assertEquals(rows.length, 1001);
  assertEquals(rows[1000], 1000);
});

Deno.test("the ceiling is a module constant, NOT reachable from a request", async () => {
  // A request-widenable ceiling is no ceiling. index.ts must never thread a
  // caller value into the limit parameter.
  const indexSource = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assertEquals(
    /fetchAllReportRows\([\s\S]{0,2000}?\bfilters\.[A-Za-z]+\s*\)\s*;/.test(
      indexSource.replace(/\n/g, "\n"),
    ) && /fetchAllReportRows\([^)]*filters\./.test(indexSource),
    false,
    "no report filter may be passed as the materialisation limit",
  );
  assert(
    Number.isSafeInteger(EDGE_MATERIALIZATION_MAX_ROWS) &&
      EDGE_MATERIALIZATION_MAX_ROWS > 0,
    "the shared edge ceiling must be a positive integer constant",
  );
});
