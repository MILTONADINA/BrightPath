import {
  stripeSubscriptionReservationKey,
} from "./subscription-collection-lifecycle.ts";
import {
  canonicalDecimalMoney,
  type DecimalMoneyString,
} from "../_shared/exact-money.ts";

// Guard: block a card charge while another subscription_payments row for the
// same invoice is still 'pending'.
//
// Bug class: of the four subscription-billing initiators, only
// create-stripe-payment-intent lacked the double-tap guard that
// initiate-mpesa-payment implements inline. The outstanding-balance maths
// (`alreadyPaid`) only aggregates status='completed' rows, so an in-flight
// M-Pesa STK push (row 'pending') contributes 0 — the card path then mints a
// live PaymentIntent for the FULL invoice total. Both legs settle and the
// tenant is charged twice for one subscription invoice, with the second
// webhook flipping an already-'paid' invoice.
//
// A Stripe PaymentIntent remains confirmable after two minutes, so an unrelated
// pending row blocks until reconciliation changes its state. The one safe
// exception is replaying the cached client secret for that exact sole pending
// card intent. The lookup also FAILS CLOSED: a null/errored result must never be
// read as "no pending payment".

export interface PendingLookupResult {
  // supabase-js resolves with { data, error } — it does NOT throw.
  data: unknown[] | null;
  error: { message?: string; code?: string } | null;
}

export interface CachedStripeIntent {
  response: unknown;
  statusCode: number;
}

export interface PaymentAttemptLookupResult {
  data: {
    payment_reference?: unknown;
    payment_method?: unknown;
    status?: unknown;
  } | null;
  error: { message?: string; code?: string } | null;
}

export type StripeIntentRetryDecision =
  | { kind: "proceed" }
  | { kind: "recover"; paymentIntentId: string }
  | { kind: "resume_handoff"; paymentId: string; reservationKey: string }
  | { kind: "blocked"; cooldown: CooldownDecision }
  | { kind: "replay"; response: unknown; statusCode: number };

export interface ExpectedStripePayment {
  amount: DecimalMoneyString;
  currency: string;
}

export interface CooldownDecision {
  /** True when the caller must abort before creating the PaymentIntent. */
  blocked: boolean;
  /** HTTP status to return when blocked (0 when not blocked). */
  status: number;
  /** Response body to return when blocked (null when not blocked). */
  body: { error: string; code: string } | null;
}

const PROCEED: CooldownDecision = { blocked: false, status: 0, body: null };

/**
 * Decide whether a new card charge may proceed given the active pending
 * subscription_payments lookup. A read error blocks (503) rather than
 * proceeding, because proceeding would double-charge.
 */
export function evaluatePendingCooldown(
  result: PendingLookupResult,
): CooldownDecision {
  if (result.error) {
    return {
      blocked: true,
      status: 503,
      body: {
        error: "Could not verify in-flight payments; please retry",
        code: "PAYMENT_PRECHECK_FAILED",
      },
    };
  }
  if ((result.data ?? []).length > 0) {
    return {
      blocked: true,
      status: 409,
      body: {
        error:
          "A payment for this invoice is already being processed. Resolve or cancel it before retrying.",
        code: "PAYMENT_IN_PROGRESS",
      },
    };
  }
  return PROCEED;
}

export function evaluateStripeIntentRetry(
  pendingLookup: PendingLookupResult,
  cachedIntent: CachedStripeIntent | null,
  cachedAttemptLookup: PaymentAttemptLookupResult = {
    data: null,
    error: null,
  },
  expectedPayment?: ExpectedStripePayment,
): StripeIntentRetryDecision {
  if (cachedIntent) {
    const paymentIntentId = cachedStripeIntentId(cachedIntent);
    const rows = Array.isArray(pendingLookup.data) ? pendingLookup.data : [];
    const soleRow = rows.length === 1 && typeof rows[0] === "object" &&
        rows[0] !== null
      ? rows[0] as Record<string, unknown>
      : null;
    const matchesCachedIntent = !pendingLookup.error && paymentIntentId &&
      soleRow?.payment_reference === paymentIntentId &&
      soleRow?.payment_method === "card";

    if (matchesCachedIntent) {
      return {
        kind: "replay",
        response: cachedIntent.response,
        statusCode: cachedIntent.statusCode,
      };
    }

    if (pendingLookup.error) {
      return {
        kind: "blocked",
        cooldown: evaluatePendingCooldown(pendingLookup),
      };
    }
    const exactAttempt = cachedAttemptLookup.data;
    const retryableFailedAttempt = rows.length === 0 &&
      !cachedAttemptLookup.error &&
      paymentIntentId &&
      exactAttempt?.payment_reference === paymentIntentId &&
      exactAttempt?.payment_method === "card" &&
      exactAttempt?.status === "failed";
    if (retryableFailedAttempt) {
      return {
        kind: "replay",
        response: cachedIntent.response,
        statusCode: cachedIntent.statusCode,
      };
    }
    if (rows.length === 0 && cachedAttemptLookup.error) {
      return {
        kind: "blocked",
        cooldown: {
          blocked: true,
          status: 503,
          body: {
            error: "Could not verify the prior card attempt; please retry",
            code: "PAYMENT_PRECHECK_FAILED",
          },
        },
      };
    }
    return {
      kind: "blocked",
      cooldown: {
        blocked: true,
        status: 409,
        body: {
          error:
            "The cached payment intent no longer matches the sole pending payment. Reconcile it before retrying.",
          code: "PAYMENT_STATE_MISMATCH",
        },
      },
    };
  }

  const rows = Array.isArray(pendingLookup.data) ? pendingLookup.data : [];
  const soleRow = rows.length === 1 && typeof rows[0] === "object" &&
      rows[0] !== null
    ? rows[0] as Record<string, unknown>
    : null;
  const pendingAmount = canonicalDecimalMoney(soleRow?.amount);
  const matchesExpectedPayment = expectedPayment &&
    pendingAmount === expectedPayment.amount &&
    typeof soleRow?.currency === "string" &&
    soleRow.currency.toLowerCase() === expectedPayment.currency.toLowerCase();
  const localReservationKey = typeof soleRow?.payment_reference === "string"
    ? stripeSubscriptionReservationKey(soleRow.payment_reference)
    : null;
  if (
    !pendingLookup.error &&
    soleRow?.payment_method === "card" &&
    typeof soleRow?.id === "string" &&
    localReservationKey
  ) {
    return {
      kind: "resume_handoff",
      paymentId: soleRow.id,
      reservationKey: localReservationKey,
    };
  }
  if (
    !pendingLookup.error &&
    soleRow?.payment_method === "card" &&
    typeof soleRow.payment_reference === "string" &&
    matchesExpectedPayment
  ) {
    return {
      kind: "recover",
      paymentIntentId: soleRow.payment_reference,
    };
  }

  const cooldown = evaluatePendingCooldown(pendingLookup);
  if (cooldown.blocked) return { kind: "blocked", cooldown };
  return { kind: "proceed" };
}

export function cachedStripeIntentId(
  cachedIntent: CachedStripeIntent,
): string | null {
  const response = cachedIntent.response;
  return typeof response === "object" && response !== null &&
      "payment_intent_id" in response &&
      typeof response.payment_intent_id === "string"
    ? response.payment_intent_id
    : null;
}
