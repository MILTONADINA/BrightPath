const UNIQUE_VIOLATION = "23505";
const LOCK_LEASE_MS = 30_000;

type DbError = { code?: string; message?: string } | null;

interface LockWriteResult {
  data?: Array<{ key?: string }> | null;
  error: DbError;
}

/**
 * Advisory identifier serialization used only around workflows whose durable
 * domain write has its own unique/CAS arbiter. It is not a rate-limit ledger.
 */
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

export type IdentifierSerializationResult<T> =
  | { allowed: true; value: T }
  | { allowed: false; reason: "limit" | "busy" };

export class IdentifierSerializationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IdentifierSerializationError";
  }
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
  return `edge-serialization:${namespace}:${digest}`;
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
    throw new IdentifierSerializationError(
      inserted.error.message ?? "Identifier serialization failed",
    );
  }

  const reclaimed = await store.deleteExpired(
    key,
    new Date(nowMs).toISOString(),
  );
  if (reclaimed.error) {
    throw new IdentifierSerializationError(
      reclaimed.error.message ?? "Expired identifier cleanup failed",
    );
  }
  if (!reclaimed.data || reclaimed.data.length !== 1) return false;

  inserted = await store.insert(row);
  if (!inserted.error) return true;
  if (inserted.error.code === UNIQUE_VIOLATION) return false;
  throw new IdentifierSerializationError(
    inserted.error.message ?? "Identifier serialization failed",
  );
}

/**
 * Reduce avoidable contention around a database-arbitrated domain mutation.
 *
 * This lease MUST NOT enforce an aggregate cap or be the workflow's uniqueness
 * guarantee: an expired owner is not fenced. Every caller therefore needs a
 * unique constraint or compare-and-set in `reserve` as the actual arbiter.
 */
export async function serializeIdentifierAction<T>(options: {
  store: IdentifierLockStore;
  namespace: string;
  identifier: string;
  limit: number;
  count: () => Promise<number>;
  reserve: () => Promise<T>;
  nowMs?: number;
  ownerId?: string;
}): Promise<IdentifierSerializationResult<T>> {
  if (!Number.isInteger(options.limit) || options.limit < 1) {
    throw new IdentifierSerializationError(
      "Serialization limit must be a positive integer",
    );
  }
  const nowMs = options.nowMs ?? Date.now();
  const ownerId = options.ownerId ?? crypto.randomUUID();
  const key = await identifierLockKey(options.namespace, options.identifier);
  const ownerPath = `/edge-serialization/${options.namespace}/${ownerId}`;
  const acquired = await acquireLock(options.store, key, ownerPath, nowMs);
  if (!acquired) return { allowed: false, reason: "busy" };

  try {
    const currentCount = await options.count();
    if (!Number.isInteger(currentCount) || currentCount < 0) {
      throw new IdentifierSerializationError(
        "Serialization count was invalid",
      );
    }
    if (currentCount >= options.limit) {
      return { allowed: false, reason: "limit" };
    }
    return { allowed: true, value: await options.reserve() };
  } finally {
    const released = await options.store.release(key, ownerPath);
    if (released.error || !released.data || released.data.length !== 1) {
      console.error(
        "Identifier serialization release was not confirmed",
        released.error?.message ?? key,
      );
    }
  }
}
