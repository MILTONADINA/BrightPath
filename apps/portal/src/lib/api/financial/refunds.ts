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
import {
  ledgerRefundOperationKey,
  ledgerRefundRequestBody,
  parseLedgerRefund,
  validateLedgerRefundRequest,
  type LedgerRefund,
  type LedgerRefundRequestInput,
} from './ledger-refund-wire';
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
 * One refund write path: local validation first, then the delegated route with
 * its Idempotency-Key, then the exact ledger response. Nothing is coerced.
 */
async function postLedgerRefund(
  path: '/finance/refunds' | '/finance/refunds/full',
  input: LedgerRefundRequestInput,
  amount?: string,
): Promise<LedgerRefund> {
  const issues = validateLedgerRefundRequest(
    input,
    amount === undefined ? {} : { amount },
  );
  if (issues.length > 0) throw new Error(issues[0].message);
  const { data } = await backendApi.post(
    path,
    ledgerRefundRequestBody(input, amount),
    {
      headers: {
        'idempotency-key': ledgerRefundOperationKey(
          input.paymentId,
          input.operationId,
        ),
      },
    },
  );
  return parseLedgerRefund(data);
}

/**
 * Request a full refund for a payment (POST /finance/refunds/full). The
 * backend derives requested_by and the exact remaining refundable headroom
 * under the payment lock, so a prior manual/provider/dispute reversal cannot
 * make this client submit the stale gross capture. Only the ledger refund
 * fact is returned: status is requested | applied | rejected, never a legacy
 * "processed".
 */
export async function refundPayment(
  input: LedgerRefundRequestInput,
): Promise<LedgerRefund> {
  return postLedgerRefund('/finance/refunds/full', input);
}

/**
 * Request a measured refund of one payment (POST /finance/refunds). The
 * amount is an exact decimal string; the destination and its reference are
 * part of the request, never inferred on the client.
 */
export async function requestMeasuredRefund(
  input: LedgerRefundRequestInput,
  amount: string,
): Promise<LedgerRefund> {
  return postLedgerRefund('/finance/refunds', input, amount);
}

/**
 * Approve a requested refund (POST /finance/refunds/:id/approve). The approver
 * (approved_by) is derived SERVER-SIDE from req.user.sub — never sent by the
 * client, so no actor id is accepted here. The ledger answers the single
 * requested -> applied | rejected decision.
 */
export async function approveRefund(refundId: string): Promise<LedgerRefund> {
  const { data } = await backendApi.post(
    `/finance/refunds/${refundId}/approve`,
    {},
  );
  return parseLedgerRefund(data);
}

/** Reject a requested refund (POST /finance/refunds/:id/reject). */
export async function rejectRefund(refundId: string): Promise<LedgerRefund> {
  const { data } = await backendApi.post(
    `/finance/refunds/${refundId}/reject`,
    {},
  );
  return parseLedgerRefund(data);
}

/**
 * Confirm a refund the ledger has ALREADY applied (POST
 * /finance/refunds/:id/process). This is a read-only confirmation: it never
 * transitions requested -> applied and answers 409 when the refund is not
 * applied, so the portal must not present it as "process the payout".
 */
export async function confirmAppliedRefund(
  refundId: string,
): Promise<LedgerRefund> {
  const { data } = await backendApi.post(
    `/finance/refunds/${refundId}/process`,
    {},
  );
  return parseLedgerRefund(data);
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
