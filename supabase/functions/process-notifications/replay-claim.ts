// deno-lint-ignore no-explicit-any
type ReplayDb = { from(table: string): any };

type ReplayOutcome =
  | { status: "reserved" }
  | { status: "in_flight" }
  | { status: "cached"; response: unknown; statusCode: number };

const UNIQUE_VIOLATION = "23505";
const REPLAY_TTL_MS = 10 * 60 * 1000;

/** Build a non-secret, fixed-length key for the exact signed timestamp/body. */
export async function buildNotificationReplayKey(
  timestamp: string,
  body: string,
): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${timestamp}.${body}`),
  );
  const hex = Array.from(
    new Uint8Array(digest),
    (byte) => byte.toString(16).padStart(2, "0"),
  ).join("");
  return `process-notifications:${hex}`;
}

/** Atomically claim an authenticated payload through idempotency_keys' PK. */
export async function reserveNotificationReplay(
  db: ReplayDb,
  key: string,
  nowMs = Date.now(),
): Promise<ReplayOutcome> {
  const { error: insertError } = await db.from("idempotency_keys").insert({
    key,
    method: "POST",
    path: "/functions/v1/process-notifications",
    expires_at: new Date(nowMs + REPLAY_TTL_MS).toISOString(),
  });
  if (!insertError) return { status: "reserved" };
  if (insertError.code !== UNIQUE_VIOLATION) {
    throw new Error(
      insertError.message ?? "notification replay reservation failed",
    );
  }

  const { data: stored, error: lookupError } = await db
    .from("idempotency_keys")
    .select("response, status_code")
    .eq("key", key)
    .maybeSingle();
  if (lookupError) {
    throw new Error(
      lookupError.message ?? "notification replay lookup failed",
    );
  }
  if (stored?.response !== null && stored?.response !== undefined) {
    return {
      status: "cached",
      response: stored.response,
      statusCode: stored.status_code ?? 200,
    };
  }
  return { status: "in_flight" };
}

/** Cache the first completed response; never overwrite a prior winner. */
export async function completeNotificationReplay(
  db: ReplayDb,
  key: string,
  statusCode: number,
  response: unknown,
): Promise<void> {
  const { data: rows, error } = await db
    .from("idempotency_keys")
    .update({ response, status_code: statusCode })
    .eq("key", key)
    .is("response", null)
    .select("key");
  if (error || !rows || rows.length === 0) {
    throw new Error(
      error?.message ??
        "notification replay completion matched no open reservation",
    );
  }
}

/**
 * Remove an uncompleted claim after a retryable failure. A failed attempt must
 * not become either a cached response or a permanent in-flight tombstone.
 */
export async function releaseNotificationReplay(
  db: ReplayDb,
  key: string,
): Promise<void> {
  const { data: rows, error } = await db
    .from("idempotency_keys")
    .delete()
    .eq("key", key)
    .is("response", null)
    .select("key");
  if (error || !rows || rows.length === 0) {
    throw new Error(
      error?.message ??
        "notification replay release matched no open reservation",
    );
  }
}
