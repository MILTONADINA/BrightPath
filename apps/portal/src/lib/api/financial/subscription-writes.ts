import { toExactMoneyString } from '@/lib/exact-money';

import { backendApi } from '../backend-api-client';

/**
 * Create one tenant subscription invoice. The operation UUID is stable across
 * retries and the amount crosses the exact-money DTO boundary as a string.
 */
export async function generateSubscriptionInvoice(
  tenantId: string,
  params: {
    amount: string;
    description: string;
    due_date: string;
    clientRequestId: string;
  },
): Promise<{ invoiceId: string }> {
  const { clientRequestId, ...body } = params;
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      clientRequestId,
    )
  ) {
    throw new Error('A client invoice operation UUID is required');
  }
  const { data } = await backendApi.post<{ invoiceId: string }>(
    `/finance/tenants/${tenantId}/invoices`,
    {
      ...body,
      clientRequestId,
      amount: toExactMoneyString(params.amount, 'Invoice amount'),
    },
    { headers: { 'idempotency-key': clientRequestId } },
  );
  return data;
}

/** Record one exact, externally identified subscription payment. */
export async function recordSubscriptionPayment(
  invoiceId: string,
  params: { amount: string; method: string; transactionId: string },
): Promise<{ paymentId: string }> {
  if (!params.transactionId?.trim()) {
    throw new Error('A stable payment transaction id is required');
  }
  const { data } = await backendApi.post<{ paymentId: string }>(
    `/finance/invoices/${invoiceId}/payments`,
    { ...params, amount: toExactMoneyString(params.amount, 'Payment amount') },
  );
  return data;
}
