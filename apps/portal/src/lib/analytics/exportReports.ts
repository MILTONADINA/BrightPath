/**
 * Analytics report CSV export helpers.
 *
 * Each builder turns one analytics dataset into a spreadsheet-safe CSV string;
 * the `export*Report` functions fetch the same data the dashboard charts render
 * (scoped by the selected date range) and trigger a browser download.
 */

import { buildCsv } from '@/lib/csv/serializeCsv';
import { downloadText, downloadDayLabel } from '@/lib/utils/download';
import * as analyticsApi from '@/lib/api/analytics';
import type { OnboardingFunnelData, EngagementSummary } from '@/lib/api/analytics';
import { fetchPaymentAnalytics } from '@/lib/api/financial';
import type { PaymentAnalytics } from '@/lib/api/financial';

type Cell = string | number;
const reportRows = (headers: string[], rows: Cell[][]): Cell[][] => [headers, ...rows];

export const buildFunnelCsv = (data: OnboardingFunnelData): string =>
  buildCsv(funnelRows(data), { bom: true, lineEnding: '\n' });
export const buildEngagementCsv = (data: EngagementSummary): string =>
  buildCsv(engagementRows(data), { bom: true, lineEnding: '\n' });
export const buildPaymentCsv = (data: PaymentAnalytics): string =>
  buildCsv(paymentRows(data), { bom: true, lineEnding: '\n' });

function stamp(): string {
  return downloadDayLabel();
}

function funnelRows(data: OnboardingFunnelData): Cell[][] {
  const rows: Cell[][] = data.step_completion.map((step) => [
    step.step_name,
    step.step_order,
    step.completed,
    step.abandoned,
    step.avg_time_spent,
    step.conversion_rate,
  ]);
  return reportRows(
    ['Step', 'Order', 'Completed', 'Abandoned', 'Avg Time (s)', 'Conversion Rate (%)'],
    rows
  );
}

function engagementRows(summary: EngagementSummary): Cell[][] {
  return reportRows(
    ['Period', 'Login Events', 'Assignment Submissions', 'Tracked Events'],
    [
      [
        summary.period,
        summary.logins,
        summary.assignmentSubmissions,
        summary.logins + summary.assignmentSubmissions,
      ],
    ]
  );
}

function paymentRows(data: PaymentAnalytics): Cell[][] {
  const rows: Cell[][] = (data.payment_method_breakdown ?? []).map((m) => [
    m.method,
    data.currency ?? 'Currency unavailable',
    m.amount,
    m.count,
  ]);
  return reportRows(['Payment Method', 'Currency', 'Amount', 'Transaction Count'], rows);
}

export async function exportFunnelReport(
  tenantId: string,
  startDate: Date,
  endDate: Date
): Promise<void> {
  const data = await analyticsApi.getOnboardingFunnelData(tenantId, startDate, endDate);
  if (!data) throw new Error('No onboarding funnel data available to export');
  downloadText(
    buildCsv(funnelRows(data), { bom: true, lineEnding: '\n' }),
    `onboarding-funnel-${stamp()}.csv`,
    'text/csv'
  );
}

export async function exportEngagementReport(days: number): Promise<void> {
  const data = await analyticsApi.fetchEngagementMetrics(days);
  downloadText(
    buildCsv(engagementRows(data), { bom: true, lineEnding: '\n' }),
    `user-engagement-${stamp()}.csv`,
    'text/csv'
  );
}

export async function exportPaymentReport(
  startDate?: Date,
  endDate?: Date,
  timezone?: string
): Promise<void> {
  const data = timezone
    ? await fetchPaymentAnalytics(startDate, endDate, timezone)
    : await fetchPaymentAnalytics(startDate, endDate);
  downloadText(
    buildCsv(paymentRows(data), { bom: true, lineEnding: '\n' }),
    `payment-report-${stamp()}.csv`,
    'text/csv'
  );
}

/** Export all three analytics reports (one CSV file each). */
export async function exportAllReports(
  tenantId: string,
  startDate: Date,
  endDate: Date,
  days: number,
  timezone?: string
): Promise<void> {
  await exportFunnelReport(tenantId, startDate, endDate);
  await exportEngagementReport(days);
  await exportPaymentReport(startDate, endDate, timezone);
}
