import { formatExactMoneyForDisplay } from '@/lib/exact-money-display';

/** An exact amount with its currency; an amount that was not read is not shown as zero. */
export function recordMoney(
  amount: string | null | undefined,
  currency: string | null | undefined,
): string {
  const shown = formatExactMoneyForDisplay(amount, { minimumFractionDigits: 2 });
  if (shown === null) return 'Not recorded';
  return currency ? `${currency} ${shown}` : `${shown} (currency not recorded)`;
}
