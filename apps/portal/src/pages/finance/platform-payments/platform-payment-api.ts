/**
 * Feature 93 R-3..R-5 and R-11: a school paying the platform, on the paths
 * backend/openapi.json declares. Online-only: nothing is queued or cached.
 */
import { backendApi } from '@/lib/api/backend-api-client';
import { apiErrorCode, isReleaseDisabledError } from '@/lib/api/step-up-signal';
import {
  collectionMutation,
  collectionRead,
} from '@/pages/finance/collection/collection-online-only';

export interface PlatformBill {
  school_id: string;
  school_name: string;
  invoice_id: string;
  invoice_number: string;
  due_date: string;
  currency: 'USD' | 'KES';
  due_minor: string;
  payment_id: string | null;
}

export interface PlatformPaymentStatus {
  payment_id: string;
  status: 'not_started' | 'pending' | 'paid' | 'failed' | 'indeterminate' | 'quarantined';
  provider: 'mpesa' | 'stripe';
  currency: 'USD' | 'KES';
  amount_minor: string;
  settlement: 'settled' | 'refund_required' | 'unsettled' | null;
  reconciliation_required: boolean;
  operator_action_required: boolean;
  /** False where no provider account is set up. */
  available: boolean;
}

export interface PlatformCardCheckout {
  payment_intent_id: string;
  client_secret: string;
  publishable_key: string;
}

const idempotent = (intentId: string) => ({ headers: { 'Idempotency-Key': intentId } });
const payment = (id: string) => `/platform-payments/${encodeURIComponent(id)}`;

/** Exact minor units as text to decimal text; both currencies have two places. */
export function decimalFromMinor(minor: string): string {
  const digits = minor.padStart(3, '0');
  return `${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

export async function listPlatformBills(): Promise<PlatformBill[]> {
  const { data } = await collectionRead(() =>
    backendApi.get<{ items: PlatformBill[] }>('/platform-payment-bills')
  );
  return data.items;
}

export async function publishPlatformQuote(
  intentId: string,
  bill: Pick<PlatformBill, 'invoice_id' | 'school_id'>
): Promise<PlatformPaymentStatus> {
  const path = `/platform-payment-bills/${encodeURIComponent(bill.invoice_id)}/schools/${encodeURIComponent(bill.school_id)}/quote`;
  const { data } = await collectionMutation(intentId, (id) =>
    backendApi.post<PlatformPaymentStatus>(path, { intent_id: id }, idempotent(id))
  );
  return data;
}

export async function readPlatformPayment(paymentId: string): Promise<PlatformPaymentStatus> {
  const { data } = await collectionRead(() =>
    backendApi.get<PlatformPaymentStatus>(payment(paymentId))
  );
  return data;
}

export async function startPlatformPayment(
  intentId: string,
  paymentId: string,
  phone: string | null
): Promise<PlatformPaymentStatus> {
  const { data } = await collectionMutation(intentId, (id) =>
    backendApi.post<PlatformPaymentStatus>(
      `${payment(paymentId)}/start`,
      { intent_id: id, ...(phone ? { phone_number: phone } : {}) },
      idempotent(id)
    )
  );
  return data;
}

export async function readCardCheckout(paymentId: string): Promise<PlatformCardCheckout> {
  const { data } = await collectionRead(() =>
    backendApi.get<PlatformCardCheckout>(`${payment(paymentId)}/card-checkout`)
  );
  return data;
}

/** Fixed copy by refusal code; a failed read is never shown as empty. */
export function platformPaymentFailure(error: unknown, fallback: string): string {
  const code = apiErrorCode(error);
  if (isReleaseDisabledError(error)) return "This is not available in your school's release.";
  if (code === 'PROVIDER_NOT_CONFIGURED')
    return 'Online payment is not set up yet. Nothing was sent.';
  if (code === 'PLATFORM_PAYMENT_PHONE_INVALID')
    return 'Enter a Kenyan M-Pesa number, such as 254700000000.';
  return fallback;
}
