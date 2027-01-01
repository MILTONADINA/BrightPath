/**
 * Exact-decimal money display for feature 93 (INV-MONEY-002, UX "amounts with
 * currency and locale formatting from exact decimals").
 *
 * The backend serializes amounts as decimal strings with up to 6 fraction
 * digits (numeric(20,6)). This formatter never converts the amount to a
 * float: Intl is asked only for the locale's separators and the currency symbol
 * placement. Minor-unit digits come from the finance ledger's currency table,
 * never from Intl; a currency it does not list is shown with the server's own
 * digits. Extra fraction digits are trimmed only while they are zeros, so a
 * non-zero sub-minor-unit value is shown in full, never rounded.
 * There is deliberately no sum function: amounts in different currencies are
 * listed separately.
 */

import { LEDGER_MINOR_EXPONENT } from '@/lib/api/financial/finance-adjustments/money';

const DECIMAL = /^(-)?(\d+)(?:\.(\d+))?$/;

interface LocaleShape {
  group: string;
  decimal: string;
  prefix: string;
  suffix: string;
}

const shapeCache = new Map<string, LocaleShape>();

function localeShape(currency: string, locale: string | undefined): LocaleShape {
  const key = `${locale ?? ''}|${currency}`;
  const cached = shapeCache.get(key);
  if (cached) return cached;
  let shape: LocaleShape = { group: ',', decimal: '.', prefix: `${currency} `, suffix: '' };
  try {
    const nf = new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'code' });
    // A fixed probe value; only the literal parts are read, never a computed amount.
    const parts = nf.formatToParts(1234567.5);
    const firstNumber = parts.findIndex((p) => p.type === 'integer');
    const lastNumber = parts.reduce((idx, p, i) => (['integer', 'group', 'decimal', 'fraction'].includes(p.type) ? i : idx), -1);
    shape = {
      group: parts.find((p) => p.type === 'group')?.value ?? ',',
      decimal: parts.find((p) => p.type === 'decimal')?.value ?? '.',
      prefix: parts.slice(0, firstNumber).map((p) => p.value).join(''),
      suffix: parts.slice(lastNumber + 1).map((p) => p.value).join(''),
    };
  } catch {
    // Unknown currency code for this runtime: keep the explicit code prefix.
  }
  shapeCache.set(key, shape);
  return shape;
}

/** True when `value` is an exact decimal string (no exponent, no float). */
export function isExactDecimalString(value: unknown): value is string {
  return typeof value === 'string' && DECIMAL.test(value);
}

/**
 * Format one amount in one currency. Returns null when the value is not an
 * exact decimal string, so the caller shows "Amount unavailable" rather than
 * inventing a number.
 */
export function formatExactAmount(
  amount: unknown,
  currency: string,
  locale?: string,
): string | null {
  if (!isExactDecimalString(amount) || !/^[A-Z]{3}$/.test(currency)) return null;
  const [, sign, rawWhole, rawFraction = ''] = DECIMAL.exec(amount) as RegExpExecArray;
  const shape = localeShape(currency, locale);
  const whole = rawWhole.replace(/^0+(?=\d)/, '');
  const minorDigits = Object.prototype.hasOwnProperty.call(LEDGER_MINOR_EXPONENT, currency)
    ? LEDGER_MINOR_EXPONENT[currency]
    : rawFraction.length;
  let fraction = rawFraction.padEnd(minorDigits, '0');
  while (fraction.length > minorDigits && fraction.endsWith('0')) {
    fraction = fraction.slice(0, -1);
  }
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, shape.group);
  const isZero = /^0*$/.test(whole + fraction);
  const number = fraction.length > 0 ? `${grouped}${shape.decimal}${fraction}` : grouped;
  return `${sign && !isZero ? '-' : ''}${shape.prefix}${number}${shape.suffix}`;
}
