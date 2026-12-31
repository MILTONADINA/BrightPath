/** Feature 93 R-7 and H-1..H-7, on the paths backend/openapi.json declares. */
import { backendApi } from '@/lib/api/backend-api-client';
import { collectionMutation, collectionRead } from '@/pages/finance/collection/collection-online-only';

export type HeldExitKind = 'apply' | 'return_owed';

export interface HeldExit {
  exit_id: string;
  exit: HeldExitKind;
  invoice_id: string | null;
  reason: string;
  drafted_by: string;
  approved_by: string | null;
  provider_return_ref: string | null;
}

export interface ReviewItem {
  payment_id: string;
  tenant_id: string;
  school_id: string;
  provider: 'mpesa' | 'stripe';
  currency: 'USD' | 'KES';
  amount_minor: string;
  status: string;
  held: {
    offer: 'apply' | 'return_only' | null;
    exit: HeldExit | null;
    invoices: { invoice_id: string; invoice_number: string; outstanding_minor: string }[];
  };
}

export interface ReviewPage {
  items: ReviewItem[];
  next_cursor: string | null;
}

const idempotent = (intentId: string) => ({ headers: { 'Idempotency-Key': intentId } });

const post = (intentId: string, path: string, body: Record<string, string>) =>
  collectionMutation(intentId, (id) =>
    backendApi.post<{ exit_id: string }>(path, { ...body, intent_id: id }, idempotent(id)),
  );

export async function listReview(cursor: string | null): Promise<ReviewPage> {
  const { data } = await collectionRead(() =>
    backendApi.get<ReviewPage>('/platform/payments/review', {
      params: { limit: 25, ...(cursor ? { cursor } : {}) },
    }),
  );
  return data;
}

export const draftExit = (
  intentId: string,
  paymentId: string,
  body: { exit: HeldExitKind; reason: string; invoice_id?: string },
) => post(intentId, `/platform/payments/${encodeURIComponent(paymentId)}/held-exits`, body);

export const approveExit = (intentId: string, exitId: string) =>
  post(intentId, `/platform/payments/held-exits/${encodeURIComponent(exitId)}/approval`, {});

export const recordReturn = (intentId: string, exitId: string, ref: string) =>
  post(intentId, `/platform/payments/held-exits/${encodeURIComponent(exitId)}/return`, {
    provider_return_ref: ref,
  });
