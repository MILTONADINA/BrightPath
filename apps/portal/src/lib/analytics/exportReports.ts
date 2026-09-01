/**
 * Analytics report CSV export helpers.
 *
 * Each builder turns one analytics dataset into a spreadsheet-safe CSV string;
 * the `export*Report` functions fetch the same data the dashboard charts render
 * (scoped by the selected date range) and trigger a browser download.
 */

import { neutralizeSpreadsheetValue } from '@/lib/spreadsheet-safe';
import { downloadText } from '@/lib/utils/download';
import * as analyticsApi from '@/lib/api/analytics';
import type { OnboardingFunnelData, EngagementSummary } from '@/lib/api/analytics';
import { fetchPaymentAnalytics } from '@/lib/api/financial';
import type { PaymentAnalytics } from '@/lib/api/financial';

type Cell = string | number;

function toCsv(headers: string[], rows: Cell[][]): string {
  const escape = (value: Cell): string => {
    const safe = String(neutralizeSpreadsheetValue(value ?? ''));
    const escaped = safe.replace(/"/g, '""');
    return /[",\n]/.test(escaped) ? `"${escaped}"` : escaped;
  };
  const lines = [headers, ...rows].map((row) => row.map(escape).join(','));
  // Leading BOM keeps Excel from mangling UTF-8; downloadText adds none itself.
  return `\uFEFF${lines.join('\n')}`;
}

function stamp(): string {
  return new Date().toISOString().split('T')[0];
}

export function buildFunnelCsv(data: OnboardingFunnelData): string {
  const rows: Cell[][] = data.step_completion.map((step) => [
    step.step_name,
    step.step_order,
    step.completed,
    step.abandoned,
    step.avg_time_spent,
    step.conversion_rate,
  ]);
  return toCsv(
    ['Step', 'Order', 'Completed', 'Abandoned', 'Avg Time (s)', 'Conversion Rate (%)'],
    rows,
  );
}

export function buildEngagementCsv(summary: EngagementSummary): string {
  return toCsv(
    ['Period', 'Login Events', 'Assignment Submissions', 'Tracked Events'],
    [[summary.period, summary.logins, summary.assignmentSubmissions, summary.logins + summary.assignmentSubmissions]],
  );
}

export function buildPaymentCsv(data: PaymentAnalytics): string {
  const rows: Cell[][] = (data.payment_method_breakdown ?? []).map((m) => [
    m.method,
    data.currency ?? 'Currency unavailable',
    m.amount,
    m.count,
  ]);
  return toCsv(['Payment Method', 'Currency', 'Amount', 'Transaction Count'], rows);
}

export async function exportFunnelReport(
  tenantId: string,
  startDate: Date,
  endDate: Date,
): Promise<void> {
  const data = await analyticsApi.getOnboardingFunnelData(tenantId, startDate, endDate);
  if (!data) throw new Error('No onboarding funnel data available to export');
  downloadText(buildFunnelCsv(data), `onboarding-funnel-${stamp()}.csv`, 'text/csv');
}

export async function exportEngagementReport(days: number): Promise<void> {
  const data = await analyticsApi.fetchEngagementMetrics(days);
  downloadText(buildEngagementCsv(data), `user-engagement-${stamp()}.csv`, 'text/csv');
}

export async function exportPaymentReport(
  startDate?: Date,
  endDate?: Date,
  timezone?: string,
): Promise<void> {
  const data = timezone
    ? await fetchPaymentAnalytics(startDate, endDate, timezone)
    : await fetchPaymentAnalytics(startDate, endDate);
  downloadText(buildPaymentCsv(data), `payment-report-${stamp()}.csv`, 'text/csv');
}

/** Export all three analytics reports (one CSV file each). */
export async function exportAllReports(
  tenantId: string,
  startDate: Date,
  endDate: Date,
  days: number,
  timezone?: string,
): Promise<void> {
  await exportFunnelReport(tenantId, startDate, endDate);
  await exportEngagementReport(days);
  await exportPaymentReport(startDate, endDate, timezone);
}
