/**
 * Payment reversal request (POST /finance/payments/:id/reversals).
 *
 * BP-PAYMENT-REVERSAL-001 (LB-06-F04). The backend derives the preparer from
 * the JWT and re-checks the payment's method, status and scope under its lock,
 * so the client sends only the payment id, the reason and an idempotency token.
 * The approver decision is not exposed here: a different finance approver
 * decides a request, and the portal has no endpoint that lists requests yet.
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
