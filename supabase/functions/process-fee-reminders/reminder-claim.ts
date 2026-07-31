export interface ReminderClaimInput {
  tenant_id: string;
  rule_id: string;
  invoice_id: string;
  student_id: string | null;
  channel: string;
  /** UTC calendar day (`YYYY-MM-DD`) that owns this delivery attempt. */
  claim_date: string;
}

export interface ReminderClaimResult {
  claimed: boolean;
  id: string;
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
}

/**
 * Derive a valid UUID from the semantic delivery key. `fee_reminder_logs.id`
 * is already a primary key, so this turns its existing uniqueness guarantee
 * into the atomic one-reminder-per-rule/invoice/day reservation.
 */
export async function reminderClaimId(input: ReminderClaimInput): Promise<string> {
  const key = [
    input.tenant_id,
    input.rule_id,
    input.invoice_id,
    input.claim_date,
  ].join(":");
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)),
  ).slice(0, 16);
  // RFC 4122 variant + deterministic (version 5-shaped) UUID bits.
  digest[6] = (digest[6] & 0x0f) | 0x50;
  digest[8] = (digest[8] & 0x3f) | 0x80;
  const hex = [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${
    hex.slice(16, 20)
  }-${hex.slice(20)}`;
}

/** Reserve delivery before any paid provider side effect. */
export async function claimReminderDelivery(
  // deno-lint-ignore no-explicit-any
  client: any,
  input: ReminderClaimInput,
): Promise<ReminderClaimResult> {
  const id = await reminderClaimId(input);
  const now = new Date().toISOString();
  const { error: insertError } = await client.from("fee_reminder_logs").insert({
    id,
    tenant_id: input.tenant_id,
    rule_id: input.rule_id,
    invoice_id: input.invoice_id,
    student_id: input.student_id,
    channel: input.channel,
    status: "pending",
    sent_at: null,
    created_at: now,
    updated_at: now,
  });
  if (!insertError) return { claimed: true, id };

  const errorCode = typeof insertError === "object" && insertError !== null &&
      "code" in insertError
    ? String((insertError as { code: unknown }).code)
    : "";
  if (errorCode !== "23505") {
    throw new Error(
      `fee reminder reservation failed for invoice ${input.invoice_id}: ${
        errorText(insertError)
      }`,
    );
  }

  // A prior provider failure is retryable. The status compare-and-set lets
  // only one later invocation reclaim it; pending/sent claims remain locked.
  const { data: reclaimed, error: reclaimError } = await client
    .from("fee_reminder_logs")
    .update({ status: "pending", sent_at: null, updated_at: now })
    .eq("id", id)
    .eq("tenant_id", input.tenant_id)
    .eq("status", "failed")
    .select("id")
    .maybeSingle();
  if (reclaimError) {
    throw new Error(
      `fee reminder reservation reclaim failed for invoice ${input.invoice_id}: ${
        errorText(reclaimError)
      }`,
    );
  }
  return { claimed: Boolean(reclaimed), id };
}

/** Confirm the real provider outcome on the claim won before dispatch. */
export async function finalizeReminderClaim(
  // deno-lint-ignore no-explicit-any
  client: any,
  id: string,
  tenantId: string,
  status: "sent" | "failed",
): Promise<void> {
  const now = new Date().toISOString();
  const { data, error } = await client
    .from("fee_reminder_logs")
    .update({
      status,
      sent_at: status === "sent" ? now : null,
      updated_at: now,
    })
    .eq("id", id)
    .eq("tenant_id", tenantId)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (error || !data) {
    throw new Error(
      `fee reminder claim finalization failed for ${id}: ${
        error ? errorText(error) : "claim matched no pending row"
      }`,
    );
  }
}

/** Remove a claim when no provider call was made (for example, no contact). */
export async function releaseReminderClaim(
  // deno-lint-ignore no-explicit-any
  client: any,
  id: string,
  tenantId: string,
): Promise<void> {
  const { error } = await client
    .from("fee_reminder_logs")
    .delete()
    .eq("id", id)
    .eq("tenant_id", tenantId)
    .eq("status", "pending");
  if (error) {
    throw new Error(
      `fee reminder claim release failed for ${id}: ${errorText(error)}`,
    );
  }
}
