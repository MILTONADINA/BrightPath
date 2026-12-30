import { LEDGER_MINOR_EXPONENT } from '@/lib/api/financial/finance-adjustments/money';

/** Local date-time input to ISO 8601; blank stays blank. */
export const toIso = (value: string | undefined): string | null =>
  value ? new Date(value).toISOString() : null;

/** Input refused on this device; nothing was sent. */
export class InputRefused extends Error {}

/** Exponent from the ledger table; undefined for a currency it does not hold. */
const minorDigits = (currency: string): number | undefined => LEDGER_MINOR_EXPONENT[currency];

/** Decimal text to whole minor units without floating arithmetic; null if invalid. */
export function toMinorUnits(amount: string, currency: string): string | null {
  const digits = minorDigits(currency);
  const match = /^(\d+)(?:\.(\d+))?$/.exec(amount.trim());
  if (digits === undefined || !match) return null;
  const fraction = match[2] ?? '';
  if (fraction.length > digits) return null;
  const minor = `${match[1]}${fraction.padEnd(digits, '0')}`.replace(/^0+/, '');
  return minor === '' ? null : minor;
}

/** `toMinorUnits`, or the refusal the person is shown. */
export function requireMinorUnits(amount: string, currency: string): string {
  const minor = toMinorUnits(amount, currency);
  if (minor !== null) return minor;
  const digits = minorDigits(currency);
  throw new InputRefused(digits === undefined
    ? `${currency} is not a supported currency. Nothing was sent.`
    : `Enter an amount above zero with at most ${digits} decimal places. Nothing was sent.`);
}

export function formatMinor(minor: string, currency: string): string {
  const digits = minorDigits(currency);
  if (digits === undefined || !/^\d+$/.test(minor)) return 'Amount unavailable';
  const padded = minor.padStart(digits + 1, '0');
  const whole = padded.slice(0, padded.length - digits);
  return `${currency} ${whole}${digits ? `.${padded.slice(-digits)}` : ''}`;
}

/** A stored instant as local text, or `open` when there is none. */
export const describeInstant = (value: unknown, prefix: string, open: string): string =>
  typeof value === 'string' ? `${prefix} ${new Date(value).toLocaleString()}` : open;
