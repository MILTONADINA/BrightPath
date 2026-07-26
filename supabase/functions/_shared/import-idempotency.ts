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
// client backs off with a 409 instead of double-creating.
//
// It is dependency-free (typedef DI for the two DB ops) so it does not bloat the
// edge bundle and is unit-testable with plain fakes. See import-idempotency_test.

/** TTL for a reserved idempotency key — mirrors the 24h store TTL. */
export const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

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
  response: unknown;
  status_code: number | null;
}

export interface SelectResult {
  data: StoredKey | null;
  error: { message?: string } | null;
}

export type InsertKeyFn = (row: IdempotencyRow) => Promise<InsertResult>;
export type SelectKeyFn = (key: string) => Promise<SelectResult>;

export type ReserveOutcome =
  | { status: "reserved" }
  | { status: "cached"; response: unknown; statusCode: number }
  | { status: "in_flight" };

/**
 * Stable, order-independent digest of the column mapping.
 *
 * Object key order is insertion order in JS, so `JSON.stringify(mapping)`
 * alone would produce different strings for the same mapping depending on how
 * the UI happened to build it — turning a replay into a re-run at random.
 * Sorting the entries first makes the digest depend on the mapping's meaning
 * rather than on its construction order.
 */
function mappingFingerprint(mapping: Record<string, unknown> | undefined): string {
  if (!mapping) return "-";
  return Object.entries(mapping)
    .map(([k, v]) => `${k}=${String(v ?? "")}`)
    .sort()
    .join(",");
}

/**
 * Namespaced key so distinct tenants / clients never collide on the shared PK.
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
export function buildIdempotencyKey(
  tenantId: string,
  rawKey: string,
  entityType?: string,
  mapping?: Record<string, unknown>,
): string {
  return `bulk-import:${tenantId}:${entityType ?? "-"}:${mappingFingerprint(mapping)}:${rawKey}`;
}

/**
 * Reserve (or detect a prior claim on) an idempotency key BEFORE any write.
 *
 * - INSERT succeeds → "reserved": the caller owns this key and must run the
 *   import, then persist its response via the returned row.
 * - INSERT fails with a unique violation → a prior request already claimed it:
 *   read the row and return "cached" (import already completed → replay the
 *   stored response verbatim) or "in_flight" (reserved but response still null
 *   → a concurrent request is mid-flight; caller returns 409).
 * - Any other INSERT/SELECT error → throw, so the caller surfaces a 500 rather
 *   than silently double-processing (fail closed).
 */
export async function reserveIdempotency(
  deps: { insert: InsertKeyFn; select: SelectKeyFn },
  row: IdempotencyRow,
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
  if (stored && stored.response !== null && stored.response !== undefined) {
    return {
      status: "cached",
      response: stored.response,
      statusCode: stored.status_code ?? 200,
    };
  }
  return { status: "in_flight" };
}
