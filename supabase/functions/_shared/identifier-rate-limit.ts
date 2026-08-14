const UNIQUE_VIOLATION = "23505";
const LOCK_LEASE_MS = 30_000;

type DbError = { code?: string; message?: string } | null;

interface LockWriteResult {
  data?: Array<{ key?: string }> | null;
  error: DbError;
}

export interface IdentifierLockStore {
  insert(row: {
    key: string;
    method: string;
    path: string;
    expires_at: string;
  }): PromiseLike<LockWriteResult>;
  deleteExpired(key: string, cutoffIso: string): PromiseLike<LockWriteResult>;
  release(key: string, ownerPath: string): PromiseLike<LockWriteResult>;
}

export type RateLimitReservation<T> =
  | { allowed: true; value: T }
  | { allowed: false; reason: "limit" | "busy" };

export class IdentifierRateLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IdentifierRateLimitError";
  }
}

// deno-lint-ignore no-explicit-any
export function createSupabaseIdentifierLockStore(
  db: any,
): IdentifierLockStore {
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

export async function identifierLockKey(
  namespace: string,
  identifier: string,
): Promise<string> {
  const digest = await sha256Hex(`${namespace}\0${identifier}`);
  return `edge-rate-limit:${namespace}:${digest}`;
}

async function acquireLock(
  store: IdentifierLockStore,
  key: string,
  ownerPath: string,
  nowMs: number,
): Promise<boolean> {
  const row = {
    key,
    method: "LOCK",
    path: ownerPath,
    expires_at: new Date(nowMs + LOCK_LEASE_MS).toISOString(),
  };
  let inserted = await store.insert(row);
  if (!inserted.error) return true;
  if (inserted.error.code !== UNIQUE_VIOLATION) {
    throw new IdentifierRateLimitError(
      inserted.error.message ?? "Rate-limit lock reservation failed",
    );
  }

  // A worker can terminate while it owns the row. Reclaim only a lease proven
  // expired; ownerPath prevents that old worker from releasing a newer lease.
  const reclaimed = await store.deleteExpired(
    key,
    new Date(nowMs).toISOString(),
  );
  if (reclaimed.error) {
    throw new IdentifierRateLimitError(
      reclaimed.error.message ?? "Expired rate-limit lock cleanup failed",
    );
  }
  if (!reclaimed.data || reclaimed.data.length !== 1) return false;

  inserted = await store.insert(row);
  if (!inserted.error) return true;
  if (inserted.error.code === UNIQUE_VIOLATION) return false;
  throw new IdentifierRateLimitError(
    inserted.error.message ?? "Rate-limit lock reservation failed",
  );
}

/**
 * Serialize count + durable reservation for one identifier.
 *
 * The lock is held only for database work, never for provider delivery or OTP
 * comparison. A process termination after `reserve` is safe because the durable
 * row is already counted by the next caller; a termination before it leaves only
 * a short lease that can be reclaimed.
 */
export async function reserveRateLimitedAction<T>(options: {
  store: IdentifierLockStore;
  namespace: string;
  identifier: string;
  limit: number;
  count: () => Promise<number>;
  reserve: () => Promise<T>;
  nowMs?: number;
  ownerId?: string;
}): Promise<RateLimitReservation<T>> {
  if (!Number.isInteger(options.limit) || options.limit < 1) {
    throw new IdentifierRateLimitError("Rate limit must be a positive integer");
  }
  const nowMs = options.nowMs ?? Date.now();
  const ownerId = options.ownerId ?? crypto.randomUUID();
  const key = await identifierLockKey(options.namespace, options.identifier);
  const ownerPath = `/edge-rate-limit/${options.namespace}/${ownerId}`;
  const acquired = await acquireLock(options.store, key, ownerPath, nowMs);
  if (!acquired) return { allowed: false, reason: "busy" };

  try {
    const currentCount = await options.count();
    if (!Number.isInteger(currentCount) || currentCount < 0) {
      throw new IdentifierRateLimitError("Rate-limit count was invalid");
    }
    if (currentCount >= options.limit) {
      return { allowed: false, reason: "limit" };
    }
    return { allowed: true, value: await options.reserve() };
  } finally {
    const released = await options.store.release(key, ownerPath);
    if (
      released.error || !released.data || released.data.length !== 1
    ) {
      // Do not turn a successfully persisted security reservation into a retry.
      // The exact-owner lease remains fail-closed and expires after 30 seconds.
      console.error(
        "Rate-limit lock release was not confirmed",
        released.error?.message ?? key,
      );
    }
  }
}
