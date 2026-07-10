// Regression test: initiate-airtel-payment hardcoded `currency: "KES"` /
// `X-Currency: KES` on the Airtel collection body while selecting only
// `total_amount, status` from the invoice — ignoring
// subscription_invoices.currency (schema default 'USD'). A USD subscription
// invoice was therefore charged as KES, and because airtel-webhook reconciles
// by numeric amount only, the USD invoice was still marked paid. The fix fails
// closed on any non-KES invoice.
//
// Run: deno test supabase/functions/initiate-airtel-payment/currency-guard_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  AIRTEL_SETTLEMENT_CURRENCY,
  isAirtelSupportedCurrency,
} from "./currency-guard.ts";

Deno.test("KES invoices are chargeable via Airtel", () => {
  assert(isAirtelSupportedCurrency("KES"));
  assert(isAirtelSupportedCurrency("kes")); // case-insensitive
  assertEquals(AIRTEL_SETTLEMENT_CURRENCY, "KES");
});

Deno.test("non-KES invoices are rejected (the USD undercharge bug)", () => {
  // The exact bug class: a USD invoice must NOT be charged as KES.
  assertFalse(isAirtelSupportedCurrency("USD"));
  assertFalse(isAirtelSupportedCurrency("usd"));
  assertFalse(isAirtelSupportedCurrency("UGX"));
  assertFalse(isAirtelSupportedCurrency("EUR"));
  assertFalse(isAirtelSupportedCurrency("NGN"));
});

Deno.test("null/undefined currency defaults to KES (legacy invoices predating the column)", () => {
  assert(isAirtelSupportedCurrency(undefined));
  assert(isAirtelSupportedCurrency(null));
});

Deno.test("empty-string currency fails closed (not silently treated as KES)", () => {
  // An explicit empty value is ambiguous, so it is rejected and routed to card.
  assertFalse(isAirtelSupportedCurrency(""));
});

// Lock in that the function actually WIRES the guard and no longer selects only
// total_amount / status and charges a currency-independent hardcoded KES.
const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("index.ts selects invoice.currency and applies the guard", () => {
  assert(
    src.includes('.select("total_amount, currency, status")'),
    "the invoice select must include currency",
  );
  assert(
    src.includes("isAirtelSupportedCurrency(invoice.currency)"),
    "the currency guard must be applied to the fetched invoice",
  );
  assertFalse(
    src.includes('.select("total_amount, status")'),
    "the currency-blind select must be gone",
  );
});
