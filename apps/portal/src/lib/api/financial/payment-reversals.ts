/**
 * Payment reversal requests (BP-PAYMENT-REVERSAL-001).
 *
 * The preparer requests a reversal (POST /finance/payments/:id/reversals). The
 * approver queue lists requests the caller may decide (GET
 * /finance/payment-reversals/pending) and decides them (approve or reject).
 * The client sends no actor id; the backend derives the actor from the session.
 */

import { backendApi } from '../backend-api-client';

export interface PaymentReversal {
  id: string;
  payment_id: string;
  amount: string;
  currency: string;
  payment_method: string;
  reason: string;
  status: string;
  requested_by: string;
  decided_by: string | null;
  decision_note: string | null;
}

export async function requestPaymentReversal(
  paymentId: string,
  reason: string,
  operationToken: string,
): Promise<PaymentReversal> {
  const { data } = await backendApi.post(
    `/finance/payments/${paymentId}/reversals`,
    { reason: reason.trim() },
    {
      headers: {
        'idempotency-key': `reversal:${paymentId}:${operationToken}`,
      },
    },
  );
  return data;
}

export interface PendingPaymentReversal extends PaymentReversal {
  invoice_id: string | null;
  /** Currency of the invoice the reversal would debit; null when unknown. */
  invoice_currency: string | null;
  created_at: string;
}

export interface PendingPaymentReversalPage {
  items: PendingPaymentReversal[];
  total: number;
  limit: number;
  offset: number;
}

/** One page of requests the caller may decide in their school (limit max 100). */
export async function listPendingPaymentReversals(page: {
  limit: number;
  offset: number;
}): Promise<PendingPaymentReversalPage> {
  const { data } = await backendApi.get<PendingPaymentReversalPage>(
    '/finance/payment-reversals/pending',
    { params: page },
  );
  return data;
}

/** Approve a requested reversal; the backend applies it to the invoice balance. */
export async function approvePaymentReversal(
  id: string,
  note?: string,
): Promise<PaymentReversal> {
  const trimmed = note?.trim();
  const { data } = await backendApi.post<PaymentReversal>(
    `/finance/payment-reversals/${id}/approve`,
    trimmed ? { note: trimmed } : {},
  );
  return data;
}

/** Reject a requested reversal. The backend requires a non-blank reason. */
export async function rejectPaymentReversal(
  id: string,
  reason: string,
): Promise<PaymentReversal> {
  const { data } = await backendApi.post<PaymentReversal>(
    `/finance/payment-reversals/${id}/reject`,
    { note: reason.trim() },
  );
  return data;
}
