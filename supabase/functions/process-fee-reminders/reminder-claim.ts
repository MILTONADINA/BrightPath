import {
  createSupabaseIdentifierLockStore,
} from "../_shared/identifier-rate-limit.ts";
import { serializeIdentifierAction } from "../_shared/identifier-serialization.ts";
import {
  newReminderDeliveryKey,
  readReminderAttempt,
  writeReminderAttempt,
} from "./reminder-attempt.ts";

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
  | {
    claimed: true;
    id: string;
    lease_token: string;
    delivery_key: string;
  }
  | {
    claimed: false;
    id: string;
    lease_token: null;
    delivery_key: null;
  };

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
  const reservation = await serializeIdentifierAction({
    store: createSupabaseIdentifierLockStore(client),
    namespace: "fee-reminder-claim",
    identifier: `${input.tenant_id}:${id}`,
    limit: 1,
    count: () => Promise.resolve(0),
    reserve: () => claimReminderDeliveryUnderLock(client, input, id, nowMs),
    nowMs,
  });
  if (!reservation.allowed) {
    return {
      claimed: false,
      id,
      lease_token: null,
      delivery_key: null,
    };
  }
  return reservation.value;
}

async function claimReminderDeliveryUnderLock(
  // deno-lint-ignore no-explicit-any
  client: any,
  input: ReminderClaimInput,
  id: string,
  nowMs: number,
): Promise<ReminderClaimResult> {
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
    // A retry can be prepared and then released because no recipient contact
    // exists. If contact is added later the same day, the logical row is new
    // again but the still-unused retry key must remain the provider attempt.
    const preparedAttempt = await readReminderAttempt(
      client,
      id,
      input.tenant_id,
    );
    return {
      claimed: true,
      id,
      lease_token: inserted.updated_at,
      delivery_key: preparedAttempt?.delivery_key ?? id,
    };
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

  const { data: existing, error: existingError } = await client
    .from("fee_reminder_logs")
    .select("id, status, updated_at")
    .eq("id", id)
    .eq("tenant_id", input.tenant_id)
    .maybeSingle();
  if (existingError) {
    throw new Error(
      `fee reminder reservation lookup failed for invoice ${input.invoice_id}: ${
        errorText(existingError)
      }`,
    );
  }
  if (!existing?.updated_at) {
    throw new Error(
      `fee reminder reservation lookup failed for invoice ${input.invoice_id}: duplicate claim row was not found`,
    );
  }

  // A prior definite provider failure is retryable, but it must not reuse the
  // raw sender's completed failure replay. Persist a fresh delivery key BEFORE
  // reopening the logical row. If this worker terminates between those writes,
  // the next worker sees `prepared` and resumes this exact unused attempt.
  if (existing.status === "failed") {
    const priorAttempt = await readReminderAttempt(
      client,
      id,
      input.tenant_id,
    );
    const deliveryKey = priorAttempt?.state === "prepared"
      ? priorAttempt.delivery_key
      : newReminderDeliveryKey(id);
    await writeReminderAttempt(
      client,
      id,
      input.tenant_id,
      { delivery_key: deliveryKey, state: "prepared" },
      nowMs,
    );
    const { data: reclaimed, error: reclaimError } = await client
      .from("fee_reminder_logs")
      .update({ status: "pending", sent_at: null, updated_at: now })
      .eq("id", id)
      .eq("tenant_id", input.tenant_id)
      .eq("status", "failed")
      .eq("updated_at", existing.updated_at)
      .select("id, updated_at")
      .maybeSingle();
    if (reclaimError || !reclaimed?.updated_at) {
      throw new Error(
        `fee reminder reservation reclaim failed for invoice ${input.invoice_id}: ${
          reclaimError
            ? errorText(reclaimError)
            : "failed row changed before it could be reclaimed"
        }`,
      );
    }
    return {
      claimed: true,
      id,
      lease_token: reclaimed.updated_at,
      delivery_key: deliveryKey,
    };
  }

  // A worker can terminate after reserving but before it finalizes. Treat
  // updated_at as a lease heartbeat and atomically take over only after it has
  // expired. The downstream raw sender receives the same durable attempt key,
  // so recovery either replays its cached provider result or records an
  // uncertain outcome without a second send.
  if (existing.status !== "pending" || existing.updated_at >= staleBefore) {
    return {
      claimed: false,
      id,
      lease_token: null,
      delivery_key: null,
    };
  }
  const priorAttempt = await readReminderAttempt(client, id, input.tenant_id);
  const deliveryKey = priorAttempt?.delivery_key ?? id;
  const { data: stale, error: staleError } = await client
    .from("fee_reminder_logs")
    .update({ status: "pending", sent_at: null, updated_at: now })
    .eq("id", id)
    .eq("tenant_id", input.tenant_id)
    .eq("status", "pending")
    .eq("updated_at", existing.updated_at)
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
    return {
      claimed: true,
      id,
      lease_token: stale.updated_at,
      delivery_key: deliveryKey,
    };
  }
  return {
    claimed: false,
    id,
    lease_token: null,
    delivery_key: null,
  };
}

/** Confirm the real provider outcome on the claim won before dispatch. */
export async function finalizeReminderClaim(
  // deno-lint-ignore no-explicit-any
  client: any,
  id: string,
  tenantId: string,
  status: "sent" | "failed" | "uncertain",
  leaseToken: string,
  deliveryKey: string,
  nowMs = Date.now(),
): Promise<void> {
  const reservation = await serializeIdentifierAction({
    store: createSupabaseIdentifierLockStore(client),
    namespace: "fee-reminder-claim",
    identifier: `${tenantId}:${id}`,
    limit: 1,
    count: () => Promise.resolve(0),
    reserve: async () => {
      const { data: owned, error: ownerError } = await client
        .from("fee_reminder_logs")
        .select("id")
        .eq("id", id)
        .eq("tenant_id", tenantId)
        .eq("status", "pending")
        .eq("updated_at", leaseToken)
        .maybeSingle();
      if (ownerError || !owned) {
        throw new Error(
          `fee reminder claim finalization failed for ${id}: ${
            ownerError ? errorText(ownerError) : "claim matched no pending row"
          }`,
        );
      }
      if (status === "failed") {
        // Mark this exact replay as consumed before making the logical reminder
        // retryable. A crash after this write leaves the row pending, so stale
        // recovery safely replays the same key instead of sending twice.
        await writeReminderAttempt(
          client,
          id,
          tenantId,
          { delivery_key: deliveryKey, state: "failed" },
          nowMs,
        );
      }
      await finalizeReminderClaimUnderLock(
        client,
        id,
        tenantId,
        status,
        leaseToken,
        nowMs,
      );
    },
    nowMs,
  });
  if (!reservation.allowed) {
    throw new Error(
      `fee reminder claim finalization failed for ${id}: lock busy`,
    );
  }
}

async function finalizeReminderClaimUnderLock(
  // deno-lint-ignore no-explicit-any
  client: any,
  id: string,
  tenantId: string,
  status: "sent" | "failed" | "uncertain",
  leaseToken: string,
  nowMs: number,
): Promise<void> {
  const now = new Date(nowMs).toISOString();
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
