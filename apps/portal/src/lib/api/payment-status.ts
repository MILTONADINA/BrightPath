/** J076: the stored status of initiated mobile-money payments (read only). */
import { backendApi } from '@/lib/api/backend-api-client';

export interface PaymentInitiation {
  reference: string;
  payment_id: string;
  method: string;
  status: string;
  receipt_number: string;
  initiated_at: string;
  updated_at: string;
}

export interface PaymentInitiationPage {
  pagination: 'LIVE_KEYSET';
  items: PaymentInitiation[];
  next_cursor: string | null;
}

export async function listPaymentInitiations(cursor?: string): Promise<PaymentInitiationPage> {
  const { data } = await backendApi.get<PaymentInitiationPage>('/payments/initiations', {
    params: { limit: 25, cursor },
  });
  return data;
}

export async function getPaymentStatus(reference: string): Promise<PaymentInitiation> {
  const { data } = await backendApi.get<PaymentInitiation>(
    `/payments/status/${encodeURIComponent(reference)}`,
  );
  return data;
}
