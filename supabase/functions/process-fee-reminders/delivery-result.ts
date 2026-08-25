// Delivery-result interpretation for process-fee-reminders (R5-21).
//
// `supabase.functions.invoke()` does NOT throw on a non-2xx response or on a
// `{ success: false }` body — it resolves with `{ data, error }`. So a fee
// reminder can "succeed" at the invoke layer while the SMS/email provider
// actually rejected the send (e.g. Africa's Talking recipient status !=
// "Success", Infobip non-OK). Counting/logging those as "sent" fabricates
// delivery + compliance records.
//
// This helper centralises the ONE source of truth for "did the provider
// actually accept this message?" so both the runtime and its regression test
// agree. It is intentionally pure (no Supabase client) so it is unit-testable.

export type InvokeResult = {
  // Whatever `send-sms` / `send-email` returned in its 2xx JSON body.
  data?: {
    success?: boolean;
    simulation?: boolean;
    in_doubt?: boolean;
  } | null;
  // Non-null when the invoke itself failed (network / non-2xx / thrown).
  error?: unknown;
};

export type DeliveryOutcome =
  | "delivered"
  | "failed"
  | "skipped"
  | "uncertain";

/**
 * Interpret a `supabase.functions.invoke()` result for a downstream
 * messaging function.
 *
 * A delivery counts as `delivered` ONLY when:
 *   - there was no transport-level `error`, AND
 *   - the provider body explicitly reported `success: true`.
 *
 * Any transport error, or an explicit `success: false` from the provider,
 * is treated as `failed`. We do NOT optimistically assume success on a
 * missing/garbled body: a transport-level 2xx is not proof that a provider
 * accepted the message. An explicit simulation marker is always nondelivery.
 */
export function deliveryOutcomeFromInvoke(
  result: InvokeResult,
): DeliveryOutcome {
  if (result.error) {
    return "failed";
  }
  if (result.data?.simulation === true) {
    return "failed";
  }
  return result.data?.success === true ? "delivered" : "failed";
}

async function errorReportsInDoubt(error: unknown): Promise<boolean> {
  if (!error) return false;
  if (typeof error !== "object" || !("context" in error)) {
    // A transport failure has no authoritative provider response. The request
    // may have been accepted before the response was lost, so retrying with a
    // fresh delivery key would risk a duplicate paid send (INV-CONC-002).
    return true;
  }
  const context = (error as { context?: unknown }).context;
  if (!(context instanceof Response)) return true;
  try {
    const payload = await context.clone().json();
    return Boolean(
      payload && typeof payload === "object" &&
        (payload as { in_doubt?: unknown }).in_doubt === true,
    );
  } catch {
    // A concrete HTTP response with no declared ambiguity is a definite
    // rejection even when its diagnostic body is malformed.
    return false;
  }
}

/**
 * Preserve the raw sender's explicit ambiguous-provider state. A retry must
 * not be called a definite failure: its durable idempotency reservation may
 * represent a message the provider accepted before the response was lost.
 */
export async function deliveryOutcomeWithUncertainty(
  result: InvokeResult,
): Promise<DeliveryOutcome> {
  if (
    result.data?.in_doubt === true || await errorReportsInDoubt(result.error)
  ) {
    return "uncertain";
  }
  return deliveryOutcomeFromInvoke(result);
}

/**
 * Collapse the per-channel outcomes for a single invoice into the status that
 * should be persisted to `fee_reminder_logs` and whether it should increment
 * the `reminders_sent` counter.
 *
 *   - at least one channel delivered  -> "sent"   (counts)
 *   - channels attempted, all failed  -> "failed" (does NOT count)
 *   - nothing attempted (no contact)  -> "skipped"(does NOT count)
 */
export function aggregateInvoiceStatus(
  outcomes: DeliveryOutcome[],
): {
  status: "sent" | "failed" | "skipped" | "uncertain";
  counts: boolean;
} {
  if (outcomes.some((o) => o === "delivered")) {
    return { status: "sent", counts: true };
  }
  if (outcomes.some((o) => o === "uncertain")) {
    return { status: "uncertain", counts: false };
  }
  if (outcomes.some((o) => o === "failed")) {
    return { status: "failed", counts: false };
  }
  return { status: "skipped", counts: false };
}
