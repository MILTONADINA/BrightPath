import { compareExactMoney, exactMoneyRatioPercent } from '@/lib/exact-money';

export function maxExactRevenue(
  rows: readonly { revenue: string }[],
): string | null {
  return rows.reduce<string | null>((maximum, row) => {
    if (compareExactMoney(row.revenue, '0.00') === null) return maximum;
    if (maximum === null) return row.revenue;
    return compareExactMoney(row.revenue, maximum) === 1 ? row.revenue : maximum;
  }, null);
}

export function revenueProgressPercent(revenue: string, maximum: string | null): number {
  if (maximum === null) return 0;
  const percent = exactMoneyRatioPercent(revenue, maximum);
  return percent === null ? 0 : Math.min(Math.max(percent, 0), 100);
}
