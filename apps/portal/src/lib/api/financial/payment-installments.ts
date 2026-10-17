import { backendApi } from '../backend-api-client';

export interface RecordedInstallment {
  id: string;
  amount: string;
  currency: string;
  due_date: string;
  status: string;
  paid_date: string | null;
}

// Mark a single installment paid from the Payment Plans tab. Keyed by the
// installment's real id (not a positional index) so the row the user clicked is
// the row the backend settles. tenant/plan ownership is enforced server-side.
export async function recordInstallmentPayment(
  planId: string,
  installmentId: string
): Promise<RecordedInstallment> {
  const { data } = await backendApi.patch<RecordedInstallment>(
    `/finance/payment-plans/${planId}/installments/${installmentId}`,
    { status: 'paid' }
  );
  return data;
}
