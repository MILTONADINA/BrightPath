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
import { fetchAllRows } from '../pagination';
import { toExactMoneyString } from '@/lib/exact-money';
import type { Payment } from './types';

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
  page: number;
  limit: number;
}

// UI-facing payment-history row consumed by PaymentHistoryView.
export interface PaymentHistoryRow {
  id: string;
  amount: string;
  currency: string;
  payment_type: string;
  payment_method: string;
  status: string;
  transaction_id: string | null;
  transaction_ref: string | null;
  description: string | null;
  created_at: string;
}

// Aggregate payment statistics (GET /finance/analytics/payments).
export interface PaymentStats {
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

// Raw backend row shapes (subset of fields we read).
interface RawRefund {
  id: string;
  amount: string;
  currency?: string | null;
  reason?: string | null;
  status: string;
  created_at: string;
  payments?: { receipt_number?: string | null } | null;
  students?: {
    first_name?: string | null;
    last_name?: string | null;
  } | null;
}

interface RawPaymentRow {
  id: string;
  amount: string;
  currency?: string | null;
  payment_method?: string | null;
  status?: string | null;
  receipt_number?: string | null;
  payment_reference?: string | null;
  notes?: string | null;
  created_at?: string | null;
  payment_date?: string | null;
}

function asArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  const wrapped = (data as { data?: unknown })?.data;
  return Array.isArray(wrapped) ? (wrapped as T[]) : [];
}

// ---------------------------------------------------------------------------
// Refunds
// ---------------------------------------------------------------------------

/** List one backend page of refunds for the current tenant. */
export async function fetchRefunds(
  params?: RefundsPageParams,
): Promise<RefundListItem[]> {
  const { data } = params
    ? await backendApi.get('/finance/refunds', { params })
    : await backendApi.get('/finance/refunds');
  return asArray<RawRefund>(data).map((r) => ({
    id: r.id,
    amount: toExactMoneyString(r.amount, 'refund amount'),
    currency: r.currency ?? 'KES',
    reason: r.reason ?? null,
    status: r.status,
    created_at: r.created_at,
    student: {
      full_name:
        [r.students?.first_name, r.students?.last_name]
          .filter(Boolean)
          .join(' ')
          .trim() || 'Unknown',
    },
    payment: { reference: r.payments?.receipt_number ?? '-' },
  }));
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
): Promise<unknown> {
  const { data: payment } = await backendApi.get<Payment>(
    `/finance/payments/${paymentId}`,
  );
  const { data } = await backendApi.post('/finance/refunds', {
    payment_id: paymentId,
    amount: toExactMoneyString(payment.amount, 'Refund amount'),
    reason,
  });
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
  _startDate?: string,
  _endDate?: string,
): Promise<PaymentStats> {
  const { data } = await backendApi.get<PaymentStats>(
    '/finance/analytics/payments',
  );
  return data;
}

/** All payments for the current tenant (GET /finance/payments). */
export async function fetchTenantPayments(): Promise<unknown[]> {
  const { data } = await backendApi.get('/finance/payments');
  return asArray<unknown>(data);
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
  const params: Record<string, string | number> = { limit: 100 };
  if (filters?.method && filters.method !== 'all') params.method = filters.method;
  if (filters?.status && filters.status !== 'all') params.status = filters.status;
  const payments = await fetchAllRows<RawPaymentRow>((after) =>
    backendApi.get<RawPaymentRow[]>('/finance/payments/export-page', {
      params: { ...params, ...(after ? { after } : {}) },
    }),
  );
  return payments.map((p) => ({
    id: p.id,
    amount: toExactMoneyString(p.amount, 'payment amount'),
    currency: p.currency ?? 'KES',
    payment_type: 'payment',
    payment_method: p.payment_method ?? 'unknown',
    status: p.status ?? 'completed',
    transaction_id: p.receipt_number ?? null,
    transaction_ref: p.payment_reference ?? null,
    description: p.notes ?? null,
    created_at: p.created_at ?? p.payment_date ?? new Date().toISOString(),
  }));
}
