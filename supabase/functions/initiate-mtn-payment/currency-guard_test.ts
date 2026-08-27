// Regression test: initiate-mtn-payment hardcoded `currency: "UGX"` on the MTN
// request-to-pay body while selecting only `total_amount` from the invoice —
// ignoring subscription_invoices.currency (schema default 'USD'). A 500.00 USD
// subscription invoice was therefore charged as 500 UGX (~USD $0.13), and
// because mtn-webhook reconciles by numeric amount only, the USD invoice was
// still marked paid. The fix fails closed on any non-UGX invoice.
//
// Run: deno test supabase/functions/initiate-mtn-payment/currency-guard_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  isMtnSupportedCurrency,
  MTN_SETTLEMENT_CURRENCY,
} from "./currency-guard.ts";

Deno.test("UGX invoices are chargeable via MTN", () => {
  assert(isMtnSupportedCurrency("UGX"));
  assert(isMtnSupportedCurrency("ugx")); // case-insensitive
  assert(isMtnSupportedCurrency("Ugx"));
  assert(isMtnSupportedCurrency(" UGX ")); // padded storage still settles
  assert(isMtnSupportedCurrency("\tugx\n"));
  assertEquals(MTN_SETTLEMENT_CURRENCY, "UGX");
});

Deno.test("non-UGX invoices are rejected (the USD undercharge bug)", () => {
  // The exact bug class: a USD invoice must NOT be charged as UGX.
  assertFalse(isMtnSupportedCurrency("USD"));
  assertFalse(isMtnSupportedCurrency("usd"));
  assertFalse(isMtnSupportedCurrency("KES"));
  assertFalse(isMtnSupportedCurrency("EUR"));
  assertFalse(isMtnSupportedCurrency("NGN"));
});

// REGRESSION (F1205): the guard used `(currency ?? MTN_SETTLEMENT_CURRENCY)`, so
// a NULL currency column became "UGX" and index.ts sent `Math.round(amount)` as // justified: historical forbidden spelling in regression prose only.
// whole UGX. NULL is a legal stored state (`currency TEXT DEFAULT 'USD'`,
// nullable in the baseline migration and in schema.prisma) whose canonical
// platform-billing meaning is USD (backend/src/finance/currency-default.ts
// PLATFORM_DEFAULT_CURRENCY, and COALESCE(currency,'USD') in the settlement
// RPC) — so a $500 debt was collected as UGX 500 (~$0.13).
Deno.test("null/undefined currency FAILS CLOSED (never assumed to be UGX)", () => {
  assertFalse(isMtnSupportedCurrency(null));
  assertFalse(isMtnSupportedCurrency(undefined));
  assertFalse(isMtnSupportedCurrency());
});

Deno.test("empty/blank currency fails closed (not silently treated as UGX)", () => {
  // An explicit empty value is ambiguous, so it is rejected and routed to card.
  assertFalse(isMtnSupportedCurrency(""));
  assertFalse(isMtnSupportedCurrency("   "));
});

Deno.test("non-string currency values fail closed", () => {
  assertFalse(isMtnSupportedCurrency(0 as unknown as string));
  assertFalse(isMtnSupportedCurrency({} as unknown as string));
});

// Lock in that the function actually WIRES the guard and no longer selects only
// total_amount / charges a currency-independent hardcoded UGX.
const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("index.ts selects invoice.currency and applies the guard", () => {
  // Assert the INVARIANT (currency is among the selected columns), not one
  // exact column ordering. The literal-string form of this assertion went red
  // the moment `status` was legitimately added to the same select, and because
  // nothing in CI ran the Deno suite, it stayed red and unnoticed instead of
  // being corrected.
  const invoiceSelect = src.match(/\.select\("total_amount[^"]*"\)/);
  assert(invoiceSelect, "the invoice select must fetch total_amount");
  assert(
    invoiceSelect[0].includes("currency"),
    `the invoice select must include currency, got: ${invoiceSelect[0]}`,
  );
  assert(
    src.includes("isMtnSupportedCurrency(invoice.currency)"),
    "the currency guard must be applied to the fetched invoice",
  );
  assertFalse(
    src.includes('.select("total_amount")'),
    "the currency-blind select must be gone",
  );
});
