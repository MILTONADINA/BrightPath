import { describe, it, expect } from 'vitest';
import { summariseTrend } from '@/pages/secondary/kcse-trend';

/**
 * The 5-Year Performance Trend card asserted "+8.3 points from 2021 to 2025"
 * as a literal under the tenant's own chart.
 */
describe('summariseTrend', () => {
  it('reports the real delta, year span and endpoints', () => {
    expect(
      summariseTrend([
        { year: '2023', mean: 50 },
        { year: '2024', mean: 55.5 },
      ]),
    ).toEqual({ delta: 5.5, years: 2, firstYear: '2023', lastYear: '2024' });
  });

  it('REGRESSION: a decline comes back negative, not as "improvement"', () => {
    expect(summariseTrend([
      { year: '2022', mean: 60 },
      { year: '2024', mean: 51.4 },
    ])?.delta).toBe(-8.6);
  });

  /**
   * KcseAnalyticsService.yearlyTrend `continue`s over a year with no results,
   * so the chart can hold two bars while the old sentence still said five.
   */
  it('REGRESSION: counts the years actually plotted, not a constant 5', () => {
    expect(summariseTrend([
      { year: '2023', mean: 1 },
      { year: '2024', mean: 2 },
      { year: '2025', mean: 3 },
    ])?.years).toBe(3);
  });

  it('says nothing when there is no trend to state', () => {
    expect(summariseTrend([])).toBeNull();
    expect(summariseTrend([{ year: '2024', mean: 60 }])).toBeNull();
    expect(summariseTrend(null)).toBeNull();
    expect(summariseTrend(undefined)).toBeNull();
  });

  it('refuses a non-numeric mean rather than rendering NaN points', () => {
    expect(summariseTrend([
      { year: '2023', mean: Number.NaN },
      { year: '2024', mean: 60 },
    ])).toBeNull();
  });

  it('rounds to one decimal, matching the service', () => {
    expect(summariseTrend([
      { year: '2023', mean: 50.05 },
      { year: '2024', mean: 60.11 },
    ])?.delta).toBe(10.1);
  });
});
