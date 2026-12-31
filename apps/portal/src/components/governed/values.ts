import { LEDGER_MINOR_EXPONENT } from '@/lib/api/financial/finance-adjustments/money';

/** Local date-time input to ISO 8601; blank stays blank. */
export const toIso = (value: string | undefined): string | null =>
  value ? new Date(value).toISOString() : null;

/**
 * Minor digits from the ledger's exponent table (feature-47 CO-4). A currency
 * absent from it has none: it is never guessed.
 */
const minorDigits = (currency: string): number | undefined =>
  Object.prototype.hasOwnProperty.call(LEDGER_MINOR_EXPONENT, currency) ? LEDGER_MINOR_EXPONENT[currency] : undefined;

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

export function formatMinor(minor: string, currency: string): string {
  const digits = minorDigits(currency);
  if (!/^\d+$/.test(minor) || digits === undefined) return `${minor} minor units of ${currency}`;
  const padded = minor.padStart(digits + 1, '0');
  const whole = padded.slice(0, padded.length - digits);
  return `${currency} ${whole}${digits ? `.${padded.slice(-digits)}` : ''}`;
}
