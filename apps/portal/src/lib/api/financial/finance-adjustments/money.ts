/**
 * Feature 18 exact money on the wire (FR-009).
 *
 * Amounts are decimal strings checked against the same pattern the backend
 * DTOs use (`MONEY_STRING`), with the currency's minor-unit exponent taken from
 * the same ISO 4217 table the server owns
 * (`backend/src/finance-adjustments/finance-adjustments-money.helper.ts`).
 * Nothing here converts an amount to a JavaScript number and nothing adds two
 * amounts together: totals come from the server, grouped by currency.
 */
import type { FinanceAdjustmentsMoney } from './types';

/** Mirror of the server ISO 4217 minor-unit exponent table. */
export const LEDGER_MINOR_EXPONENT: Readonly<Record<string, number>> =
  Object.freeze({
    AOA: 2, BIF: 0, BWP: 2, CDF: 2, CVE: 2, DJF: 0, DZD: 2, EGP: 2, ERN: 2,
    ETB: 2, EUR: 2, GBP: 2, GHS: 2, GMD: 2, GNF: 0, KES: 2, KMF: 0, LRD: 2,
    LSL: 2, LYD: 3, MAD: 2, MGA: 2, MRU: 2, MUR: 2, MWK: 2, MZN: 2, NAD: 2,
    NGN: 2, RWF: 0, SCR: 2, SDG: 2, SLE: 2, SOS: 2, SSP: 2, STN: 2, SZL: 2,
    TND: 3, TZS: 2, UGX: 0, USD: 2, XAF: 0, XOF: 0, ZAR: 2, ZMW: 2, ZWG: 2,
  });

/** Currencies the ledger accepts. There is no default currency. */
export const LEDGER_CURRENCIES: readonly string[] = Object.freeze(
  Object.keys(LEDGER_MINOR_EXPONENT).sort(),
);

/** Request amounts: plain non-negative decimal string (backend MONEY_STRING). */
export const MONEY_STRING = /^(0|[1-9]\d{0,14})(\.\d{1,3})?$/;

/** Response amounts may be signed (adjustment totals). */
const WIRE_AMOUNT = /^-?(0|[1-9]\d*)(\.\d+)?$/;
const WIRE_MINOR = /^-?\d+$/;

export type MoneyInputProblem = 'format' | 'currency' | 'precision' | 'zero';

/**
 * Check a typed amount against the ledger rules without rounding it. A value
 * with more decimal places than the currency allows is refused, never rounded.
 */
export function checkMoneyInput(
  amount: string,
  currency: string,
): MoneyInputProblem | null {
  if (!MONEY_STRING.test(amount)) return 'format';
  const exponent = LEDGER_MINOR_EXPONENT[currency];
  if (exponent === undefined) return 'currency';
  const fraction = amount.split('.')[1] ?? '';
  if (fraction.length > exponent && /[1-9]/.test(fraction.slice(exponent))) {
    return 'precision';
  }
  if (!/[1-9]/.test(amount)) return 'zero';
  return null;
}

/** Integer minor units to an exact decimal string. No float is involved. */
export function minorToDecimal(minor: string, exponent: number): string {
  if (!WIRE_MINOR.test(minor) || !Number.isInteger(exponent) || exponent < 0) {
    throw new FinanceAdjustmentsWireError('amount_minor');
  }
  const negative = minor.startsWith('-');
  const digits = negative ? minor.slice(1) : minor;
  if (exponent === 0) return `${negative ? '-' : ''}${BigInt(digits).toString()}`;
  const padded = digits.padStart(exponent + 1, '0');
  const whole = BigInt(padded.slice(0, padded.length - exponent)).toString();
  const fraction = padded.slice(padded.length - exponent);
  return `${negative ? '-' : ''}${whole}.${fraction}`;
}

/** A response that does not carry exact money is refused, never coerced. */
export class FinanceAdjustmentsWireError extends Error {
  constructor(public readonly field: string) {
    super(`Finance response field "${field}" is not exact money with a currency`);
    this.name = 'FinanceAdjustmentsWireError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Validate one FinanceAdjustmentsMoneyDto value from a response. */
export function assertWireMoney(
  value: unknown,
  field: string,
): FinanceAdjustmentsMoney {
  if (
    !isRecord(value) ||
    typeof value.amount !== 'string' ||
    !WIRE_AMOUNT.test(value.amount) ||
    typeof value.amount_minor !== 'string' ||
    !WIRE_MINOR.test(value.amount_minor) ||
    typeof value.currency !== 'string' ||
    !/^[A-Z]{3}$/.test(value.currency) ||
    typeof value.exponent !== 'number' ||
    !Number.isInteger(value.exponent)
  ) {
    throw new FinanceAdjustmentsWireError(field);
  }
  return {
    amount: value.amount,
    amount_minor: value.amount_minor,
    currency: value.currency,
    exponent: value.exponent,
  };
}

/** Same check for a field the server may send as null (untracked state). */
export function assertOptionalWireMoney(
  value: unknown,
  field: string,
): FinanceAdjustmentsMoney | null {
  return value === null || value === undefined ? null : assertWireMoney(value, field);
}

/** Require a response object before any field is read from it. */
export function assertWireObject(
  value: unknown,
  field: string,
): Record<string, unknown> {
  if (!isRecord(value)) throw new FinanceAdjustmentsWireError(field);
  return value;
}
