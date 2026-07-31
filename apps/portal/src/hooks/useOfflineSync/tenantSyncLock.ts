// A sync does at most two requests with the portal's 30-second API timeout.
// Two minutes avoids stealing live work while still recovering crashes promptly.
export const SYNC_LEASE_TIMEOUT_MS = 2 * 60 * 1000;

interface OriginLock {
  name: string;
}

interface OriginLockManager {
  request<T>(
    name: string,
    options: { ifAvailable: true },
    callback: (lock: OriginLock | null) => Promise<T> | T
  ): Promise<T>;
}

interface SyncLockStorage {
  readonly length: number;
  getItem(key: string): string | null;
  key(index: number): string | null;
  removeItem(key: string): void;
  setItem(key: string, value: string): void;
}

interface LeaseRecord {
  owner: string;
  phase: "choosing" | "ready";
  ticket: number;
  expiresAt: number;
}

type LockManagerResolver = () => OriginLockManager | undefined;

interface TenantSyncLockOptions {
  resolveStorage?: () => SyncLockStorage | undefined;
  now?: () => number;
  createOwnerToken?: () => string;
  leaseTimeoutMs?: number;
}

interface LeaseHandle {
  key: string;
  owner: string;
  ticket: number;
  storage: SyncLockStorage;
}

const STORAGE_PREFIX = "brightpath:offline-sync-lock:";

function defaultStorageResolver(): SyncLockStorage | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

function createOwnerToken(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random()
    .toString(36)
    .slice(2)}`;
}

function parseLease(raw: string | null): LeaseRecord | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<LeaseRecord>;
    if (
      typeof value.owner !== "string" ||
      (value.phase !== "choosing" && value.phase !== "ready") ||
      !Number.isSafeInteger(value.ticket) ||
      (value.ticket ?? -1) < 0 ||
      typeof value.expiresAt !== "number" ||
      !Number.isFinite(value.expiresAt)
    ) {
      return null;
    }
    return value as LeaseRecord;
  } catch {
    return null;
  }
}

function activeContenders(
  storage: SyncLockStorage,
  prefix: string,
  now: number
): Array<{ key: string; lease: LeaseRecord }> {
  const keys: string[] = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (key?.startsWith(prefix)) keys.push(key);
  }

  return keys.flatMap((key) => {
    const lease = parseLease(storage.getItem(key));
    // Expired records are ignored rather than deleted. A paused tab could
    // renew between a read and remove because localStorage has no CAS.
    return lease && lease.expiresAt > now ? [{ key, lease }] : [];
  });
}

function precedes(left: LeaseRecord, right: LeaseRecord): boolean {
  return (
    left.ticket < right.ticket ||
    (left.ticket === right.ticket && left.owner < right.owner)
  );
}

async function tryAcquireStorageLease(
  storage: SyncLockStorage,
  tenantId: string,
  owner: string,
  now: () => number,
  leaseTimeoutMs: number
): Promise<LeaseHandle | null> {
  const prefix = `${STORAGE_PREFIX}${encodeURIComponent(tenantId)}:`;
  const key = `${prefix}${owner}`;
  let acquired = false;

  try {
    storage.setItem(
      key,
      JSON.stringify({
        owner,
        phase: "choosing",
        ticket: 0,
        expiresAt: now() + leaseTimeoutMs,
      } satisfies LeaseRecord)
    );

    // Let contenders publish their "choosing" records before assigning a
    // ticket. The ticket + owner ordering is Lamport's bakery tie-breaker and
    // avoids the overwrite race of a single localStorage lease key.
    await Promise.resolve();
    const contenders = activeContenders(storage, prefix, now());
    const maxTicket = contenders.reduce(
      (maximum, contender) =>
        contender.lease.phase === "ready"
          ? Math.max(maximum, contender.lease.ticket)
          : maximum,
      0
    );
    if (maxTicket >= Number.MAX_SAFE_INTEGER) return null;

    const ticket = maxTicket + 1;
    const ownLease: LeaseRecord = {
      owner,
      phase: "ready",
      ticket,
      expiresAt: now() + leaseTimeoutMs,
    };
    storage.setItem(key, JSON.stringify(ownLease));

    // A choosing contender wins safety over availability: retry later rather
    // than entering concurrently.
    await Promise.resolve();
    const finalContenders = activeContenders(storage, prefix, now());
    const blocked = finalContenders.some(
      ({ key: contenderKey, lease }) =>
        contenderKey !== key &&
        (lease.phase === "choosing" || precedes(lease, ownLease))
    );
    if (blocked) return null;

    const confirmed = parseLease(storage.getItem(key));
    if (
      !confirmed ||
      confirmed.owner !== owner ||
      confirmed.phase !== "ready" ||
      confirmed.ticket !== ticket ||
      confirmed.expiresAt <= now()
    ) {
      return null;
    }
    acquired = true;
    return { key, owner, ticket, storage };
  } catch {
    return null;
  } finally {
    if (!acquired) removeOwnedRecord(storage, key, owner);
  }
}

function removeOwnedRecord(
  storage: SyncLockStorage,
  key: string,
  owner: string
): void {
  try {
    const current = parseLease(storage.getItem(key));
    if (current?.owner === owner) storage.removeItem(key);
  } catch {
    // The TTL allows another tab to recover if storage becomes unavailable.
  }
}

function releaseStorageLease(lease: LeaseHandle): void {
  try {
    const current = parseLease(lease.storage.getItem(lease.key));
    if (
      current?.owner === lease.owner &&
      current.phase === "ready" &&
      current.ticket === lease.ticket
    ) {
      removeOwnedRecord(lease.storage, lease.key, lease.owner);
    }
  } catch {
    // The TTL allows another tab to recover if storage becomes unavailable.
  }
}

function startLeaseHeartbeat(
  lease: LeaseHandle,
  now: () => number,
  leaseTimeoutMs: number
): ReturnType<typeof setInterval> {
  return setInterval(() => {
    try {
      const current = parseLease(lease.storage.getItem(lease.key));
      if (
        current?.owner === lease.owner &&
        current.phase === "ready" &&
        current.ticket === lease.ticket
      ) {
        lease.storage.setItem(
          lease.key,
          JSON.stringify({ ...current, expiresAt: now() + leaseTimeoutMs })
        );
      }
    } catch {
      // The existing lease remains valid until its last expiry timestamp.
    }
  }, Math.max(1_000, Math.floor(leaseTimeoutMs / 4)));
}

/**
 * Build a sync runner shared by every same-origin tab.
 *
 * Web Locks are authoritative when available. Older browsers use
 * localStorage-backed bakery leases. If neither origin-wide primitive is
 * available, the runner fails closed instead of allowing duplicate syncs.
 */
export function createTenantSyncLockRunner(
  resolveLockManager: LockManagerResolver = () =>
    typeof navigator === "undefined"
      ? undefined
      : navigator.locks as OriginLockManager | undefined,
  options: TenantSyncLockOptions = {}
) {
  const resolveStorage = options.resolveStorage ?? defaultStorageResolver;
  const now = options.now ?? Date.now;
  const newOwnerToken = options.createOwnerToken ?? createOwnerToken;
  const leaseTimeoutMs = options.leaseTimeoutMs ?? SYNC_LEASE_TIMEOUT_MS;

  return async function runWithTenantSyncLock(
    tenantId: string,
    sync: () => Promise<void>
  ): Promise<boolean> {
    const lockManager = resolveLockManager();
    if (lockManager) {
      return lockManager.request(
        `brightpath:offline-sync:${tenantId}`,
        { ifAvailable: true },
        async (lock) => {
          if (!lock) return false;
          await sync();
          return true;
        }
      );
    }

    const storage = resolveStorage();
    if (!storage) return false;
    const lease = await tryAcquireStorageLease(
      storage,
      tenantId,
      newOwnerToken(),
      now,
      leaseTimeoutMs
    );
    if (!lease) return false;

    const heartbeat = startLeaseHeartbeat(lease, now, leaseTimeoutMs);
    try {
      await sync();
      return true;
    } finally {
      clearInterval(heartbeat);
      releaseStorageLease(lease);
    }
  };
}

export const runWithTenantSyncLock = createTenantSyncLockRunner();
