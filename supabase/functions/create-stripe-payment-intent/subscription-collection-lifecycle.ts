import {
  requireExactSubscriptionReservationWrite,
} from "../_shared/subscription-collection-reservation.ts";

type DbError = { code?: string; message?: string } | null;

export interface StripeSubscriptionCollectionIdentity {
  id: string;
  tenantId: string;
  invoiceId: string;
  localReference: string;
}

export interface StripeSubscriptionCollectionStore {
  handoff: (
    identity: StripeSubscriptionCollectionIdentity,
    providerReference: string,
  ) => PromiseLike<{
    data: Array<{ id?: string }> | null;
    error: DbError;
  }>;
  retire: (
    identity: StripeSubscriptionCollectionIdentity,
    status: "failed" | "cancelled",
    processedAt: string,
  ) => PromiseLike<{
    data: Array<{ id?: string }> | null;
    error: DbError;
  }>;
}

export function buildStripeSubscriptionCollectionReference(
  intentReservationKey: string,
): string {
  return `stripe-reservation:${intentReservationKey}`;
}

/** Return the Stripe idempotency key embedded in a pre-handoff local row. */
export function stripeSubscriptionReservationKey(
  paymentReference: string,
): string | null {
  const prefix = "stripe-reservation:";
  if (!paymentReference.startsWith(prefix)) return null;
  const key = paymentReference.slice(prefix.length);
  return key.length > 0 ? key : null;
}

export async function handoffStripeSubscriptionCollection(
  store: Pick<StripeSubscriptionCollectionStore, "handoff">,
  identity: StripeSubscriptionCollectionIdentity,
  providerReference: string,
): Promise<void> {
  const result = await store.handoff(identity, providerReference);
  requireExactSubscriptionReservationWrite(
    result,
    identity.id,
    "Stripe PaymentIntent reservation handoff failed",
  );
}

export async function retireStripeSubscriptionCollection(
  store: Pick<StripeSubscriptionCollectionStore, "retire">,
  identity: StripeSubscriptionCollectionIdentity,
  status: "failed" | "cancelled",
  processedAt = new Date().toISOString(),
): Promise<void> {
  const result = await store.retire(identity, status, processedAt);
  requireExactSubscriptionReservationWrite(
    result,
    identity.id,
    `Stripe subscription collection ${status} transition failed`,
  );
}
