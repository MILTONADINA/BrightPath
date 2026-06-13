// R10-11 two-phase guard for subscription-billing initiators.
//
// All initiate-*-payment / create-stripe-payment-intent edge functions commit
// the provider charge FIRST (STK push / request-to-pay / Flutterwave link /
// Stripe PaymentIntent), then persist the pending subscription_payments row.
// supabase-js `.insert()` RESOLVES with `{ error }` on a DB/RLS failure — it
// does NOT throw — so a bare unchecked insert silently loses the pending row
// while the function still returns success. The matching webhook then finds no
// row to reconcile against ("Payment not found"), the invoice is never marked
// paid, and the collected money is lost to the subscription.
//
// This mirrors the round-7 backend fix (finance-momo.service.ts): a failure
// here is CRITICAL and must NOT be swallowed. interpretPendingInsert() turns a
// supabase insert result into a decision: surface a 502 + log when the row
// failed to persist, otherwise proceed to the success response.

export interface SupabaseInsertResult {
  // supabase-js returns a PostgrestError-shaped object (or null) on `.error`.
  error: { message?: string; code?: string } | null;
}

export interface PendingInsertDecision {
  /** True when the pending row persisted and the caller may report success. */
  persisted: boolean;
  /** Operator-facing log line when the row failed to persist (else null). */
  logMessage: string | null;
}

/**
 * Decide whether a post-charge pending-payment insert succeeded. When it
 * failed, the provider charge is already live, so the caller MUST surface a
 * failure (502) and log the orphaned reference for manual reconciliation
 * rather than returning a false success.
 */
export function interpretPendingInsert(
  result: SupabaseInsertResult,
  ctx: { provider: string; invoiceId: string; tenantId: string; reference: string },
): PendingInsertDecision {
  if (result.error) {
    return {
      persisted: false,
      logMessage:
        `${ctx.provider} charge live for invoice ${ctx.invoiceId} ` +
        `(tenant ${ctx.tenantId}, ref ${ctx.reference}) but the pending ` +
        `subscription_payments row failed to persist — manual reconciliation ` +
        `required: ${result.error.message ?? "unknown DB error"}`,
    };
  }
  return { persisted: true, logMessage: null };
}
