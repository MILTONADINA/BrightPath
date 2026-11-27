import { Prisma } from '@prisma/client';
import {
  isSupportedCurrencyCode,
  normalizeCurrencyCode,
} from '../../common/iso-currency';

/**
 * Exact payroll money. Amounts are Prisma.Decimal end to end; a JavaScript
 * number never enters a payroll amount (FR-011). Transport form is a decimal
 * string with at most 4 fraction digits (payroll_lines.amount numeric(20,4)).
 */
export const PAYROLL_INPUT_INVALID = 'payroll.input_invalid';

export const PAYROLL_AMOUNT_PATTERN = /^(-?)(0|[1-9]\d*)(\.\d{1,4})?$/;

export type PayrollSignPolicy = 'NON_NEGATIVE' | 'SIGNED_CORRECTION';

export type PayrollInputReason =
  | 'MISSING'
  | 'MALFORMED'
  | 'NEGATIVE_PROHIBITED'
  | 'UNSUPPORTED_CURRENCY'
  | 'CURRENCY_MISMATCH'
  | 'CONFLICTING'
  | 'ORACLE_MISMATCH';

export interface PayrollInputIssue {
  code: typeof PAYROLL_INPUT_INVALID;
  path: string;
  reason: PayrollInputReason;
}

export interface ExactMoney {
  amount: Prisma.Decimal;
  currency: string;
}

export type ParseResult<T> =
  { ok: true; value: T } | { ok: false; issue: PayrollInputIssue };

export function parseExactMoney(
  raw: { amount?: unknown; currency?: unknown } | undefined,
  sign: PayrollSignPolicy,
  path: string,
): ParseResult<ExactMoney> {
  if (!raw || raw.amount === undefined || raw.currency === undefined) {
    return fail(path, 'MISSING');
  }
  if (
    typeof raw.amount !== 'string' ||
    !PAYROLL_AMOUNT_PATTERN.test(raw.amount)
  ) {
    return fail(path, 'MALFORMED');
  }
  if (typeof raw.currency !== 'string') {
    return fail(path, 'UNSUPPORTED_CURRENCY');
  }
  const currency = normalizeCurrencyCode(raw.currency);
  if (!/^[A-Z]{3}$/.test(currency) || !isSupportedCurrencyCode(currency)) {
    return fail(path, 'UNSUPPORTED_CURRENCY');
  }
  const amount = new Prisma.Decimal(raw.amount);
  if (sign === 'NON_NEGATIVE' && amount.isNegative()) {
    return fail(path, 'NEGATIVE_PROHIBITED');
  }
  return { ok: true, value: { amount, currency } };
}

function fail<T>(path: string, reason: PayrollInputReason): ParseResult<T> {
  return { ok: false, issue: { code: PAYROLL_INPUT_INVALID, path, reason } };
}

/**
 * Sum amounts that share one currency. Mixed currencies are refused, never
 * combined or converted (FR-014).
 */
export function sumSingleCurrency(
  items: ExactMoney[],
  currency: string,
  path: string,
): ParseResult<ExactMoney> {
  let total = new Prisma.Decimal(0);
  for (const item of items) {
    if (item.currency !== currency) {
      return {
        ok: false,
        issue: {
          code: PAYROLL_INPUT_INVALID,
          path,
          reason: 'CURRENCY_MISMATCH',
        },
      };
    }
    total = total.plus(item.amount);
  }
  return { ok: true, value: { amount: total, currency } };
}

/**
 * ISO 4217 minor units of a currency (UGX 0, KES 2, TND 3). Derived from the
 * currency of the money value itself; never a fixed two-digit assumption.
 */
export function currencyMinorUnits(currency: string): number {
  const digits = new Intl.NumberFormat('en', {
    style: 'currency',
    currency: normalizeCurrencyCode(currency),
  }).resolvedOptions().maximumFractionDigits;
  if (digits === undefined) {
    throw new RangeError(`no minor-unit exponent for currency ${currency}`);
  }
  return digits;
}

/**
 * True when an exact amount has no more fraction digits than its own currency's
 * minor units, so formatting it at those units never rounds (FR-011, FR-014).
 */
export function fitsMinorUnits(amount: string, currency: string): boolean {
  return (
    new Prisma.Decimal(amount).decimalPlaces() <= currencyMinorUnits(currency)
  );
}

/** Formats an exact amount at its own currency's minor units (FR-011). */
export function formatMinorUnits(
  amount: Prisma.Decimal,
  currency: string,
): string {
  return amount.toFixed(currencyMinorUnits(currency));
}
