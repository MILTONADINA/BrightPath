import { browserStore } from '@/lib/auth/durable-auth-storage';

const operationIds = new Map<string, string>();
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function operationKey(paymentId: string, amount: string): string {
  return `brightpath:stripe-refund:${paymentId}:${amount}`;
}

function readStored(key: string, paymentId: string, amount: string): string | null {
  const memory = operationIds.get(key);
  if (memory) return memory;
  try {
    const stored = browserStore.refundIntent(paymentId, amount).getItem();
    if (stored && UUID_V4.test(stored)) {
      operationIds.set(key, stored);
      return stored;
    }
  } catch {
    // Memory still gives same-tab retry stability when storage is unavailable.
  }
  return null;
}

export function stripeRefundOperationId(paymentId: string, amount: string): string {
  const key = operationKey(paymentId, amount);
  const existing = readStored(key, paymentId, amount);
  if (existing) return existing;
  const created = globalThis.crypto.randomUUID();
  operationIds.set(key, created);
  try {
    browserStore.refundIntent(paymentId, amount).setItem(created);
  } catch {
    // See readStored: memory remains the safe fallback for this tab lifetime.
  }
  return created;
}

export function completeStripeRefundOperation(paymentId: string, amount: string): void {
  const key = operationKey(paymentId, amount);
  operationIds.delete(key);
  try {
    browserStore.refundIntent(paymentId, amount).removeItem();
  } catch {
    // Best effort only; a stale terminal key merely deduplicates at Stripe.
  }
}
