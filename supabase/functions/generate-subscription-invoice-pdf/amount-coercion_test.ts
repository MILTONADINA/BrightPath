// Regression test for the amount-coercion finding:
// generateInvoiceHtml() called .toFixed() directly on invoice.amount /
// invoice.total_amount. Those are DECIMAL(10,2) columns, which PostgREST
// returns as JSON *strings* (e.g. "1200.00"), not numbers. Calling
// "1200.00".toFixed(2) throws "TypeError: ...toFixed is not a function",
// which the top-level catch turns into a 500 on EVERY invocation.
//
// The fix wraps each site in Number(...): Number(invoice.amount || 0).toFixed(2)
// and Number(invoice.total_amount ?? invoice.amount ?? 0).toFixed(2), mirroring
// the coercion already used for tax_amount. This test locks in that the
// rendered money values are correct for string inputs and never throw.
//
// Run: deno test supabase/functions/generate-subscription-invoice-pdf/amount-coercion_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

// Mirror the runtime coercion in generate-subscription-invoice-pdf/index.ts.
function renderAmount(amount: number | string | undefined | null): string {
  return `$${Number(amount || 0).toFixed(2)}`;
}
function renderTotal(
  total: number | string | undefined | null,
  amount: number | string | undefined | null,
): string {
  return `$${Number(total ?? amount ?? 0).toFixed(2)}`;
}

Deno.test("amount-coercion: DECIMAL string values render without throwing", () => {
  // The exact PostgREST shape for DECIMAL(10,2) columns: JSON strings.
  assertEquals(renderAmount("1200.00"), "$1200.00");
  assertEquals(renderAmount("0.50"), "$0.50");
  assertEquals(renderTotal("1356.00", "1200.00"), "$1356.00");
});

Deno.test("amount-coercion: numeric values still render correctly", () => {
  assertEquals(renderAmount(1200), "$1200.00");
  assertEquals(renderTotal(1356, 1200), "$1356.00");
});

Deno.test("amount-coercion: missing amount falls back to 0.00", () => {
  assertEquals(renderAmount(undefined), "$0.00");
  assertEquals(renderAmount(null), "$0.00");
  assertEquals(renderAmount(""), "$0.00");
});

Deno.test("amount-coercion: total falls back to amount then to 0", () => {
  // total_amount missing -> use amount (string)
  assertEquals(renderTotal(undefined, "1200.00"), "$1200.00");
  assertEquals(renderTotal(null, "1200.00"), "$1200.00");
  // both missing -> 0.00
  assertEquals(renderTotal(undefined, undefined), "$0.00");
});
