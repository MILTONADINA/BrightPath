import {
  ISO_4217_MINOR_EXPONENT,
  toMinorUnits,
} from '../finance-adjustments/finance-adjustments-money.helper';

/**
 * A currency a governed finance record may hold: one the finance ledger lists
 * with at most two decimals, because governed amounts are stored with two. An
 * unlisted code is refused, never guessed.
 */
export function isGovernedCurrency(currency: string): boolean {
  const exponent = ISO_4217_MINOR_EXPONENT[currency];
  return exponent !== undefined && exponent <= 2;
}

/** True when the amount is a whole number of the currency's minor unit. */
export function isExactGovernedAmount(
  amount: string,
  currency: string,
): boolean {
  try {
    toMinorUnits(amount, currency);
    return true;
  } catch {
    return false;
  }
}
