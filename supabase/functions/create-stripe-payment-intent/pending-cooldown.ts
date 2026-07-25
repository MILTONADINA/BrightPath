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
// Mirrors initiate-mpesa-payment's 2-minute window, but FAILS CLOSED on a read
// error: a null/errored lookup must never be read as "no pending payment"
// (same reasoning as the prior-payments precheck in index.ts).

/** Double-tap window, in ms — kept in lockstep with initiate-mpesa-payment. */
export const PENDING_COOLDOWN_MS = 2 * 60 * 1000;

export interface PendingLookupResult {
  // supabase-js resolves with { data, error } — it does NOT throw.
  data: unknown[] | null;
  error: { message?: string; code?: string } | null;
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

/** ISO timestamp marking the start of the double-tap window. */
export function cooldownCutoffIso(now: number = Date.now()): string {
  return new Date(now - PENDING_COOLDOWN_MS).toISOString();
}

/**
 * Decide whether a new card charge may proceed given the in-window pending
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
      status: 429,
      body: {
        error:
          "A payment for this invoice is already being processed. Please wait 2 minutes before retrying.",
        code: "PAYMENT_COOLDOWN",
      },
    };
  }
  return PROCEED;
}
