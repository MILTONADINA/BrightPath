/** Shared numeric/date helpers for the platform revenue aggregation services. */

/** First day of the month `offset` months from `base` (offset may be negative). */
export function monthStart(base: Date, offset: number): Date {
  return new Date(base.getFullYear(), base.getMonth() + offset, 1);
}

/** `YYYY-MM` bucket key for a date. */
export function monthKey(d: Date): string {
  const date = d instanceof Date ? d : new Date(d);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** ISO-8601 string for a date, or `''` for null/undefined. */
export function toIso(d: Date | null | undefined): string {
  if (!d) return '';
  return d instanceof Date ? d.toISOString() : new Date(d).toISOString();
}

/** Round to 2 decimal places. */
export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Sum of a number list. */
export function sum(values: number[]): number {
  return values.reduce((s, v) => s + v, 0);
}

/** `value` as a 2-decimal percentage of `total` (0 when total ≤ 0). */
export function pct(value: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((value / total) * 10000) / 100;
}
