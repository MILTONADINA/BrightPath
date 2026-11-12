/**
 * Feature 42 FR-018 / AC BP-BLUEPRINT-0381-R03-AC-001: on logout, revocation,
 * a terminal refresh fence or a principal change, clear the permitted local
 * private state of this browser:
 *
 * - the React Query in-memory cache;
 * - app-owned sessionStorage and localStorage keys (roles cache,
 *   impersonation state, analytics session id, onboarding drafts, secure
 *   `session_*` items, the legacy CSRF token, the retired offline sync lock and
 *   any legacy persisted Supabase session `sb-*-auth-token`);
 * - app-owned IndexedDB databases (the retired LB-18 queue and read caches);
 * - every Cache Storage cache (the portal is online-only; no service-worker
 *   cache may hold credential-bearing or business responses, J-C23);
 * - the in-memory CSRF proof.
 *
 * Registered custody stores (custody-quarantine.ts) are never discarded: they
 * are locked under a new fence first. Device preferences that are not private
 * (colour mode, accessibility) are kept. Never throws.
 */
import { prodConsole } from "@/lib/production-logger";
import { LEGACY_OFFLINE_DB_NAMES, LEGACY_OFFLINE_STORAGE_PREFIXES } from "@/lib/offline/offline-purge";
import { clearCsrfProof } from "./csrf-proof";
import {
  isCustodyIndexedDb,
  isCustodyStorageKey,
  quarantineCustodyStores,
  type CustodyQuarantineRecord,
} from "./custody-quarantine";

export type PurgeReason = "logout" | "revoked" | "reauth" | "principal-changed" | "bff-boot";

export interface PurgeOptions {
  reason: PurgeReason;
  /** The principal whose state is being purged (owner of any quarantine). */
  ownerUserId: string | null;
  /** Defaults to the app-wide singleton from `@/lib/queryClient`. */
  queryClient?: { clear(): void };
}

export interface PurgeReport {
  removedKeys: string[];
  deletedDatabases: string[];
  deletedCaches: string[];
  quarantine: CustodyQuarantineRecord | null;
}

/** Exact app-owned keys. */
const PRIVATE_KEYS = new Set([
  "impersonation_token",
  "impersonation_session_id",
  "original_user_id",
  "analytics_session_id",
  "csrf_token",
]);

/** App-owned key prefixes holding private or principal-bound state. */
const PRIVATE_PREFIXES = [
  "authContext_roles_",
  "onboarding_draft_",
  "session_",
  ...LEGACY_OFFLINE_STORAGE_PREFIXES,
];

/** Legacy persisted Supabase browser session (provider tokens). */
const LEGACY_PROVIDER_SESSION = /^sb-[A-Za-z0-9_-]+-auth-token(-code-verifier)?$/;

export function isPrivateStorageKey(key: string): boolean {
  return (
    PRIVATE_KEYS.has(key) ||
    PRIVATE_PREFIXES.some((prefix) => key.startsWith(prefix)) ||
    LEGACY_PROVIDER_SESSION.test(key)
  );
}

function sweepStorage(area: "localStorage" | "sessionStorage", removed: string[]): void {
  try {
    const storage = globalThis[area];
    if (!storage) return;
    const doomed: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && isPrivateStorageKey(key) && !isCustodyStorageKey(area, key)) doomed.push(key);
    }
    for (const key of doomed) {
      storage.removeItem(key);
      removed.push(`${area}:${key}`);
    }
  } catch (error: unknown) {
    prodConsole.warn(`[web-session] ${area} purge failed`, error);
  }
}

/** Remove only the legacy persisted provider session (BFF boot hygiene). */
export function purgeLegacyProviderSession(): string[] {
  const removed: string[] = [];
  for (const area of ["localStorage", "sessionStorage"] as const) {
    try {
      const storage = globalThis[area];
      if (!storage) continue;
      const doomed: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key && LEGACY_PROVIDER_SESSION.test(key)) doomed.push(key);
      }
      for (const key of doomed) {
        storage.removeItem(key);
        removed.push(`${area}:${key}`);
      }
    } catch {
      // Storage unavailable: nothing persisted there to remove.
    }
  }
  return removed;
}

const DELETE_TIMEOUT_MS = 3000;

function deleteDatabase(factory: IDBFactory, name: string): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => resolve(false), DELETE_TIMEOUT_MS);
    const settle = (ok: boolean) => {
      clearTimeout(timer);
      resolve(ok);
    };
    try {
      const request = factory.deleteDatabase(name);
      request.onsuccess = () => settle(true);
      request.onerror = () => settle(false);
      // Blocked: another tab holds it; deletion completes when it closes.
      request.onblocked = () => settle(true);
    } catch {
      settle(false);
    }
  });
}

async function purgeIndexedDb(deleted: string[]): Promise<void> {
  const factory = typeof indexedDB === "undefined" ? undefined : indexedDB;
  if (!factory) return;
  const names = LEGACY_OFFLINE_DB_NAMES.filter((name) => !isCustodyIndexedDb(name));
  const results = await Promise.all(names.map((name) => deleteDatabase(factory, name)));
  results.forEach((ok, i) => {
    if (ok) deleted.push(names[i]);
  });
}

async function purgeCaches(deleted: string[]): Promise<void> {
  try {
    const storage = (globalThis as { caches?: CacheStorage }).caches;
    if (!storage) return;
    const keys = await storage.keys();
    for (const key of keys) {
      if (await storage.delete(key)) deleted.push(key);
    }
  } catch (error: unknown) {
    prodConsole.warn("[web-session] Cache Storage purge failed", error);
  }
}

async function resolveQueryClient(explicit?: { clear(): void }): Promise<{ clear(): void } | null> {
  if (explicit) return explicit;
  try {
    const { queryClient } = await import("@/lib/queryClient");
    return queryClient;
  } catch {
    return null;
  }
}

export async function purgeLocalPrivateState(options: PurgeOptions): Promise<PurgeReport> {
  const report: PurgeReport = {
    removedKeys: [],
    deletedDatabases: [],
    deletedCaches: [],
    quarantine: null,
  };
  // Custody first: lock before anything else can run under the next principal.
  try {
    report.quarantine = await quarantineCustodyStores(options.ownerUserId, options.reason);
  } catch (error: unknown) {
    prodConsole.warn("[web-session] custody quarantine failed", error);
  }
  clearCsrfProof();
  try {
    (await resolveQueryClient(options.queryClient))?.clear();
  } catch (error: unknown) {
    prodConsole.warn("[web-session] query cache purge failed", error);
  }
  sweepStorage("sessionStorage", report.removedKeys);
  sweepStorage("localStorage", report.removedKeys);
  try {
    // secure-storage may namespace its own keys; let it clear its `session_*`.
    const { secureStorage } = await import("@/lib/secure-storage");
    await secureStorage.clear("session_");
  } catch {
    // Already swept by prefix above.
  }
  await purgeIndexedDb(report.deletedDatabases);
  await purgeCaches(report.deletedCaches);
  return report;
}
