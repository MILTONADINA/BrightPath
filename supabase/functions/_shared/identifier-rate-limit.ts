import type { IdentifierLockStore } from "./identifier-serialization.ts";

const INTERNAL_RATE_LIMIT_TENANT_ID = "00000000-0000-4000-8000-000000000001";
export const RATE_LIMIT_BUCKET_MS = 10_000;
const DEFAULT_WINDOW_MS = 15 * 60 * 1000;
const MAX_WINDOW_MS = 60 * 60 * 1000;

type DbError = { code?: string; message?: string } | null;

interface CounterWriteResult {
  error: DbError;
}

interface CounterReadResult {
  data?: Array<{ count_value?: number | string }> | null;
  count?: number | null;
  error: DbError;
}

interface CounterWindow {
  counterKey: string;
  firstBucketIso: string;
  currentBucketIso: string;
  periodEndIso: string;
  maxRows: number;
}

export interface IdentifierRateLimitStore {
  incrementCounter(input: {
    counterKey: string;
    periodStartIso: string;
    periodEndIso: string;
    increment: number;
  }): PromiseLike<CounterWriteResult>;
  readCounters(input: {
    counterKey: string;
    firstBucketIso: string;
    currentBucketIso: string;
    maxRows: number;
  }): PromiseLike<CounterReadResult>;
  deleteCountersBefore(input: {
    counterKey: string;
    cutoffIso: string;
  }): PromiseLike<CounterWriteResult>;
}

export type SupabaseIdentifierStore =
  & IdentifierLockStore
  & IdentifierRateLimitStore;

export type RateLimitReservation<T> =
  | { allowed: true; value: T }
  | { allowed: false; reason: "limit" | "busy" };

export class IdentifierRateLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IdentifierRateLimitError";
  }
}

export function createSupabaseIdentifierLockStore(
  // deno-lint-ignore no-explicit-any
  db: any,
): SupabaseIdentifierStore {
  return {
    insert: (row) => db.from("idempotency_keys").insert(row),
    deleteExpired: (key, cutoffIso) =>
      db
        .from("idempotency_keys")
        .delete()
        .eq("key", key)
        .lt("expires_at", cutoffIso)
        .select("key"),
    release: (key, ownerPath) =>
      db
        .from("idempotency_keys")
        .delete()
        .eq("key", key)
        .eq("path", ownerPath)
        .select("key"),
    incrementCounter: (input) =>
      db.rpc("increment_usage_counter", {
        p_tenant_id: INTERNAL_RATE_LIMIT_TENANT_ID,
        p_counter_key: input.counterKey,
        p_period_start: input.periodStartIso,
        p_period_end: input.periodEndIso,
        p_increment: input.increment,
      }),
    readCounters: (input) =>
      db
        .from("usage_counters")
        .select("count_value", { count: "exact" })
        .eq("tenant_id", INTERNAL_RATE_LIMIT_TENANT_ID)
        .eq("counter_key", input.counterKey)
        .gte("period_start", input.firstBucketIso)
        .lte("period_start", input.currentBucketIso)
        .order("period_start", { ascending: true })
        .limit(input.maxRows),
    deleteCountersBefore: (input) =>
      db
        .from("usage_counters")
        .delete()
        .eq("tenant_id", INTERNAL_RATE_LIMIT_TENANT_ID)
        .eq("counter_key", input.counterKey)
        .lt("period_start", input.cutoffIso),
  };
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function identifierCounterKey(
  namespace: string,
  identifier: string,
  windowMs: number,
): Promise<string> {
  const digest = await sha256Hex(`${namespace}\0${identifier}`);
  return `edge-rate-limit:v2:${windowMs}:${namespace}:${digest}`;
}

function requireWindowMs(value: number): void {
  if (
    !Number.isInteger(value) || value < RATE_LIMIT_BUCKET_MS ||
    value > MAX_WINDOW_MS
  ) {
    throw new IdentifierRateLimitError(
      `Rate-limit window must be ${RATE_LIMIT_BUCKET_MS}..${MAX_WINDOW_MS}ms`,
    );
  }
}

async function counterWindow(
  namespace: string,
  identifier: string,
  windowMs: number,
  nowMs: number,
): Promise<CounterWindow> {
  const currentBucketMs = Math.floor(nowMs / RATE_LIMIT_BUCKET_MS) *
    RATE_LIMIT_BUCKET_MS;
  const firstBucketMs = Math.floor((nowMs - windowMs) / RATE_LIMIT_BUCKET_MS) *
    RATE_LIMIT_BUCKET_MS;
  return {
    counterKey: await identifierCounterKey(namespace, identifier, windowMs),
    firstBucketIso: new Date(firstBucketMs).toISOString(),
    currentBucketIso: new Date(currentBucketMs).toISOString(),
    periodEndIso: new Date(
      currentBucketMs + windowMs + RATE_LIMIT_BUCKET_MS,
    ).toISOString(),
    maxRows: Math.floor(
      (currentBucketMs - firstBucketMs) / RATE_LIMIT_BUCKET_MS,
    ) + 1,
  };
}

function exactCounterTotal(
  result: CounterReadResult,
  maxRows: number,
): { rows: number; total: bigint } {
  const rows = result.data;
  if (
    result.error || !Array.isArray(rows) || result.count === null ||
    result.count === undefined || !Number.isInteger(result.count) ||
    result.count !== rows.length || rows.length > maxRows
  ) {
    throw new IdentifierRateLimitError(
      result.error?.message ?? "Rate-limit counter read was incomplete",
    );
  }

  let total = 0n;
  for (const row of rows) {
    const raw = row.count_value;
    if (
      (typeof raw !== "number" && typeof raw !== "string") ||
      (typeof raw === "number" && (!Number.isSafeInteger(raw) || raw < 0)) ||
      (typeof raw === "string" && !/^\d+$/.test(raw))
    ) {
      throw new IdentifierRateLimitError(
        "Rate-limit counter contained an invalid value",
      );
    }
    total += BigInt(raw);
  }
  return { rows: rows.length, total };
}

async function requireIncrement(
  store: IdentifierRateLimitStore,
  window: CounterWindow,
  increment: number,
  context: string,
): Promise<void> {
  const result = await store.incrementCounter({
    counterKey: window.counterKey,
    periodStartIso: window.currentBucketIso,
    periodEndIso: window.periodEndIso,
    increment,
  });
  if (result.error) {
    throw new IdentifierRateLimitError(
      result.error.message ?? `${context} failed`,
    );
  }
}

async function rollbackOwnTicket(
  store: IdentifierRateLimitStore,
  window: CounterWindow,
): Promise<void> {
  const rollback = await store.incrementCounter({
    counterKey: window.counterKey,
    periodStartIso: window.currentBucketIso,
    periodEndIso: window.periodEndIso,
    increment: -1,
  });
  if (rollback.error) {
    // An extra counter unit is fail-closed; guessing that the rollback landed
    // could under-count and reopen the aggregate cap.
    console.error(
      "Rate-limit counter rollback was not confirmed",
      rollback.error.message ?? window.counterKey,
    );
  }
}

/**
 * Charge a security-sensitive action through the already-applied atomic usage
 * counter before performing it.
 *
 * Each request first adds one durable ticket. A later read can observe its own
 * ticket or a larger value, never a smaller one, so no more than `limit`
 * callers can be admitted even when one isolate pauses and resumes. Ten-second
 * buckets are read across the rolling window; including the partially expired
 * oldest bucket is deliberately fail-closed by at most one bucket.
 */
export async function reserveRateLimitedAction<T>(options: {
  store: IdentifierRateLimitStore;
  namespace: string;
  identifier: string;
  limit: number;
  count: () => Promise<number>;
  reserve: () => Promise<T>;
  windowMs?: number;
  nowMs?: number;
  /** Injectable monotonic wall clock for behavioral concurrency proofs. */
  now?: () => number;
  /** Retained for source compatibility; atomic counters need no owner lease. */
  ownerId?: string;
}): Promise<RateLimitReservation<T>> {
  if (!Number.isInteger(options.limit) || options.limit < 1) {
    throw new IdentifierRateLimitError("Rate limit must be a positive integer");
  }
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  requireWindowMs(windowMs);
  const now = options.now ?? (() => options.nowMs ?? Date.now());
  const initialWindow = await counterWindow(
    options.namespace,
    options.identifier,
    windowMs,
    now(),
  );

  const cleanup = await options.store.deleteCountersBefore({
    counterKey: initialWindow.counterKey,
    cutoffIso: initialWindow.firstBucketIso,
  });
  if (cleanup.error) {
    throw new IdentifierRateLimitError(
      cleanup.error.message ?? "Expired rate-limit counter cleanup failed",
    );
  }

  const before = exactCounterTotal(
    await options.store.readCounters({
      counterKey: initialWindow.counterKey,
      firstBucketIso: initialWindow.firstBucketIso,
      currentBucketIso: initialWindow.currentBucketIso,
      maxRows: initialWindow.maxRows,
    }),
    initialWindow.maxRows,
  );

  // On first use of the v2 counter, conservatively seed already-persisted
  // actions from the prior ledger. Concurrent seeders can only over-count.
  if (before.rows === 0) {
    const existing = await options.count();
    if (!Number.isInteger(existing) || existing < 0) {
      throw new IdentifierRateLimitError("Rate-limit count was invalid");
    }
    const seed = Math.min(existing, options.limit);
    if (seed > 0) {
      await requireIncrement(
        options.store,
        initialWindow,
        seed,
        "Rate-limit counter initialization",
      );
    }
  }

  // Re-sample the clock immediately before and after the atomic write. A
  // worker suspended beyond the former 30-second lease therefore observes a
  // successor's later bucket instead of deciding from its stale start time.
  const ticketWindow = await counterWindow(
    options.namespace,
    options.identifier,
    windowMs,
    now(),
  );
  await requireIncrement(
    options.store,
    ticketWindow,
    1,
    "Rate-limit ticket reservation",
  );

  let after: { rows: number; total: bigint };
  try {
    const observationWindow = await counterWindow(
      options.namespace,
      options.identifier,
      windowMs,
      now(),
    );
    if (
      ticketWindow.currentBucketIso < observationWindow.firstBucketIso
    ) {
      return { allowed: false, reason: "limit" };
    }
    after = exactCounterTotal(
      await options.store.readCounters({
        counterKey: observationWindow.counterKey,
        firstBucketIso: observationWindow.firstBucketIso,
        currentBucketIso: observationWindow.currentBucketIso,
        maxRows: observationWindow.maxRows,
      }),
      observationWindow.maxRows,
    );
  } catch (error) {
    await rollbackOwnTicket(options.store, ticketWindow);
    throw error;
  }

  if (after.total > BigInt(options.limit)) {
    await rollbackOwnTicket(options.store, ticketWindow);
    return { allowed: false, reason: "limit" };
  }
  return { allowed: true, value: await options.reserve() };
}

export type { IdentifierLockStore } from "./identifier-serialization.ts";
export { identifierLockKey } from "./identifier-serialization.ts";
