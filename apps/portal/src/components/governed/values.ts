/** Local date-time input to ISO 8601; blank stays blank. */
export const toIso = (value: string | undefined): string | null =>
  value ? new Date(value).toISOString() : null;

const minorDigits = (currency: string): number =>
  new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;

/** Decimal text to whole minor units without floating arithmetic; null if invalid. */
export function toMinorUnits(amount: string, currency: string): string | null {
  if (!/^[A-Z]{3}$/.test(currency)) return null;
  const match = /^(\d+)(?:\.(\d+))?$/.exec(amount.trim());
  if (!match) return null;
  const digits = minorDigits(currency);
  const fraction = match[2] ?? '';
  if (fraction.length > digits) return null;
  const minor = `${match[1]}${fraction.padEnd(digits, '0')}`.replace(/^0+/, '');
  return minor === '' ? null : minor;
}

export function formatMinor(minor: string, currency: string): string {
  if (!/^\d+$/.test(minor) || !/^[A-Z]{3}$/.test(currency)) return `${minor} ${currency}`;
  const digits = minorDigits(currency);
  const padded = minor.padStart(digits + 1, '0');
  const whole = padded.slice(0, padded.length - digits);
  return `${currency} ${whole}${digits ? `.${padded.slice(-digits)}` : ''}`;
}
