// Cross-instance request idempotency for the bulk-import-execute edge function.
//
// FINDING-16: the function accepted `idempotencyKey` and only ever WROTE it into
// import_logs at the END — it never checked it BEFORE the processing loop, so a
// genuine double-submit / 3G network retry with the SAME key reprocessed the
// whole batch. For student rows the students(tenant_id, admission_number) unique
// index does NOT catch the retry, because auto-generated admission numbers use
// `ADM${Date.now()...}` (a fresh value per attempt) — so the retry silently
// created DUPLICATE enrollment rows. The portal contract
// (apps/portal/src/tests/import/bulk-import.test.ts "should return cached result
// for duplicate import") expects the second call to return the FIRST call's
// result verbatim; that dedup existed only in the test mock, not production.
//
// This module implements the real short-circuit against public.idempotency_keys
// (supabase/migrations/20260529010000_cache_rate_limit.sql — PK on `key`, with
// `response jsonb`, `status_code`, `tenant_id`, `expires_at`). The edge function
// runs under the service-role key, which BYPASSES that table's deny-all RLS.
//
// Flow (see reserveIdempotency): attempt an atomic INSERT keyed on the PK; a
// fresh key inserts and returns "reserved" (proceed with the import); a PK
// conflict (23505) means a prior request already claimed the key — read it and
// return the stored response ("cached") if the import already completed, or
// "in_flight" (a concurrent request has reserved but not yet finished) so the
// client backs off with a 409 instead of double-creating. A stale response-null
// claim is intentionally "in_doubt": it may represent already-committed rows,
// so only explicit reconciliation may clear it.
//
// It is dependency-free (typedef DI for the three DB ops) so it does not bloat
// the edge bundle and is unit-testable with plain fakes. See
// import-idempotency_test.

/** TTL for a reserved idempotency key — mirrors the 24h store TTL. */
export const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Open claims are not normal cache entries. They must survive the generic
 * `expires_at < now()` cache reaper until an operator resolves their outcome.
 */
export const IN_DOUBT_EXPIRES_AT = "9999-12-31T23:59:59.999Z";

/**
 * A live reservation lease is eight minutes.
 *
 * Supabase's longest hosted Edge Function wall-clock limit is 400 seconds.
 * Waiting 480 seconds prevents a second invocation from misclassifying a key
 * owned by a legitimate first invocation. After that point the outcome is
 * reported as in_doubt; the claim is never automatically stolen.
 */
export const IN_FLIGHT_LEASE_MS = 8 * 60 * 1000;

/** Postgres SQLSTATE surfaced by supabase-js `.error.code` on a PK conflict. */
export const UNIQUE_VIOLATION = "23505";

/** Row shape inserted into public.idempotency_keys (NOT-NULL: method/path/expires_at). */
export interface IdempotencyRow {
  key: string;
  method: string;
  path: string;
  tenant_id: string;
  expires_at: string;
}

/** supabase-js resolves (does NOT throw) `.insert()` with this shape. */
export interface InsertResult {
  error: { code?: string; message?: string } | null;
}

/** The stored columns read back on a key conflict. */
export interface StoredKey {
  path: string | null;
  response: unknown;
  status_code: number | null;
  created_at: string | null;
}

export interface SelectResult {
  data: StoredKey | null;
  error: { message?: string } | null;
}

/** The guarded DELETE returns the key only when an open row was removed. */
export interface DeleteResult {
  data: { key: string } | null;
  error: { message?: string } | null;
}

export type InsertKeyFn = (row: IdempotencyRow) => Promise<InsertResult>;
export type SelectKeyFn = (key: string) => Promise<SelectResult>;
export type DeleteInFlightKeyFn = (
  key: string,
  expectedCreatedAt?: string,
) => Promise<DeleteResult>;

export type ReserveOutcome =
  | { status: "reserved" }
  | { status: "cached"; response: unknown; statusCode: number }
  | { status: "conflict" }
  | { status: "in_flight" }
  | { status: "in_doubt" };

/**
 * Release an unfinished reservation after a failed invocation.
 *
 * `deleteInFlight` MUST guard on `response IS NULL`; completed responses are
 * durable replay records and deleting one would let a retry duplicate the
 * import. `expectedCreatedAt` additionally protects stale-key reclamation from
 * deleting a newer reservation that appeared after the conflict lookup.
 */
export async function releaseIdempotency(
  deps: { deleteInFlight: DeleteInFlightKeyFn },
  key: string,
  expectedCreatedAt?: string,
): Promise<boolean> {
  const deleted = await deps.deleteInFlight(key, expectedCreatedAt);
  if (deleted.error) {
    // supabase-js resolves writes with { error }; checking it is what prevents
    // a failed cleanup from being reported as successful.
    throw new Error(
      deleted.error.message ?? "idempotency key release failed",
    );
  }
  return deleted.data !== null;
}

function canonicalJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalJsonValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, item]) => [key, canonicalJsonValue(item)]),
    );
  }
  return value === undefined ? null : value;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Namespaced operation identity so distinct tenants / destinations never
 * collide on the shared PK.
 *
 * `entityType` and the column mapping are part of the key, not just the file
 * digest. The portal passed the raw FILE hash as the whole key, so two
 * genuinely different imports collided:
 *
 *  - The same CSV imported as `students` and then as `staff` produced one key.
 *    The second import replayed the first's stored response and wrote nothing,
 *    while reporting the first import's success counts.
 *  - The fix-and-retry flow was broken outright: map a column wrong, import,
 *    see the failures, correct the mapping, re-import the SAME file — same
 *    key, so the corrected mapping was never applied and the caller was handed
 *    the stale response as if it had succeeded.
 *
 * Deriving the key here rather than trusting the client's means no caller can
 * reintroduce the collision.
 */
export async function buildIdempotencyKey(
  tenantId: string,
  rawKey: string,
  entityType?: string,
  mapping?: Record<string, unknown>,
  organizationId?: string | null,
): Promise<string> {
  // Hash a canonical structured object rather than joining unescaped values.
  // Separator-based encodings were non-injective (mapping keys/values may
  // themselves contain ',' or '='). Payload is deliberately NOT in the PK:
  // the same operation key + destination must collide so reserveIdempotency
  // can compare its stored effect fingerprint and reject changed rows/options.
  const identity = JSON.stringify(canonicalJsonValue({
    rawKey,
    entityType: entityType ?? null,
    mapping: mapping ?? null,
    organizationId: organizationId ?? null,
  }));
  return `bulk-import:${tenantId}:${await sha256Hex(identity)}`;
}

/** Digest of every requested effect stored alongside the stable operation key. */
export async function buildIdempotencyFingerprint(
  entityType: string,
  mapping: Record<string, unknown> | undefined,
  organizationId: string | null,
  payload: unknown,
): Promise<string> {
  return await sha256Hex(JSON.stringify(canonicalJsonValue({
    entityType,
    mapping: mapping ?? null,
    organizationId,
    payload,
  })));
}

/** Existing `path` column carries the server-owned effect digest. */
export function idempotencyEffectPath(
  requestPath: string,
  fingerprint: string,
): string {
  return `${requestPath}#effect=${fingerprint}`;
}

/**
 * Reserve (or detect a prior claim on) an idempotency key BEFORE any write.
 *
 * - INSERT succeeds → "reserved": the caller owns this key and must run the
 *   import, then persist its response via the returned row.
 * - INSERT fails with a unique violation → a prior request already claimed it:
 *   read the row and return "cached" (import already completed → replay the
 *   stored response verbatim), "in_flight" (a fresh response-null claim), or
 *   "in_doubt" (a stale response-null claim that may already have effects).
 * - Any other INSERT/SELECT error → throw, so the caller surfaces a 500 rather
 *   than silently double-processing (fail closed).
 */
export async function reserveIdempotency(
  deps: {
    insert: InsertKeyFn;
    select: SelectKeyFn;
    deleteInFlight: DeleteInFlightKeyFn;
  },
  row: IdempotencyRow,
  nowMs = Date.now(),
): Promise<ReserveOutcome> {
  const inserted = await deps.insert(row);
  if (!inserted.error) return { status: "reserved" };

  if (inserted.error.code !== UNIQUE_VIOLATION) {
    throw new Error(
      inserted.error.message ?? "idempotency key reservation failed",
    );
  }

  const existing = await deps.select(row.key);
  if (existing.error) {
    throw new Error(existing.error.message ?? "idempotency key lookup failed");
  }

  const stored = existing.data;
  // The PK is the operation identity; the path suffix is the complete effect
  // fingerprint. A caller reusing one operation key for changed rows/options
  // must receive a conflict, never a stale replay or a second execution.
  if (stored && stored.path !== row.path) return { status: "conflict" };
  if (stored && stored.response !== null && stored.response !== undefined) {
    return {
      status: "cached",
      response: stored.response,
      statusCode: stored.status_code ?? 200,
    };
  }

  const createdAtMs = Date.parse(stored?.created_at ?? "");
  const isStale = Number.isFinite(createdAtMs) &&
    nowMs - createdAtMs >= IN_FLIGHT_LEASE_MS;
  if (!stored || !isStale) return { status: "in_flight" };

  // A response-null row does not prove that no effects occurred. The runtime
  // can die, or the final cache write can fail, after one or every row commits.
  // Reclaiming solely because the lease elapsed replays the whole batch. Keep
  // the claim intact and require explicit reconciliation instead.
  return { status: "in_doubt" };
}
