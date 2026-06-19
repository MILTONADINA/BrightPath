// Regression test (R75): create-stripe-payment-intent converted EVERY currency
// to the Stripe smallest unit with an unconditional `Math.round(amount * 100)`.
// For Stripe ZERO-DECIMAL currencies (the smallest unit IS the major unit — no
// minor unit) that multiplies the charge 100x. BrightPath serves 54 African
// countries; affected currencies include UGX, RWF, XOF, XAF, KMF, GNF, MGA,
// DJF, BIF (a 50,000 UGX invoice would have charged 5,000,000 UGX).
//
// toStripeAmount mirrors the backend's toStripeMinorUnit
// (backend/src/finance/finance-gateway-invoice.helper.ts) exactly: zero-decimal
// -> no x100, three-decimal -> x1000 to nearest 10, everything else -> x100.
//
// Run: deno test supabase/functions/_shared/stripe-amount_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  fromStripeAmount,
  STRIPE_ZERO_DECIMAL,
  toStripeAmount,
} from "./stripe-amount.ts";

Deno.test("two-decimal currencies multiply by 100", () => {
  assertEquals(toStripeAmount(100, "usd"), 10000);
  assertEquals(toStripeAmount(1500.5, "kes"), 150050); // KES default is 2-decimal
  assertEquals(toStripeAmount(9.99, "eur"), 999);
});

Deno.test("zero-decimal currencies are NOT multiplied (the 100x African overcharge)", () => {
  // The exact bug class: a 50,000 UGX invoice must charge 50,000, not 5,000,000.
  assertEquals(toStripeAmount(50000, "ugx"), 50000);
  assertEquals(toStripeAmount(2500, "rwf"), 2500);
  assertEquals(toStripeAmount(10000, "xof"), 10000);
  assertEquals(toStripeAmount(750, "xaf"), 750);
  assertEquals(toStripeAmount(123.6, "jpy"), 124); // rounds, no x100
});

Deno.test("three-decimal currencies multiply by 1000 to the nearest 10", () => {
  assertEquals(toStripeAmount(10, "bhd"), 10000);
  assertEquals(toStripeAmount(1.234, "kwd"), 1230); // 1234 -> nearest 10
});

Deno.test("currency matching is case-insensitive and tolerates empty/undefined", () => {
  assertEquals(toStripeAmount(50000, "UGX"), 50000);
  assertEquals(toStripeAmount(10, ""), 1000);
  assertEquals(toStripeAmount(10, undefined as unknown as string), 1000);
});

// --- fromStripeAmount (read-side, R75 follow-up) -------------------------------
// The mirror bug: stripe-webhook recorded a refund as `amount_refunded / 100`
// for EVERY currency. Stripe reports `amount_refunded` in the smallest unit, but
// zero-decimal currencies have no minor unit, so /100 under-records the refund
// 100x (a 50,000 UGX refund recorded as 500).

Deno.test("fromStripeAmount: two-decimal currencies divide by 100", () => {
  assertEquals(fromStripeAmount(10000, "usd"), 100);
  assertEquals(fromStripeAmount(150050, "kes"), 1500.5);
  assertEquals(fromStripeAmount(999, "eur"), 9.99);
});

Deno.test("fromStripeAmount: zero-decimal currencies are NOT divided (the 100x under-record)", () => {
  // The exact bug class: a 50,000 UGX refund must record 50,000, not 500.
  assertEquals(fromStripeAmount(50000, "ugx"), 50000);
  assertEquals(fromStripeAmount(2500, "rwf"), 2500);
  assertEquals(fromStripeAmount(10000, "xof"), 10000);
  assertEquals(fromStripeAmount(750, "xaf"), 750);
  assertEquals(fromStripeAmount(124, "jpy"), 124);
});

Deno.test("fromStripeAmount: three-decimal currencies divide by 1000", () => {
  assertEquals(fromStripeAmount(10000, "bhd"), 10);
  assertEquals(fromStripeAmount(1230, "kwd"), 1.23);
});

Deno.test("fromStripeAmount: case-insensitive and tolerates empty/undefined", () => {
  assertEquals(fromStripeAmount(50000, "UGX"), 50000);
  assertEquals(fromStripeAmount(1000, ""), 10);
  assertEquals(fromStripeAmount(1000, undefined as unknown as string), 10);
});

Deno.test("round-trip: fromStripeAmount(toStripeAmount(x, c), c) === x", () => {
  // Zero-decimal: a whole-unit UGX amount survives both directions.
  assertEquals(fromStripeAmount(toStripeAmount(50000, "ugx"), "ugx"), 50000);
  // Two-decimal: a 2dp USD amount survives both directions.
  assertEquals(fromStripeAmount(toStripeAmount(99.99, "usd"), "usd"), 99.99);
});

Deno.test("zero-decimal set matches the canonical Stripe list", () => {
  for (
    const c of [
      "bif",
      "clp",
      "djf",
      "gnf",
      "jpy",
      "kmf",
      "krw",
      "mga",
      "pyg",
      "rwf",
      "ugx",
      "vnd",
      "vuv",
      "xaf",
      "xof",
      "xpf",
    ]
  ) {
    assert(STRIPE_ZERO_DECIMAL.has(c), `${c} should be zero-decimal`);
  }
  assertEquals(STRIPE_ZERO_DECIMAL.size, 16);
});
