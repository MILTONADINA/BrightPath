// Stripe expects the charge amount in the currency's smallest unit, but the
// multiplier is NOT always 100. ZERO-DECIMAL currencies have no minor unit and
// are billed in the MAJOR unit — multiplying by 100 overcharges 100x. This hits
// the African market directly: UGX (Uganda), RWF (Rwanda), XOF (8 WAEMU
// countries), XAF (6 CEMAC countries), GNF, KMF, MGA, DJF, BIF are all
// zero-decimal. BrightPath also stores KES and TZS provider integers as whole
// currency units; webhook and initiation paths must therefore never divide or
// multiply those tenant ledger amounts by 100. THREE-DECIMAL currencies bill in thousandths but Stripe requires
// the integer to be a multiple of 10.
//
// Edge functions run on Deno and cannot import from backend/, so the canonical
// set + rounding logic from
// backend/src/finance/finance-gateway-invoice.helper.ts (toStripeMinorUnit) is
// replicated here. Keep the two in sync. This module is dependency-free so it
// does not break the edge bundle.

export const STRIPE_ZERO_DECIMAL = new Set([
  "bif",
  "clp",
  "djf",
  "gnf",
  "jpy",
  "kes",
  "kmf",
  "krw",
  "mga",
  "pyg",
  "rwf",
  "tzs",
  "ugx",
  "vnd",
  "vuv",
  "xaf",
  "xof",
  "xpf",
]);

export const STRIPE_THREE_DECIMAL = new Set([
  "bhd",
  "jod",
  "kwd",
  "omr",
  "tnd",
]);

/**
 * Convert a major-unit amount to the Stripe smallest-currency-unit integer for
 * the given currency. Zero-decimal -> rounded as-is (NO x100); three-decimal ->
 * x1000 rounded to the nearest 10 (Stripe requirement); everything else -> x100.
 * `currency` may be any case.
 */
export function toStripeAmount(amount: number, currency: string): number {
  const c = (currency || "").toLowerCase();
  if (STRIPE_ZERO_DECIMAL.has(c)) return Math.round(amount);
  if (STRIPE_THREE_DECIMAL.has(c)) return Math.round((amount * 1000) / 10) * 10;
  return Math.round(amount * 100);
}

/**
 * Inverse of toStripeAmount: convert a Stripe smallest-currency-unit integer
 * back to the major-unit amount for the given currency. Zero-decimal -> the
 * minor amount IS the major amount (NO /100); three-decimal -> /1000;
 * everything else -> /100. Mirrors the same currency sets/casing as
 * toStripeAmount so a value round-trips exactly. `currency` may be any case.
 *
 * Used on the read side (e.g. stripe-webhook refunds) to record Stripe's
 * cumulative `amount_refunded` (always reported in minor units) in major units.
 * An unconditional /100 under-records zero-decimal refunds 100x (a 50,000 UGX
 * refund would record as 500).
 */
export function fromStripeAmount(
  minorAmount: number,
  currency: string,
): number {
  const c = (currency || "").toLowerCase();
  if (STRIPE_ZERO_DECIMAL.has(c)) return minorAmount;
  if (STRIPE_THREE_DECIMAL.has(c)) return minorAmount / 1000;
  return minorAmount / 100;
}

/**
 * Convert a Stripe integer amount to an exact decimal string for PostgreSQL.
 * Financial RPCs use this instead of a JavaScript number so Decimal values do
 * not make a round trip through binary floating point.
 */
export function stripeAmountToDecimal(
  minorAmount: number,
  currency: string,
): string {
  if (!Number.isSafeInteger(minorAmount) || minorAmount < 0) {
    throw new Error("Stripe amount must be a non-negative safe integer");
  }
  const normalized = (currency || "").toLowerCase();
  const scale = STRIPE_ZERO_DECIMAL.has(normalized)
    ? 0
    : STRIPE_THREE_DECIMAL.has(normalized)
    ? 3
    : 2;
  if (scale === 0) return String(minorAmount);

  const divisor = 10n ** BigInt(scale);
  const amount = BigInt(minorAmount);
  const whole = amount / divisor;
  const fraction = String(amount % divisor).padStart(scale, "0");
  return `${whole}.${fraction}`;
}
