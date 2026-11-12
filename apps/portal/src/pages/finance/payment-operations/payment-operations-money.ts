/**
 * Feature 75 money display for provider operations (INV-MONEY-001/002).
 *
 * The backend sends `amount_minor` as a decimal STRING of integer minor units
 * plus an ISO 4217 `currency`. Formatting stays on strings end to end: the
 * value is never parsed into a JSON/IEEE number, and amounts of different
 * currencies are never combined. Each amount shows the familiar symbol AND
 * the ISO code so a symbol shared by several currencies is never ambiguous.
 */

const MINOR_UNITS = /^(?:0|[1-9]\d{0,17})$/;
const ISO_CURRENCY = /^[A-Z]{3}$/;

const CURRENCY_SYMBOLS: Readonly<Record<string, string>> = {
  EUR: '€',
  GHS: 'GH₵',
  KES: 'KSh',
  NGN: '₦',
  TZS: 'TSh',
  UGX: 'USh',
  USD: '$',
  ZAR: 'R',
};

/**
 * ISO 4217 minor-unit exponent for a currency, taken from the platform's
 * Intl currency data. Returns null when the runtime cannot resolve the code,
 * in which case the amount is shown as unavailable rather than guessed.
 */
export function currencyMinorExponent(currency: string): number | null {
  if (!ISO_CURRENCY.test(currency)) return null;
  try {
    const digits = new Intl.NumberFormat('en', { style: 'currency', currency })
      .resolvedOptions().maximumFractionDigits;
    return typeof digits === 'number' && Number.isInteger(digits) && digits >= 0 && digits <= 4
      ? digits
      : null;
  } catch {
    return null;
  }
}

function groupThousands(whole: string): string {
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Exact major-unit text ("1,500.00") from a minor-unit string, or null. */
export function minorUnitsToMajorText(amountMinor: string, exponent: number): string | null {
  if (!MINOR_UNITS.test(amountMinor)) return null;
  if (exponent === 0) return groupThousands(amountMinor);
  const padded = amountMinor.padStart(exponent + 1, '0');
  const whole = padded.slice(0, padded.length - exponent);
  const fraction = padded.slice(padded.length - exponent);
  return `${groupThousands(whole)}.${fraction}`;
}

/**
 * Display text for one operation amount: "KSh 1,500.00 KES". A TOKENIZE
 * operation carries no amount and reads "No amount".
 */
export function formatOperationAmount(
  amountMinor: string | null,
  currency: string | null,
): string {
  if (amountMinor === null && currency === null) return 'No amount';
  if (amountMinor === null || currency === null) return 'Amount unavailable';
  const exponent = currencyMinorExponent(currency);
  if (exponent === null) return 'Amount unavailable';
  const major = minorUnitsToMajorText(amountMinor, exponent);
  if (major === null) return 'Amount unavailable';
  const symbol = CURRENCY_SYMBOLS[currency];
  return symbol ? `${symbol} ${major} ${currency}` : `${currency} ${major}`;
}
