export interface StripeIntentSnapshot {
  id: string;
  status: string;
  client_secret: string | null;
}

export type StripeIntentRecoveryOutcome =
  | {
    kind: "replay";
    response: {
      success: true;
      payment_intent_id: string;
      client_secret: string;
    };
  }
  | { kind: "cancelled" }
  | { kind: "blocked"; code: string };

/**
 * Validate a provider lookup before exposing its client secret. A canceled
 * intent must advance to a fresh idempotency generation; every other known
 * state remains the same provider object and is safe to return for SDK resume
 * or status polling.
 */
export function evaluateRecoveredStripeIntent(
  expectedId: string,
  intent: StripeIntentSnapshot,
): StripeIntentRecoveryOutcome {
  if (intent.id !== expectedId) {
    return { kind: "blocked", code: "PAYMENT_STATE_MISMATCH" };
  }
  if (intent.status === "canceled") return { kind: "cancelled" };
  if (!intent.client_secret) {
    return { kind: "blocked", code: "PAYMENT_RECOVERY_UNAVAILABLE" };
  }
  return {
    kind: "replay",
    response: {
      success: true,
      payment_intent_id: intent.id,
      client_secret: intent.client_secret,
    },
  };
}
