/**
 * Owner analytics — measurement honesty at the API boundary (INV-TRUTH-002).
 *
 * `GET /owner/analytics/school-comparison` computes only `student_count` and
 * `staff_count` from real queries. Every other column of the row it returns is
 * a literal placeholder — `total_revenue: 0, collection_rate: 0,
 * attendance_rate: 0, avg_gpa: 0` (backend/src/owner/owner-analytics.service.ts)
 * — emitted identically for every school in the network. Rendered raw those
 * constants read as a MEASURED total collection failure and zero attendance
 * group-wide beside correct student/staff counts, and they were exported into
 * a spreadsheet and averaged into its summary sheet.
 *
 * `GET /owner/analytics/aggregated-report` has the same shape of hole: it
 * genuinely aggregates revenue and collection rate, but emits
 * `avg_attendance_rate: 0` and `avg_gpa: 0` because nothing computes them.
 *
 * A number nobody measured must never reach a user as a number, so every
 * unmeasured metric is mapped to `null` here — the one value the UI and the
 * export render as "Not measured" rather than as a legitimate-looking zero.
 *
 * A metric counts as MEASURED when either:
 *   1. the payload lists its key in `measured_metrics` — the explicit signal the
 *      backend should send for each figure it actually computes; or
 *   2. the key is not on the endpoint's placeholder list below AND the server
 *      sent a finite number.
 * So the day the backend starts computing one of these, it can publish it by
 * naming it in `measured_metrics` with no portal change; and until then no
 * placeholder can pose as a measurement.
 *
 * Money carries one extra requirement: an amount with no denomination is not a
 * fact for a 54-country product (the table used to print every figure as "KES"),
 * so a revenue figure stays unmeasured until the row states its `currency`.
 */

import {
  asRecord,
  finiteOrNull,
  readCurrency,
  readMeasuredMetric,
} from '../measured-metric';
import type {
  AggregatedReportData,
  SchoolComparisonData,
} from './types-and-context';
import { normalizeExactMoney } from '@/lib/exact-money';

export { readMeasuredMetric };

/** Metrics GET /owner/analytics/school-comparison does not compute. */
export const UNMEASURED_SCHOOL_COMPARISON_METRICS = [
  'total_revenue',
  'collection_rate',
  'attendance_rate',
  'avg_gpa',
] as const;

/** Metrics GET /owner/analytics/aggregated-report does not compute. */
export const UNMEASURED_AGGREGATED_REPORT_METRICS = [
  'avg_attendance_rate',
  'avg_gpa',
] as const;

type RawRecord = Record<string, unknown>;

function requireExactWireMoney(value: unknown, field: string): string {
  const exact =
    typeof value === 'string' ? normalizeExactMoney(value) : null;
  if (exact === null) {
    throw new Error(`${field} is not an exact decimal string`);
  }
  return exact;
}

export function normalizeSchoolComparisonRow(
  raw: unknown,
): SchoolComparisonData {
  const row = asRecord(raw);
  const placeholders = UNMEASURED_SCHOOL_COMPARISON_METRICS;
  const currency = readCurrency(row);
  const measuredMetrics = new Set(
    Array.isArray(row.measured_metrics)
      ? row.measured_metrics.filter((key): key is string => typeof key === 'string')
      : [],
  );
  const revenue = measuredMetrics.has('total_revenue')
    ? requireExactWireMoney(row.total_revenue, 'total_revenue')
    : null;

  return {
    school_id: typeof row.school_id === 'string' ? row.school_id : '',
    school_name: typeof row.school_name === 'string' ? row.school_name : '',
    student_count: finiteOrNull(row.student_count) ?? 0,
    staff_count: finiteOrNull(row.staff_count) ?? 0,
    // An amount without its denomination is not a reportable figure.
    total_revenue: currency === null ? null : revenue,
    currency,
    collection_rate: readMeasuredMetric(row, 'collection_rate', placeholders),
    attendance_rate: readMeasuredMetric(row, 'attendance_rate', placeholders),
    avg_gpa: readMeasuredMetric(row, 'avg_gpa', placeholders),
    active_plan: typeof row.active_plan === 'string' ? row.active_plan : null,
  };
}

export function normalizeSchoolComparison(
  raw: unknown,
): SchoolComparisonData[] {
  return Array.isArray(raw) ? raw.map(normalizeSchoolComparisonRow) : [];
}

export function normalizeAggregatedReport(raw: unknown): AggregatedReportData {
  const row = asRecord(raw);
  const placeholders = UNMEASURED_AGGREGATED_REPORT_METRICS;
  const trend = <T>(key: string, map: (item: RawRecord) => T): T[] =>
    Array.isArray(row[key])
      ? (row[key] as unknown[]).map((item) => map(asRecord(item)))
      : [];

  return {
    total_schools: finiteOrNull(row.total_schools) ?? 0,
    total_students: finiteOrNull(row.total_students) ?? 0,
    total_staff: finiteOrNull(row.total_staff) ?? 0,
    // Genuinely aggregated server-side — pass through.
    total_revenue: requireExactWireMoney(row.total_revenue, 'total_revenue'),
    avg_collection_rate: finiteOrNull(row.avg_collection_rate) ?? 0,
    currency: readCurrency(row),
    avg_attendance_rate: readMeasuredMetric(
      row,
      'avg_attendance_rate',
      placeholders,
    ),
    avg_gpa: readMeasuredMetric(row, 'avg_gpa', placeholders),
    enrollment_trend: trend('enrollment_trend', (item) => ({
      month: typeof item.month === 'string' ? item.month : '',
      count: finiteOrNull(item.count) ?? 0,
    })),
    revenue_trend: trend('revenue_trend', (item) => ({
      month: typeof item.month === 'string' ? item.month : '',
      amount: requireExactWireMoney(item.amount, 'revenue_trend.amount'),
    })),
  };
}
