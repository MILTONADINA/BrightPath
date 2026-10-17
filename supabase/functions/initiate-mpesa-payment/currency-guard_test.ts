// Regression test: initiate-mpesa-payment lacked the currency guard its MTN
// sibling has. It selected invoice.currency but never checked it before the
// STK push, and hardcoded `currency: "KES"` on the pending row. A 500.00 USD
// subscription invoice (subscription_invoices.currency schema-default 'USD')
// was therefore charged as 500 KES and, because mpesa-webhook reconciles the
// completed callback and marks the invoice paid, the USD invoice was settled
// for a fraction of its value. The fix fails closed on any non-KES invoice.
//
// Run: deno test supabase/functions/initiate-mpesa-payment/currency-guard_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  isMpesaSupportedCurrency,
  MPESA_SETTLEMENT_CURRENCY,
} from "./currency-guard.ts";

Deno.test("KES invoices are chargeable via M-Pesa", () => {
  assert(isMpesaSupportedCurrency("KES"));
  assert(isMpesaSupportedCurrency("kes")); // case-insensitive
  assert(isMpesaSupportedCurrency("Kes"));
  assert(isMpesaSupportedCurrency(" KES ")); // padded storage still settles
  assert(isMpesaSupportedCurrency("\tkes\n"));
  assertEquals(MPESA_SETTLEMENT_CURRENCY, "KES");
});

Deno.test("non-KES invoices are rejected (the USD undercharge bug)", () => {
  // The exact bug class: a USD invoice must NOT be charged as KES.
  assertFalse(isMpesaSupportedCurrency("USD"));
  assertFalse(isMpesaSupportedCurrency("usd"));
  assertFalse(isMpesaSupportedCurrency("UGX"));
  assertFalse(isMpesaSupportedCurrency("EUR"));
  assertFalse(isMpesaSupportedCurrency("NGN"));
});

// REGRESSION (F1204): the guard used `(currency ?? MPESA_SETTLEMENT_CURRENCY)`,
// so a NULL currency column became "KES" and authorized a live Daraja charge.
// NULL is a legal stored state (`currency TEXT DEFAULT 'USD'`, nullable in the
// baseline migration and in schema.prisma) and its canonical platform-billing
// meaning is USD (backend/src/finance/currency-default.ts
// PLATFORM_DEFAULT_CURRENCY, and COALESCE(currency,'USD') in the settlement
// RPC). Charging it as KES undercollects a USD subscription debt ~130x and the
// callback's paid-coverage guard then refuses to settle the payment it created.
Deno.test("null/undefined currency FAILS CLOSED (never assumed to be KES)", () => {
  assertFalse(isMpesaSupportedCurrency(null));
  assertFalse(isMpesaSupportedCurrency(undefined));
  assertFalse(isMpesaSupportedCurrency());
});

Deno.test("empty/blank currency fails closed (not silently treated as KES)", () => {
  // An explicit empty value is ambiguous, so it is rejected and routed to card.
  assertFalse(isMpesaSupportedCurrency(""));
  assertFalse(isMpesaSupportedCurrency("   "));
});

Deno.test("non-string currency values fail closed", () => {
  // A JSON column/RPC shape drift must not resolve to the settlement currency.
  assertFalse(isMpesaSupportedCurrency(0 as unknown as string));
  assertFalse(isMpesaSupportedCurrency({} as unknown as string));
});

// Lock in that the function actually WIRES the guard and returns the documented
// CURRENCY_NOT_SUPPORTED code so a non-KES invoice never reaches the STK push.
const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("index.ts selects invoice.currency and applies the guard", () => {
  assert(
    src.includes('.select("total_amount, currency, status")'),
    "the invoice select must include currency",
  );
  assert(
    src.includes("isMpesaSupportedCurrency(invoice.currency)"),
    "the currency guard must be applied to the fetched invoice",
  );
  assert(
    src.includes('code: "CURRENCY_NOT_SUPPORTED"'),
    "the guard must reject with the CURRENCY_NOT_SUPPORTED code",
  );
});
