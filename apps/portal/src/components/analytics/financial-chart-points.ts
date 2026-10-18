import type { FinancialTrend } from '@/lib/api/analytics';
import { exactMoneyDisplayNumber } from '@/lib/exact-money';

export interface FinancialChartPoint {
  month: string;
  chartInvoiced: number | null; // justified: final Recharts-only projection.
  chartCollected: number | null; // justified: final Recharts-only projection.
  chartOutstanding: number | null; // justified: final Recharts-only projection.
}

/** Recharts' final, presentation-only IEEE boundary; all wire values stay exact. */
export function toFinancialChartPoints(
  trends: readonly FinancialTrend[],
): FinancialChartPoint[] {
  return trends.map((trend) => ({
    month: trend.month,
    chartInvoiced: exactMoneyDisplayNumber(trend.invoiced),
    chartCollected: exactMoneyDisplayNumber(trend.collected),
    chartOutstanding: exactMoneyDisplayNumber(trend.outstanding),
  }));
}
