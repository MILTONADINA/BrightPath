// deno-lint-ignore no-explicit-any
type ReplayDb = { from(table: string): any };

type ReplayOutcome =
  | { status: "reserved" }
  | { status: "in_flight" }
  | { status: "cached"; response: unknown; statusCode: number };

const UNIQUE_VIOLATION = "23505";
const REPLAY_TTL_MS = 10 * 60 * 1000;

/** Build a non-secret, fixed-length key for one semantic request/body pair. */
export async function buildNotificationReplayKey(
  requestKey: string,
  body: string,
): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${requestKey}.${body}`),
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
    if (
      typeof stored.status_code === "number" && stored.status_code >= 500
    ) {
      // A completed failure is the real prior outcome, but unlike a success it
      // must not be replayed forever. CAS it back to an open claim so exactly
      // one duplicate retries while concurrent duplicates remain in-flight.
      const { data: reclaimed, error: reclaimError } = await db
        .from("idempotency_keys")
        .update({ response: null, status_code: null })
        .eq("key", key)
        .eq("status_code", stored.status_code)
        .select("key");
      if (reclaimError) {
        throw new Error(
          reclaimError.message ?? "notification replay retry claim failed",
        );
      }
      return reclaimed?.length === 1
        ? { status: "reserved" }
        : { status: "in_flight" };
    }
    return {
      status: "cached",
      response: stored.response,
      statusCode: stored.status_code ?? 200,
    };
  }
  return { status: "in_flight" };
}

/** Record the first completed outcome; never overwrite a prior winner. */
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
