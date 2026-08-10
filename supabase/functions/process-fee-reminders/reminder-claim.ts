export interface ReminderClaimInput {
  tenant_id: string;
  rule_id: string;
  invoice_id: string;
  student_id: string | null;
  channel: string;
  /** UTC calendar day (`YYYY-MM-DD`) that owns this delivery attempt. */
  claim_date: string;
}

export type ReminderClaimResult =
  | { claimed: true; id: string; lease_token: string }
  | { claimed: false; id: string; lease_token: null };

const REMINDER_CLAIM_LEASE_MS = 10 * 60 * 1000;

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
export async function reminderClaimId(
  input: ReminderClaimInput,
): Promise<string> {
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
  const hex = [...digest].map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${
    hex.slice(16, 20)
  }-${hex.slice(20)}`;
}

/** Reserve delivery before any paid provider side effect. */
export async function claimReminderDelivery(
  // deno-lint-ignore no-explicit-any
  client: any,
  input: ReminderClaimInput,
  nowMs = Date.now(),
): Promise<ReminderClaimResult> {
  const id = await reminderClaimId(input);
  const now = new Date(nowMs).toISOString();
  const staleBefore = new Date(nowMs - REMINDER_CLAIM_LEASE_MS).toISOString();
  const { data: inserted, error: insertError } = await client
    .from("fee_reminder_logs")
    .insert({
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
    })
    .select("id, updated_at")
    .single();
  if (!insertError && inserted?.updated_at) {
    return { claimed: true, id, lease_token: inserted.updated_at };
  }
  if (!insertError) {
    throw new Error(
      `fee reminder reservation failed for invoice ${input.invoice_id}: inserted lease has no updated_at`,
    );
  }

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

  // A prior definite provider failure is retryable. The status compare-and-set
  // lets only one later invocation reclaim it.
  const { data: reclaimed, error: reclaimError } = await client
    .from("fee_reminder_logs")
    .update({ status: "pending", sent_at: null, updated_at: now })
    .eq("id", id)
    .eq("tenant_id", input.tenant_id)
    .eq("status", "failed")
    .select("id, updated_at")
    .maybeSingle();
  if (reclaimError) {
    throw new Error(
      `fee reminder reservation reclaim failed for invoice ${input.invoice_id}: ${
        errorText(reclaimError)
      }`,
    );
  }
  if (reclaimed?.updated_at) {
    return { claimed: true, id, lease_token: reclaimed.updated_at };
  }

  // A worker can terminate after reserving but before it finalizes. Treat
  // updated_at as a lease heartbeat and atomically take over only after it has
  // expired. The downstream raw sender receives this same deterministic `id`
  // as its durable idempotency key, so recovery either replays its cached
  // provider result or records an uncertain outcome without a second send.
  const { data: stale, error: staleError } = await client
    .from("fee_reminder_logs")
    .update({ status: "pending", sent_at: null, updated_at: now })
    .eq("id", id)
    .eq("tenant_id", input.tenant_id)
    .eq("status", "pending")
    .lt("updated_at", staleBefore)
    .select("id, updated_at")
    .maybeSingle();
  if (staleError) {
    throw new Error(
      `fee reminder stale lease reclaim failed for invoice ${input.invoice_id}: ${
        errorText(staleError)
      }`,
    );
  }
  if (stale?.updated_at) {
    return { claimed: true, id, lease_token: stale.updated_at };
  }
  return { claimed: false, id, lease_token: null };
}

/** Confirm the real provider outcome on the claim won before dispatch. */
export async function finalizeReminderClaim(
  // deno-lint-ignore no-explicit-any
  client: any,
  id: string,
  tenantId: string,
  status: "sent" | "failed" | "uncertain",
  leaseToken: string,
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
    .eq("updated_at", leaseToken)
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
  leaseToken: string,
): Promise<void> {
  const { data, error } = await client
    .from("fee_reminder_logs")
    .delete()
    .eq("id", id)
    .eq("tenant_id", tenantId)
    .eq("status", "pending")
    .eq("updated_at", leaseToken)
    .select("id")
    .maybeSingle();
  if (error || !data) {
    throw new Error(
      `fee reminder claim release failed for ${id}: ${
        error ? errorText(error) : "claim matched no owned pending row"
      }`,
    );
  }
}
