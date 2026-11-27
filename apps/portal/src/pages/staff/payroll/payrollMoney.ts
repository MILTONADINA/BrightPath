/**
 * Exact payroll money display (feature 29, CLAUDE.md money invariant).
 *
 * Amounts arrive as exact decimal strings. They are NEVER passed through
 * Number/parseFloat: digits are handled as strings and BigInt only. Display
 * pads to the currency's minor units and never rounds or truncates a digit
 * the server sent. Totals are only ever per currency.
 */

const DECIMAL = /^(-?)(\d+)(?:\.(\d+))?$/;
/** Same precision as payroll_lines.amount numeric(20,4). */
const SCALE = 4;

export interface PayrollMoneyDisplay {
  /** Currency code and grouped exact amount, without sign: "KES 1,234.50". */
  text: string;
  negative: boolean;
  /** False when the input was not an exact decimal string (shown verbatim). */
  valid: boolean;
}

export function currencyMinorUnits(currency: string): number {
  try {
    const digits = new Intl.NumberFormat('en', { style: 'currency', currency })
      .resolvedOptions().maximumFractionDigits;
    return typeof digits === 'number' ? digits : 2;
  } catch {
    return 2;
  }
}

function separators(locale: string): { group: string; decimal: string } {
  try {
    const parts = new Intl.NumberFormat(locale).formatToParts(1234567.5);
    return {
      group: parts.find((p) => p.type === 'group')?.value ?? ',',
      decimal: parts.find((p) => p.type === 'decimal')?.value ?? '.',
    };
  } catch {
    return { group: ',', decimal: '.' };
  }
}

function groupInteger(digits: string, group: string): string {
  const trimmed = digits.replace(/^0+(?=\d)/, '');
  return trimmed.replace(/\B(?=(\d{3})+(?!\d))/g, group);
}

export function formatPayrollMoney(
  amount: string | null | undefined,
  currency: string,
  locale = 'en',
): PayrollMoneyDisplay {
  if (typeof amount !== 'string') {
    return { text: `${currency} —`, negative: false, valid: false };
  }
  const match = DECIMAL.exec(amount.trim());
  if (!match) return { text: `${currency} ${amount}`, negative: false, valid: false };
  const [, sign, intPart, fraction = ''] = match;
  const minor = currencyMinorUnits(currency);
  // Pad to minor units; keep any extra digits exactly as sent (no rounding).
  const shownFraction = fraction.length >= minor ? fraction : fraction.padEnd(minor, '0');
  const { group, decimal } = separators(locale);
  const grouped = groupInteger(intPart, group);
  const body = shownFraction.length > 0 ? `${grouped}${decimal}${shownFraction}` : grouped;
  const isZero = /^0*$/.test(intPart) && /^0*$/.test(fraction);
  return { text: `${currency} ${body}`, negative: sign === '-' && !isZero, valid: true };
}

function toScaled(amount: string): bigint | null {
  const match = DECIMAL.exec(amount.trim());
  if (!match) return null;
  const [, sign, intPart, fraction = ''] = match;
  if (fraction.length > SCALE) return null;
  const scaled = BigInt(intPart + fraction.padEnd(SCALE, '0'));
  return sign === '-' ? -scaled : scaled;
}

function fromScaled(value: bigint): string {
  const negative = value < 0n;
  const digits = (negative ? -value : value).toString().padStart(SCALE + 1, '0');
  const intPart = digits.slice(0, digits.length - SCALE);
  const fraction = digits.slice(digits.length - SCALE).replace(/0+$/, '');
  return `${negative ? '-' : ''}${intPart}${fraction ? `.${fraction}` : ''}`;
}

/**
 * Exact per-currency totals. Returns null for a currency whose amounts are
 * not exact decimals, so a malformed value can never be shown as a total.
 */
export function totalByCurrency(
  items: ReadonlyArray<{ amount: string; currency: string }>,
): Array<{ currency: string; amount: string | null }> {
  const totals = new Map<string, bigint | null>();
  for (const item of items) {
    const previous = totals.has(item.currency) ? totals.get(item.currency)! : 0n;
    const scaled = toScaled(item.amount);
    totals.set(item.currency, previous === null || scaled === null ? null : previous + scaled);
  }
  return [...totals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, total]) => ({ currency, amount: total === null ? null : fromScaled(total) }));
}

/** Validates a signed correction delta (matches PAYROLL_AMOUNT_PATTERN). */
export const PAYROLL_DELTA_PATTERN = /^(-?)(0|[1-9]\d*)(\.\d{1,4})?$/;
