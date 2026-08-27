// Stripe's provider API exponent is not always the same as ISO display
// precision. In particular, UGX is whole-only but Stripe retains a two-place
// compatibility representation; KES and TZS are ordinary two-decimal API
// currencies. Exact tagged values below guard both directions.
//
// Run: deno test supabase/functions/_shared/stripe-amount_test.ts
import {
  assert,
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  fromStripeAmount,
  STRIPE_ZERO_DECIMAL,
  stripeAmountToDecimal,
  toStripeAmount,
} from "./stripe-amount.ts";

Deno.test("R101 money3: KES, TZS, and USD use Stripe's two-decimal API exponent", () => {
  assertEquals(toStripeAmount("100", "usd"), 10000);
  assertEquals(toStripeAmount("5000", "kes"), 500000);
  assertEquals(toStripeAmount("2250", "tzs"), 225000);
  assertEquals(toStripeAmount("9.99", "eur"), 999);
});

Deno.test("R101 money3: UGX uses Stripe's two-place compatibility representation", () => {
  // 50,000.00 ledger UGX must be API integer 5,000,000, which Stripe charges as
  // exactly 50,000 UGX. Fractions are rejected separately because UGX is whole-only.
  assertEquals(toStripeAmount("50000", "ugx"), 5000000);
});

Deno.test("true zero-decimal currencies are not multiplied", () => {
  assertEquals(toStripeAmount("2500", "rwf"), 2500);
  assertEquals(toStripeAmount("10000", "xof"), 10000);
  assertEquals(toStripeAmount("750", "xaf"), 750);
  assertThrows(() => toStripeAmount("123.6", "jpy"));
});

Deno.test("three-decimal currencies multiply by 1000 to the nearest 10", () => {
  assertEquals(toStripeAmount("10", "bhd"), 10000);
  assertThrows(() => toStripeAmount("1.234", "kwd"));
});

Deno.test("currency matching is case-insensitive and tolerates empty/undefined", () => {
  assertEquals(toStripeAmount("50000", "UGX"), 5000000);
  assertEquals(toStripeAmount("10", ""), 1000);
  assertEquals(toStripeAmount("10", undefined as unknown as string), 1000);
});

Deno.test("Stripe minor units stop exactly at the JavaScript safe-integer boundary", () => {
  assertEquals(
    toStripeAmount("90071992547409.91", "usd"),
    Number.MAX_SAFE_INTEGER,
  );
  assertThrows(() => toStripeAmount("90071992547409.92", "usd"));
});

// --- fromStripeAmount (read-side, R75 follow-up) -------------------------------
// Refunds use the same provider exponent as charges and return Decimal strings.

Deno.test("fromStripeAmount: two-decimal currencies divide by 100", () => {
  assertEquals(fromStripeAmount(10000, "usd"), "100.00");
  assertEquals(fromStripeAmount(999, "eur"), "9.99");
});

Deno.test("R101 money3: KES/TZS/UGX provider refunds return exact Decimal strings", () => {
  assertEquals(fromStripeAmount(5_000_000, "ugx"), "50000.00");
  assertEquals(fromStripeAmount(500_000, "kes"), "5000.00");
  assertEquals(fromStripeAmount(225_000, "tzs"), "2250.00");
});

Deno.test("whole-only two-place currencies reject provider fractional residue", () => {
  assertThrows(() => fromStripeAmount(101, "ugx"));
  assertThrows(() => stripeAmountToDecimal(1, "ISK"));
  assertEquals(fromStripeAmount(100, "UGX"), "1.00");
  assertEquals(fromStripeAmount(12_300, "isk"), "123.00");
});

Deno.test("fromStripeAmount: true zero-decimal currencies are not divided", () => {
  assertEquals(fromStripeAmount(2500, "rwf"), "2500.00");
  assertEquals(fromStripeAmount(10000, "xof"), "10000.00");
  assertEquals(fromStripeAmount(750, "xaf"), "750.00");
  assertEquals(fromStripeAmount(124, "jpy"), "124.00");
});

Deno.test("fromStripeAmount: three-decimal values canonicalise exactly to ledger scale", () => {
  assertEquals(fromStripeAmount(10000, "bhd"), "10.00");
  assertEquals(fromStripeAmount(1230, "kwd"), "1.23");
  assertThrows(() => fromStripeAmount(1234, "kwd"));
});

Deno.test("fromStripeAmount: case-insensitive and tolerates empty/undefined", () => {
  assertEquals(fromStripeAmount(5_000_000, "UGX"), "50000.00");
  assertEquals(fromStripeAmount(1000, ""), "10.00");
  assertEquals(fromStripeAmount(1000, undefined as unknown as string), "10.00");
});

Deno.test("round-trip: fromStripeAmount(toStripeAmount(x, c), c) === x", () => {
  // Whole-only UGX survives Stripe's two-place compatibility representation.
  assertEquals(
    fromStripeAmount(toStripeAmount("50000", "ugx"), "ugx"),
    "50000.00",
  );
  // Two-decimal: a 2dp USD amount survives both directions.
  assertEquals(
    fromStripeAmount(toStripeAmount("99.99", "usd"), "usd"),
    "99.99",
  );
});

Deno.test("stripeAmountToDecimal returns exact PostgreSQL Decimal strings", () => {
  assertEquals(stripeAmountToDecimal(500_000, "kes"), "5000.00");
  assertEquals(stripeAmountToDecimal(5_000_000, "ugx"), "50000.00");
  assertEquals(stripeAmountToDecimal(225_000, "tzs"), "2250.00");
  assertEquals(stripeAmountToDecimal(13_709, "usd"), "137.09");
  assertEquals(stripeAmountToDecimal(12_340, "bhd"), "12.34");
});

Deno.test("zero-decimal set includes the BrightPath provider currency contract", () => {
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
      "vnd",
      "vuv",
      "xaf",
      "xof",
      "xpf",
    ]
  ) {
    assert(STRIPE_ZERO_DECIMAL.has(c), `${c} should be zero-decimal`);
  }
  assertEquals(STRIPE_ZERO_DECIMAL.size, 15);
});
