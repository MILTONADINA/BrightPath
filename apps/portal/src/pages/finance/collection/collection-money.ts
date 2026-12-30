/**
 * Exact money display. The amount stays a decimal string end to end: no
 * float conversion and no arithmetic. The currency code always comes from
 * the server record (CLAUDE.md rule 7: no compiled-in currency).
 */
import type { CollectionMoney } from './collection-types';

const DECIMAL = /^-?\d{1,18}(\.\d{1,6})?$/;
const ISO_4217 = /^[A-Z]{3}$/;

export function isExactDecimal(value: string): boolean {
  return DECIMAL.test(value.trim());
}

export function isCurrencyCode(value: string): boolean {
  return ISO_4217.test(value);
}

/** Groups the integer digits by locale without converting to a float. */
function groupDigits(integer: string, locale: string | undefined): string {
  let separator = ',';
  try {
    const part = new Intl.NumberFormat(locale)
      .formatToParts(1000)
      .find((p) => p.type === 'group');
    separator = part?.value ?? ',';
  } catch {
    separator = ',';
  }
  return integer.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
}

function decimalSeparator(locale: string | undefined): string {
  try {
    return (
      new Intl.NumberFormat(locale)
        .formatToParts(1.5)
        .find((p) => p.type === 'decimal')?.value ?? '.'
    );
  } catch {
    return '.';
  }
}

/**
 * Visible text: currency code then the exact amount, e.g. "KES 2,000.00".
 * An amount that is not an exact decimal or lacks a valid currency renders as
 * an explicit "Amount unavailable" instead of an invented value.
 */
export function formatCollectionMoney(
  money: CollectionMoney | null | undefined,
  locale?: string,
): string {
  if (!money || !isExactDecimal(money.amount) || !isCurrencyCode(money.currency)) {
    return 'Amount unavailable';
  }
  const raw = money.amount.trim();
  const negative = raw.startsWith('-');
  const [integer, fraction] = (negative ? raw.slice(1) : raw).split('.');
  const grouped = groupDigits(integer, locale);
  const body = fraction ? `${grouped}${decimalSeparator(locale)}${fraction}` : grouped;
  return `${money.currency} ${negative ? '-' : ''}${body}`;
}

/**
 * Screen-reader text: the amount then the currency code spelled as separate
 * letters, so "KES" is not read as a word and digits are not grouped oddly.
 */
export function moneyAccessibleName(
  money: CollectionMoney | null | undefined,
): string {
  if (!money || !isExactDecimal(money.amount) || !isCurrencyCode(money.currency)) {
    return 'Amount unavailable';
  }
  return `${money.amount.trim()} ${money.currency.split('').join(' ')}`;
}
