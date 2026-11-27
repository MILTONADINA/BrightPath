import { type ProviderInteger, providerInteger } from "./exact-money.ts";

export type StripeMinorUnitAmount = ProviderInteger;

export const STRIPE_ZERO_DECIMAL = new Set([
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
]);

const STRIPE_THREE_DECIMAL = new Set([
  "bhd",
  "jod",
  "kwd",
  "omr",
  "tnd",
]);

// Stripe retained two represented decimal places for these currencies after
// their ISO transition to zero-decimal. Provider integers are x100, while local
// ledger values must remain whole major units.
const STRIPE_WHOLE_ONLY_TWO_PLACE = new Set(["isk", "ugx"]);

export type StripeCurrencyExponent = 0 | 2 | 3;

/** The exponent used by Stripe charge/refund API integers (not ISO display). */
export function stripeCurrencyExponent(
  currency: string,
): StripeCurrencyExponent {
  const code = (currency || "").toLowerCase();
  if (STRIPE_ZERO_DECIMAL.has(code)) return 0;
  if (STRIPE_THREE_DECIMAL.has(code)) return 3;
  return 2;
}

function acceptedLedgerFractionDigits(currency: string): 0 | 2 {
  const code = (currency || "").toLowerCase();
  return stripeCurrencyExponent(code) === 0 ||
      STRIPE_WHOLE_ONLY_TWO_PLACE.has(code)
    ? 0
    : 2;
}

function exactMajorUnitParts(
  amount: string,
  currency: string,
): { whole: string; fraction: string } | null {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(amount.trim());
  if (!match) return null;
  const fraction = (match[2] ?? "").replace(/0+$/, "");
  if (fraction.length > acceptedLedgerFractionDigits(currency)) return null;
  return { whole: match[1].replace(/^0+(?=\d)/, ""), fraction };
}

/** Convert an exact major-unit Decimal to Stripe's integer API representation. */
export function toStripeAmount(
  amount: string,
  currency: string,
): StripeMinorUnitAmount {
  const parts = exactMajorUnitParts(amount, currency);
  if (!parts) throw new Error("Amount is not exactly representable by Stripe");
  const exponent = stripeCurrencyExponent(currency);
  const integerText = `${parts.whole}${parts.fraction.padEnd(exponent, "0")}`
    .replace(/^0+(?=\d)/, "");
  const exactProviderAmount = BigInt(integerText || "0");
  if (exactProviderAmount > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("Stripe amount exceeds the safe integer range");
  }
  const providerAmount = Number(exactProviderAmount); // justified: Stripe's SDK requires this pre-bounded exact minor-unit integer as a JavaScript number.
  return providerAmount as StripeMinorUnitAmount;
}

/** Convert a Stripe integer to an exact PostgreSQL Decimal string. */
export function stripeAmountToDecimal(
  value: unknown,
  currency: string,
): string {
  const providerAmount = providerInteger(value);
  if (providerAmount === null) {
    throw new Error("Stripe amount must be a non-negative safe integer");
  }
  const scale = stripeCurrencyExponent(currency);
  if (scale === 0) return `${providerAmount}.00`;
  let amount = BigInt(providerAmount);
  if (
    STRIPE_WHOLE_ONLY_TWO_PLACE.has((currency || "").toLowerCase()) &&
    amount % 100n !== 0n
  ) {
    throw new Error(
      "Stripe amount is not exactly representable by the whole-unit ledger",
    );
  }
  if (scale === 3) {
    // Ledger columns are Decimal(...,2). Accept only provider amounts whose
    // third decimal is zero, then canonicalise without database rounding.
    if (amount % 10n !== 0n) {
      throw new Error(
        "Stripe amount is not exactly representable by the two-decimal ledger",
      );
    }
    amount /= 10n;
  }
  const divisor = 100n;
  const whole = amount / divisor;
  const fraction = String(amount % divisor).padStart(2, "0");
  return `${whole}.${fraction}`;
}

/** Exact read-side alias used for charge, refund, and reconciliation display. */
export function fromStripeAmount(
  value: unknown,
  currency: string,
): string {
  return stripeAmountToDecimal(value, currency);
}
