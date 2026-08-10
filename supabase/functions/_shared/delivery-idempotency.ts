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
  const { error: insertError } = await db.from("idempotency_keys").insert({
    key: identity.key,
    method: "POST",
    path: storedPath,
    ...(tenantId ? { tenant_id: tenantId } : {}),
    expires_at: new Date(nowMs + REPLAY_TTL_MS).toISOString(),
  });
  if (!insertError) return { status: "reserved" };
  if (insertError.code !== UNIQUE_VIOLATION) {
    throw new DeliveryIdempotencyError(
      insertError.message ?? "Delivery replay reservation failed",
      503,
    );
  }

  const { data: stored, error: lookupError } = await db
    .from("idempotency_keys")
    .select("path, response, status_code")
    .eq("key", identity.key)
    .maybeSingle();
  if (lookupError) {
    throw new DeliveryIdempotencyError(
      lookupError.message ?? "Delivery replay lookup failed",
      503,
    );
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
  const { data: rows, error } = await db
    .from("idempotency_keys")
    .update({ response, status_code: statusCode })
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
