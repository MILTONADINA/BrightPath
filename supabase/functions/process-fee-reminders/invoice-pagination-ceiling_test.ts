// INV-TRUTH-006 — the fee-reminder invoice pager MUST carry a ceiling.
//
// THE BUG: `fetchAllReminderInvoiceCandidates` looped `for (;;)` accumulating
// every page into one array with no ceiling and no error path. Its own docstring
// explains why it pages (PostgREST caps at max_rows = 1000), but the page size
// bounds the DATABASE page, not the accumulated result. Schools bill an entire
// cohort on ONE `due_date`, and the caller's select carries a five-level embed
// (`student:students(..., profile:profiles(email, phone))`), so the memory a run
// materialises scales with tenant size. The only two outcomes were a complete
// array and the isolate dying mid-run — and because this is a cron that walks
// every rule, a death silently skips every tenant queued behind it.
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/process-fee-reminders/invoice-pagination-ceiling_test.ts
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  fetchAllReminderInvoiceCandidates,
  REMINDER_INVOICE_PAGE_SIZE,
} from "./invoice-pagination.ts";
import { MaterializationLimitExceededError } from "../_shared/materialization-limit.ts";

/**
 * A finite stand-in for an oversized cohort. It stays full long past the
 * injected ceiling, then ends so removing the guard fails instead of hanging
 * the mutation run forever.
 */
function endlessCohort() {
  let pagesServed = 0;
  return {
    pages: () => pagesServed,
    fetchPage: (from: number, to: number) => {
      pagesServed++;
      return Promise.resolve({
        data: Array.from({
          length: pagesServed <= 20 ? to - from + 1 : 1,
        }, (_, i) => ({
          id: `invoice-${from + i}`,
        })),
        error: null,
      });
    },
  };
}

Deno.test("INV-TRUTH-006: an endless cohort is refused, not paged forever", async () => {
  const cohort = endlessCohort();

  const error = await assertRejects(
    () =>
      fetchAllReminderInvoiceCandidates(
        cohort.fetchPage,
        "Fee-reminder invoice scan",
        REMINDER_INVOICE_PAGE_SIZE * 3, // injected ceiling: 300 rows
      ),
    MaterializationLimitExceededError,
  );

  assert(
    error.message.includes("narrow the request"),
    "the failure must name the remedy, not die silently",
  );
  assertEquals(error.context, "Fee-reminder invoice scan");
  assert(
    cohort.pages() <= 4,
    `the pager must stop AT the ceiling (${cohort.pages()} pages served)`,
  );
});

Deno.test("a cohort that fits is still aggregated across every page", async () => {
  // The ceiling must not reintroduce the truncation this helper exists to fix:
  // 250 invoices on one due_date still arrive complete.
  const source = Array.from({ length: 250 }, (_, i) => ({ id: `inv-${i}` }));
  const rows = await fetchAllReminderInvoiceCandidates((from, to) =>
    Promise.resolve({ data: source.slice(from, to + 1), error: null })
  );
  assertEquals(rows.length, 250);
  assertEquals(rows[249], { id: "inv-249" });
});

Deno.test("a resolved page error still fails the whole scan", async () => {
  // supabase-js resolves with { error }; the ceiling must not swallow it.
  await assertRejects(
    () =>
      fetchAllReminderInvoiceCandidates(() =>
        Promise.resolve({
          data: null,
          error: { message: "invoices timed out" },
        })
      ),
    Error,
    "Failed to fetch invoices: invoices timed out",
  );
});
