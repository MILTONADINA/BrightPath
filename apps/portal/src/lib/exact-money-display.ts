import { signedMoneyMinorUnits } from './exact-money';

interface ExactMoneyDisplayOptions {
  minimumFractionDigits?: 0 | 2;
  groupSeparator?: string;
  decimalSeparator?: string;
}

/**
 * Group an exact decimal amount for display without converting it to an
 * IEEE-754 number. The canonical value stays in bigint minor units until the
 * final string is assembled, so very large balances remain exact too.
 */
export function formatExactMoneyForDisplay(
  value: unknown,
  {
    minimumFractionDigits = 0,
    groupSeparator = ',',
    decimalSeparator = '.',
  }: ExactMoneyDisplayOptions = {},
): string | null {
  const minor = signedMoneyMinorUnits(value);
  if (minor === null) return null;

  const negative = minor < 0n;
  const absolute = negative ? -minor : minor;
  const whole = (absolute / 100n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, groupSeparator);
  const fraction = (absolute % 100n).toString().padStart(2, '0');
  const displayedFraction = fraction === '00'
    ? (minimumFractionDigits === 2 ? fraction : '')
    : fraction.endsWith('0') && minimumFractionDigits === 0
      ? fraction[0]
      : fraction;

  return `${negative ? '-' : ''}${whole}${displayedFraction ? `${decimalSeparator}${displayedFraction}` : ''}`;
}
