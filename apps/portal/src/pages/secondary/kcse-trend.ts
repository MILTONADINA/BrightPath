/**
 * The 5-Year Performance Trend card asserted, in a string literal, "Consistent
 * improvement over 5 years: +8.3 points from 2021 to 2025" — underneath a chart
 * built from the tenant's OWN `kcse_results`. Three ways that lies:
 *
 *  - the bars can descend while the sentence claims improvement;
 *  - `KcseAnalyticsService.yearlyTrend` `continue`s over a year with no
 *    results, so the chart can hold two bars while the sentence says five;
 *  - the years were fixed at 2021/2025 while the picker offers 2022-2025.
 *
 * This computes the claim from the same rows the chart draws.
 */

export interface TrendPoint {
  year: string;
  mean: number;
}

export interface TrendSummary {
  /** Change in mean between the first and last year actually plotted. */
  delta: number;
  /** How many years are actually plotted — not a constant 5. */
  years: number;
  firstYear: string;
  lastYear: string;
}

export function summariseTrend(
  points: readonly TrendPoint[] | null | undefined,
): TrendSummary | null {
  // One point is a snapshot, not a trend; zero is nothing to say.
  if (!points || points.length < 2) return null;
  const first = points[0];
  const last = points[points.length - 1];
  if (!Number.isFinite(first?.mean) || !Number.isFinite(last?.mean)) return null;
  return {
    // One decimal, matching the service's own rounding of each mean.
    delta: Math.round((last.mean - first.mean) * 10) / 10,
    years: points.length,
    firstYear: first.year,
    lastYear: last.year,
  };
}
