/**
 * FR-021 (BP-PAYMENT-ACCESSIBLE-UX-001): the payer view reads one provider
 * intent through the portal's backend client (GET /payments/intents/:id,
 * FinanceCollectionProviderIntentResponseDto). It reads only; there is no
 * initiate or retry-charge call on this surface. Online only: nothing is
 * cached, queued or replayed (FR-006).
 */
import { backendApi } from '@/lib/api/backend-api-client';
import { collectionRead } from '../collection-online-only';

/** The fields of the wire response this view uses; money stays a string. */
export interface PayerIntentWire {
  id: string;
  state: 'reserved' | 'indeterminate' | 'settled' | 'failed';
  /** Exact decimal string from the server, e.g. "1500.00". */
  reserved_amount: string;
  /** ISO 4217 code from the server record. */
  currency: string;
}

export async function getPayerIntent(intentId: string): Promise<PayerIntentWire> {
  const { data } = await collectionRead(() =>
    backendApi.get<PayerIntentWire>(`/payments/intents/${encodeURIComponent(intentId)}`),
  );
  return data;
}
