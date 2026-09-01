/**
 * Financial API — Payment analytics
 */

import { backendApi } from '../backend-api-client';
import { assertPaymentAnalyticsResponse } from './analytics-response-validation';

export interface PaymentAnalytics {
  /**
   * ISO-4217 unit every money field below is denominated in, as returned by
   * the backend. The aggregate is narrowed to ONE currency server-side, so this
   * is the only correct label for these numbers — the tenant's configured
   * symbol is NOT, because a tenant that switched units still holds rows in the
   * old one and the backend answers about whichever set it summed. `null` means
   * the caller has no tenant, which is not the same as "0 KES".
   */
  currency: string | null;
  total_collected: string;
  total_pending: string;
  total_overdue: string;
  collection_rate: number;
  avg_payment_time_days: number;
  payment_method_breakdown: Array<{
    method: string;
    amount: string;
    count: number;
  }>;
}

/**
 * A `YYYY-MM-DD` calendar day in the tenant's configured IANA timezone.
 *
 * `invoices.issue_date` / `payments.payment_date` are `@db.Date` — calendar
 * days, not instants — and the picker the operator used shows local days.
 * `toISOString()` here would shift a UTC+3 school's "01 March" back to
 * 28 February and quietly move a month of revenue into the previous report.
 */
function calendarDay(at: Date, timezone: string): string {
  if (!timezone.trim()) throw new Error('Tenant timezone is required for payment analytics');
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: timezone,
  }).formatToParts(at);
  const values = new Map(parts.map(({ type, value }) => [type, value]));
  const year = values.get('year');
  const month = values.get('month');
  const day = values.get('day');
  if (!year || !month || !day) throw new Error('Tenant timezone produced an invalid calendar day');
  return `${year}-${month}-${day}`;
}

/**
 * @param from inclusive start of the reporting window; omit for all time.
 * @param to   inclusive end of the reporting window; omit for all time.
 * @param timezone tenant-configured IANA timezone used for both calendar days.
 *
 * The window used to be accepted and thrown away — the Analytics dashboard's
 * range picker fed two arguments to a zero-argument fetcher, so the panel
 * always showed all-time figures under whatever dates the operator had chosen.
 */
export async function fetchPaymentAnalytics(
  from?: Date,
  to?: Date,
  timezone?: string,
): Promise<PaymentAnalytics> {
  if ((from || to) && !timezone) {
    throw new Error('Tenant timezone is required for a windowed payment analytics request');
  }
  const { data } = await backendApi.get<PaymentAnalytics>(
    '/finance/analytics/payments',
    {
      params: {
        ...(from ? { from: calendarDay(from, timezone!) } : {}),
        ...(to ? { to: calendarDay(to, timezone!) } : {}),
      },
    },
  );
  assertPaymentAnalyticsResponse(data);
  return data;
}
