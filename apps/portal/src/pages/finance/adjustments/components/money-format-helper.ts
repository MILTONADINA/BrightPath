/**
 * Locale-neutral money and date text for feature 18 screens (FR-007, FR-009).
 *
 * Money is always "<ISO 4217 code> <exact decimal>" built from integer minor
 * units, with no thousands separator and no locale lookup, so the same value
 * reads the same on every device. Dates and times stay in ISO 8601 as the
 * server sent them; no Western day/month order is assumed.
 */
import { LEDGER_MINOR_EXPONENT, minorToDecimal } from '@/lib/api/financial/finance-adjustments/money';
import type { FinanceAdjustmentsMoney } from '@/lib/api/financial/finance-adjustments/types';

export function formatLedgerMoney(money: FinanceAdjustmentsMoney): string {
  return `${money.currency} ${minorToDecimal(money.amount_minor, money.exponent)}`;
}

/** A ledger entry amount in the currency of its correction. */
export function formatMinor(amountMinor: string, like: FinanceAdjustmentsMoney): string {
  return `${like.currency} ${minorToDecimal(amountMinor, like.exponent)}`;
}

/**
 * A typed amount (already checked by `checkMoneyInput`) shown with exactly the
 * currency's minor-unit places. Only zero digits are ever dropped, so nothing
 * is rounded.
 */
export function formatTypedAmount(amount: string, currency: string): string {
  const exponent = LEDGER_MINOR_EXPONENT[currency];
  if (exponent === undefined) return `${currency} ${amount}`;
  const [whole, fraction = ''] = amount.split('.');
  if (exponent === 0) return `${currency} ${whole}`;
  const places = fraction.padEnd(exponent, '0').slice(0, exponent);
  return `${currency} ${whole}.${places}`;
}

/** ISO 8601 text, unchanged. A missing value reads as plain words. */
export function formatIso(value: string | null | undefined): string {
  return value ? value : 'Not set';
}

/** ISO 8601 instant check used by as-of inputs; requires an explicit offset. */
export function isIsoInstant(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(value)) {
    return false;
  }
  return !Number.isNaN(Date.parse(value));
}

/** Calendar date in ISO 8601 (YYYY-MM-DD) that exists. */
export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
