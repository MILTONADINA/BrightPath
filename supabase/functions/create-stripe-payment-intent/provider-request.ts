import type { StripeMinorUnitAmount } from "../_shared/stripe-amount.ts";

const PAYMENT_INTENT_STATUSES = new Set([
  "canceled",
  "processing",
  "requires_action",
  "requires_capture",
  "requires_confirmation",
  "requires_payment_method",
  "succeeded",
]);

export interface StripeSubscriptionIntentTerms {
  amount: StripeMinorUnitAmount;
  currency: string;
  tenantId: string;
  invoiceId: string;
  paymentId: string;
  livemode: boolean;
  expectedId?: string;
}

export interface CheckedStripeSubscriptionIntent {
  id: string;
  status: string;
  client_secret: string | null;
}

function exactMetadata(
  value: unknown,
  terms: StripeSubscriptionIntentTerms,
): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const metadata = value as Record<string, unknown>;
  const keys = Object.keys(metadata).sort();
  return keys.join(",") ===
      "invoice_id,subscription_payment_id,tenant_id" &&
    metadata.tenant_id === terms.tenantId &&
    metadata.invoice_id === terms.invoiceId &&
    metadata.subscription_payment_id === terms.paymentId;
}

/**
 * Prove a Stripe object is the exact provider-side form of this durable
 * reservation before handing its secret to a caller or persisting its id.
 */
export function checkedStripeSubscriptionIntent(
  value: unknown,
  terms: StripeSubscriptionIntentTerms,
): CheckedStripeSubscriptionIntent | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const intent = value as Record<string, unknown>;
  if (
    typeof intent.id !== "string" || !intent.id ||
    (terms.expectedId !== undefined && intent.id !== terms.expectedId) ||
    !Number.isSafeInteger(intent.amount) || intent.amount !== terms.amount ||
    intent.currency !== terms.currency || intent.livemode !== terms.livemode ||
    typeof intent.status !== "string" ||
    !PAYMENT_INTENT_STATUSES.has(intent.status) ||
    !(intent.client_secret === null ||
      (typeof intent.client_secret === "string" && intent.client_secret)) ||
    !exactMetadata(intent.metadata, terms)
  ) return null;
  return {
    id: intent.id,
    status: intent.status,
    client_secret: intent.client_secret,
  };
}

/**
 * Build the one immutable Stripe idempotency payload from server-owned terms.
 * Caller metadata/email is deliberately absent: a retry cannot change Stripe's
 * parameters after the provider created an intent but local handoff failed.
 */
export function stripeSubscriptionIntentParameters(input: {
  amount: StripeMinorUnitAmount;
  currency: string;
  tenantId: string;
  invoiceId: string;
  paymentId: string;
}) {
  return {
    amount: input.amount,
    currency: input.currency,
    metadata: {
      tenant_id: input.tenantId,
      invoice_id: input.invoiceId,
      subscription_payment_id: input.paymentId,
    },
    automatic_payment_methods: { enabled: true },
  } as const;
}

export function stripePlatformLivemode(secret: string): boolean | null {
  if (secret.startsWith("sk_live_")) return true;
  if (secret.startsWith("sk_test_")) return false;
  return null;
}
