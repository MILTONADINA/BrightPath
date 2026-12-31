/**
 * J111 money rules of the plan builder: amounts arrive as integer minor units
 * with their currency, and the exponent comes from the ledger's own table.
 * Intl is no substitute: it answers 0 digits for MGA and SOS, which have 2.
 */
import {
  exactMoneyMinorUnits,
  formatExactMoneyMinorUnits,
  normalizeExactMoney,
} from "@/lib/exact-money";
import {
  LEDGER_MINOR_EXPONENT,
  minorToDecimal,
} from "@/lib/api/financial/finance-adjustments/money";

/** Exact decimal text of a catalogue price, or null when it cannot be read. */
export function catalogPrice(minor: string, currency: string): string | null {
  const exponent = LEDGER_MINOR_EXPONENT[currency];
  if (exponent === undefined || !/^\d+$/.test(minor)) return null;
  // The catalogue stores two decimals; a third digit can only be a zero.
  return normalizeExactMoney(
    minorToDecimal(minor, exponent).replace(/(\.\d\d)0+$/, "$1"),
  );
}

/** A total its currency can carry: half up to the unit where there is no cent. */
export function inCurrencyUnit(amount: string, currency: string): string {
  if (LEDGER_MINOR_EXPONENT[currency] !== 0) return amount;
  const minor = exactMoneyMinorUnits(amount);
  if (minor === null) throw new Error("Invalid plan total");
  return formatExactMoneyMinorUnits(((minor + 50n) / 100n) * 100n);
}
