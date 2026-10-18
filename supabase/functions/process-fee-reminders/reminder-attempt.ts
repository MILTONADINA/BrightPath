// deno-lint-ignore no-explicit-any
type AttemptDb = { from(table: string): any };

export type ReminderAttemptState = "prepared" | "failed";

export interface ReminderAttempt {
  delivery_key: string;
  state: ReminderAttemptState;
}

const ATTEMPT_TTL_MS = 48 * 60 * 60 * 1000;
const ATTEMPT_PATH = "/functions/v1/process-fee-reminders#delivery-attempt";

function attemptRecordKey(reminderId: string): string {
  return `fee-reminder-attempt:${reminderId}`;
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
}

function parseAttempt(value: unknown): ReminderAttempt {
  if (!value || typeof value !== "object") {
    throw new Error("fee reminder attempt state is malformed");
  }
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.delivery_key !== "string" ||
    candidate.delivery_key.length === 0 ||
    (candidate.state !== "prepared" && candidate.state !== "failed")
  ) {
    throw new Error("fee reminder attempt state is malformed");
  }
  return {
    delivery_key: candidate.delivery_key,
    state: candidate.state,
  };
}

/** Read the durable provider-attempt identity for one logical reminder. */
export async function readReminderAttempt(
  db: AttemptDb,
  reminderId: string,
  tenantId: string,
): Promise<ReminderAttempt | null> {
  const { data, error } = await db
    .from("idempotency_keys")
    .select("response")
    .eq("key", attemptRecordKey(reminderId))
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw new Error(
      `fee reminder attempt lookup failed for ${reminderId}: ${
        errorText(error)
      }`,
    );
  }
  if (!data) return null;
  return parseAttempt(data.response);
}

/**
 * Persist the provider-attempt identity before making a failed reminder
 * retryable. The row is separate from the raw sender's replay reservation:
 * this is the pointer that lets a stale worker recover the SAME attempt key.
 */
export async function writeReminderAttempt(
  db: AttemptDb,
  reminderId: string,
  tenantId: string,
  attempt: ReminderAttempt,
  nowMs = Date.now(),
): Promise<void> {
  const { error } = await db.from("idempotency_keys").upsert({
    key: attemptRecordKey(reminderId),
    method: "STATE",
    path: ATTEMPT_PATH,
    response: attempt,
    status_code: null,
    tenant_id: tenantId,
    expires_at: new Date(nowMs + ATTEMPT_TTL_MS).toISOString(),
  }, { onConflict: "key" });
  if (error) {
    throw new Error(
      `fee reminder attempt write failed for ${reminderId}: ${
        errorText(error)
      }`,
    );
  }
}

export function newReminderDeliveryKey(reminderId: string): string {
  return `${reminderId}:attempt:${crypto.randomUUID()}`;
}
