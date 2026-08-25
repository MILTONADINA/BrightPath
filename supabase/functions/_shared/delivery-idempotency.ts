// deno-lint-ignore no-explicit-any
type ReplayDb = { from(table: string): any };

export type DeliveryReplayOutcome =
  | { status: "reserved" }
  | { status: "in_doubt" }
  | { status: "conflict" }
  | { status: "cached"; response: unknown; statusCode: number };

export interface DeliveryReplayIdentity {
  key: string;
  payloadHash: string;
}

const UNIQUE_VIOLATION = "23505";
const REPLAY_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_REQUEST_KEY_LENGTH = 200;

export class DeliveryIdempotencyError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "DeliveryIdempotencyError";
  }
}

export function requireDeliveryIdempotencyKey(req: Request): string {
  const key = req.headers.get("x-idempotency-key")?.trim() ?? "";
  if (!key) {
    throw new DeliveryIdempotencyError(
      "X-Idempotency-Key is required for outbound delivery",
      400,
    );
  }
  if (key.length > MAX_REQUEST_KEY_LENGTH) {
    throw new DeliveryIdempotencyError(
      `X-Idempotency-Key must be at most ${MAX_REQUEST_KEY_LENGTH} characters`,
      400,
    );
  }
  return key;
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, entry]) => entry !== undefined)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, entry]) => [key, canonicalize(entry)]),
    );
  }
  return value;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(
    new Uint8Array(digest),
    (byte) => byte.toString(16).padStart(2, "0"),
  ).join("");
}

export async function buildDeliveryReplayIdentity(input: {
  path: string;
  tenantId?: string;
  requestKey: string;
  payload: unknown;
}): Promise<DeliveryReplayIdentity> {
  const semanticIdentity = JSON.stringify(canonicalize({
    path: input.path,
    tenantId: input.tenantId ?? null,
    requestKey: input.requestKey,
  }));
  const payload = JSON.stringify(canonicalize(input.payload));
  return {
    key: `delivery:${await sha256Hex(semanticIdentity)}`,
    payloadHash: await sha256Hex(payload),
  };
}

function replayPath(path: string, identity: DeliveryReplayIdentity): string {
  return `/functions/v1${path}#payload-sha256=${identity.payloadHash}`;
}

export async function reserveDeliveryReplay(
  db: ReplayDb,
  identity: DeliveryReplayIdentity,
  path: string,
  tenantId?: string,
  nowMs = Date.now(),
): Promise<DeliveryReplayOutcome> {
  const storedPath = replayPath(path, identity);
  const expiresAt = new Date(nowMs + REPLAY_TTL_MS).toISOString();
  const row = {
    key: identity.key,
    method: "POST",
    path: storedPath,
    ...(tenantId ? { tenant_id: tenantId } : {}),
    expires_at: expiresAt,
  };
  const { error: insertError } = await db.from("idempotency_keys").insert(row);
  if (!insertError) return { status: "reserved" };
  if (insertError.code !== UNIQUE_VIOLATION) {
    throw new DeliveryIdempotencyError(
      insertError.message ?? "Delivery replay reservation failed",
      503,
    );
  }

  const readStored = async () => {
    const result = await db
      .from("idempotency_keys")
      .select("path, response, status_code, expires_at")
      .eq("key", identity.key)
      .maybeSingle();
    if (result.error) {
      throw new DeliveryIdempotencyError(
        result.error.message ?? "Delivery replay lookup failed",
        503,
      );
    }
    return result.data;
  };
  let stored = await readStored();

  // A completed replay is reusable after its TTL even if the asynchronous
  // reaper has not reached it yet. Take over atomically; an unresolved row is
  // deliberately never expired because time cannot prove whether its provider
  // effect happened (INV-CONC-002).
  const expiryMs = typeof stored?.expires_at === "string"
    ? Date.parse(stored.expires_at)
    : Number.NaN;
  if (
    typeof stored?.status_code === "number" &&
    Number.isFinite(expiryMs) && expiryMs < nowMs
  ) {
    const { data: reclaimed, error: reclaimError } = await db
      .from("idempotency_keys")
      .update({
        path: storedPath,
        response: null,
        status_code: null,
        expires_at: expiresAt,
      })
      .eq("key", identity.key)
      .eq("expires_at", stored.expires_at)
      .eq("status_code", stored.status_code)
      .select("key");
    if (reclaimError) {
      throw new DeliveryIdempotencyError(
        reclaimError.message ?? "Delivery replay reclaim failed",
        503,
      );
    }
    if (reclaimed?.length === 1) return { status: "reserved" };
    stored = await readStored();
  }

  if (!stored || stored.path !== storedPath) {
    return { status: "conflict" };
  }
  if (stored?.response !== null && stored?.response !== undefined) {
    return {
      status: "cached",
      response: stored.response,
      statusCode: stored.status_code ?? 200,
    };
  }
  return { status: "in_doubt" };
}

export async function completeDeliveryReplay(
  db: ReplayDb,
  identity: DeliveryReplayIdentity,
  path: string,
  statusCode: number,
  response: unknown,
): Promise<void> {
  return completeDeliveryReplayWithValues(
    db,
    identity,
    path,
    { response, status_code: statusCode },
  );
}

/**
 * Record a proved pre-effect transient rejection with a short retry lease.
 * Until the lease expires, callers receive the cached retryable response; its
 * first post-backoff retry atomically reclaims the exact same semantic key.
 */
export async function completeRetryableDeliveryReplay(
  db: ReplayDb,
  identity: DeliveryReplayIdentity,
  path: string,
  statusCode: number,
  response: unknown,
  retryAfterMs: number,
  nowMs = Date.now(),
): Promise<void> {
  return completeDeliveryReplayWithValues(db, identity, path, {
    response,
    status_code: statusCode,
    expires_at: new Date(nowMs + retryAfterMs).toISOString(),
  });
}

async function completeDeliveryReplayWithValues(
  db: ReplayDb,
  identity: DeliveryReplayIdentity,
  path: string,
  values: Record<string, unknown>,
): Promise<void> {
  const { data: rows, error } = await db
    .from("idempotency_keys")
    .update(values)
    .eq("key", identity.key)
    .eq("path", replayPath(path, identity))
    .is("response", null)
    .select("key");
  if (error || !rows || rows.length === 0) {
    throw new DeliveryIdempotencyError(
      error?.message ??
        "Delivery replay completion matched no open reservation",
      503,
    );
  }
}

export function deliveryReplayResponse(
  outcome: DeliveryReplayOutcome,
): { status: number; body: unknown } | null {
  if (outcome.status === "reserved") return null;
  if (outcome.status === "cached") {
    return { status: outcome.statusCode, body: outcome.response };
  }
  if (outcome.status === "conflict") {
    return {
      status: 409,
      body: {
        success: false,
        error: "X-Idempotency-Key was already used for a different delivery",
      },
    };
  }
  return {
    status: 409,
    body: {
      success: false,
      in_doubt: true,
      error: "A delivery with this key is already in progress or unresolved",
    },
  };
}
