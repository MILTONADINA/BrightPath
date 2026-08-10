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
  data?: { success?: boolean; simulation?: boolean } | null;
  // Non-null when the invoke itself failed (network / non-2xx / thrown).
  error?: unknown;
};

export type DeliveryOutcome = "delivered" | "failed" | "skipped";

/**
 * Interpret a `supabase.functions.invoke()` result for a downstream
 * messaging function.
 *
 * A delivery counts as `delivered` ONLY when:
 *   - there was no transport-level `error`, AND
 *   - the provider body did not explicitly report `success: false`.
 *
 * Any transport error, or an explicit `success: false` from the provider,
 * is treated as `failed`. We do NOT optimistically assume success on a
 * missing/garbled body — but a 2xx body that simply omits `success`
 * (older provider shape) is treated as delivered to avoid false negatives.
 * An explicit simulation marker is always nondelivery.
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
  if (result.data && result.data.success === false) {
    return "failed";
  }
  return "delivered";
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
): { status: "sent" | "failed" | "skipped"; counts: boolean } {
  if (outcomes.some((o) => o === "delivered")) {
    return { status: "sent", counts: true };
  }
  if (outcomes.some((o) => o === "failed")) {
    return { status: "failed", counts: false };
  }
  return { status: "skipped", counts: false };
}
