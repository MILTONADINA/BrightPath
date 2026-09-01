/**
 * Financial API — Refunds, Overdue Payments, Stats & Payment History
 *
 * These wrap real backend /finance endpoints and map the raw backend rows into
 * the flattened shapes the portal UI (RefundsManager, PaymentHistoryView)
 * consumes. Authorization (role + tenant) is enforced server-side by the
 * finance controllers; the approver/rejecter identity is derived from the JWT
 * (req.user.sub) — the portal never sends a client-supplied actor id.
 */

import { backendApi } from '../backend-api-client';
import { unwrapPage, type PageMeta } from '../pagination';
import { toExactMoneyString } from '@/lib/exact-money';
import type { Payment } from './types';
import {
  assertRefundPage,
  type RefundPageWireItem,
} from './refund-page-validation';
import { fetchAllPaymentExportRows } from './payment-export-pages';
import { fetchAllPaymentRows } from './payment-pages';
import { fetchPaymentAnalytics, type PaymentAnalytics } from './payment-analytics';

// ---------------------------------------------------------------------------
// UI-facing shapes
// ---------------------------------------------------------------------------

// UI-facing refund row consumed by RefundsManager. The backend
// (GET /finance/refunds) returns the raw `refunds` row joined with `payments`
// and `students`; fetchRefunds() maps that into this flattened shape.
export interface RefundListItem {
  id: string;
  amount: string;
  currency: string;
  reason: string | null;
  status: string;
  created_at: string;
  student: { full_name: string };
  payment: { reference: string };
}

export interface RefundsPageParams {
  limit: number;
  after?: string;
  status?: string;
}

export interface RefundsPage {
  data: RefundListItem[];
  meta: Required<Pick<PageMeta, 'hasMore' | 'nextCursor' | 'total' | 'limit'>> & {
    generation: string;
  };
}

// UI-facing payment-history row consumed by PaymentHistoryView.
export interface PaymentHistoryRow {
  id: string;
  amount: string;
  currency: string | null;
  payment_type: string;
  payment_method: string;
  status: string;
  transaction_id: string | null;
  transaction_ref: string | null;
  description: string | null;
  created_at: string;
}

// Legacy alias retained for callers of the older stats name. The analytics
// contract carries the currency unit alongside every aggregate.
export type PaymentStats = PaymentAnalytics;

// ---------------------------------------------------------------------------
// Refunds
// ---------------------------------------------------------------------------

/** List one backend page of refunds for the current tenant. */
export async function fetchRefunds(
  params?: RefundsPageParams,
): Promise<RefundsPage> {
  const page = unwrapPage(
    params
      ? await backendApi.get<unknown>('/finance/refunds', { params })
      : await backendApi.get<unknown>('/finance/refunds'),
  );
  assertRefundPage(page, { firstPage: !params?.after });
  const data = page.data.map((r: RefundPageWireItem) => ({
    id: r.id,
    amount: toExactMoneyString(r.amount, 'refund amount'),
    currency: r.currency,
    reason: r.reason,
    status: r.status,
    created_at: r.created_at,
    student: {
      full_name: `${r.students.first_name} ${r.students.last_name}`.trim(),
    },
    payment: { reference: r.payments.receipt_number },
  }));
  return {
    data,
    meta: {
      hasMore: page.meta.hasMore,
      nextCursor: page.meta.nextCursor ?? null,
      total: page.meta.total,
      limit: page.meta.limit,
      generation: page.meta.generation,
    },
  };
}

/**
 * Request a full refund for a payment (POST /finance/refunds). The backend
 * derives requested_by from the JWT; the refundable amount is the payment's
 * outstanding amount, so we resolve it from the payment record.
 *
 * `CreateRefundDto.amount` is guarded by `@IsExactMoney`, so the body must
 * carry an exact decimal STRING — a JSON number is rejected with 400.
 * `payments.amount` is a `@db.Decimal` column and Prisma serialises it back out
 * as a string already, so the fix is to stop coercing it to a float here: the
 * server's own text is forwarded unchanged (canonicalised to 2dp) and an amount
 * that cannot be carried exactly throws instead of being silently rounded.
 */
export async function refundPayment(
  paymentId: string,
  reason: string,
  operationId = 'full',
): Promise<unknown> {
  const { data: payment } = await backendApi.get<Payment>(
    `/finance/payments/${paymentId}`,
  );
  const { data } = await backendApi.post(
    '/finance/refunds',
    {
      payment_id: paymentId,
      amount: toExactMoneyString(payment.amount, 'Refund amount'),
      reason,
    },
    { headers: { 'idempotency-key': `refund:${paymentId}:${operationId}` } },
  );
  return data;
}

/**
 * Approve a pending refund (POST /finance/refunds/:id/approve). The approver
 * (approved_by) is derived SERVER-SIDE from req.user.sub — never sent by the
 * client, so no actor id is accepted here.
 */
export async function approveRefund(refundId: string): Promise<unknown> {
  const { data } = await backendApi.post(
    `/finance/refunds/${refundId}/approve`,
    {},
  );
  return data;
}

/** Reject a pending refund (POST /finance/refunds/:id/reject). */
export async function rejectRefund(refundId: string): Promise<unknown> {
  const { data } = await backendApi.post(
    `/finance/refunds/${refundId}/reject`,
    {},
  );
  return data;
}

/** Execute the accounting transition for an approved refund. */
export async function processApprovedRefund(refundId: string): Promise<unknown> {
  const { data } = await backendApi.post(
    `/finance/refunds/${refundId}/process`,
    {},
  );
  return data;
}

// ---------------------------------------------------------------------------
// Overdue payments / stats / history / tenant payments
// ---------------------------------------------------------------------------

/** Overdue fees summary for the current tenant (GET /finance/overdue-fees). */
export async function fetchOverduePayments(): Promise<unknown> {
  const { data } = await backendApi.get('/finance/overdue-fees');
  return data;
}

/** Aggregate payment statistics (GET /finance/analytics/payments). */
export async function getPaymentStats(
  startDate?: Date,
  endDate?: Date,
  timezone?: string,
): Promise<PaymentStats> {
  // Keep this legacy export on the same canonical path as the newer analytics
  // helper. In particular, never accept dates and then silently omit them from
  // the request; @db.Date fields require tenant-calendar conversion.
  return fetchPaymentAnalytics(startDate, endDate, timezone);
}

/** All payments for the current tenant (GET /finance/payments). */
export async function fetchTenantPayments(): Promise<Payment[]> {
  return fetchAllPaymentRows();
}

/**
 * Payment history for the current tenant, mapped into the PaymentHistoryView
 * row shape. Sourced from the complete cursor-paginated payment export;
 * optional method/status filters are forwarded on every page.
 */
export async function fetchPaymentHistory(filters?: {
  method?: string;
  status?: string;
}): Promise<PaymentHistoryRow[]> {
  const payments = await fetchAllPaymentExportRows({
    ...(filters?.method && filters.method !== 'all'
      ? { method: filters.method }
      : {}),
    ...(filters?.status && filters.status !== 'all'
      ? { status: filters.status }
      : {}),
  });
  return payments.map((p) => ({
    id: p.id,
    amount: toExactMoneyString(p.amount, 'payment amount'),
    currency: p.currency ?? null,
    payment_type: 'payment',
    payment_method: p.payment_method,
    status: p.status,
    transaction_id: p.receipt_number,
    transaction_ref: p.payment_reference ?? null,
    description: p.notes ?? null,
    created_at: p.created_at,
  }));
}
