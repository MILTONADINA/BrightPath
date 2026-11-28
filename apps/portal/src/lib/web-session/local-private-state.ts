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
 * - the legacy `/service-worker.js` registration, then every Cache Storage
 *   cache (the portal is online-only; no service-worker cache may hold
 *   credential-bearing or business responses, J-C23);
 * - the in-memory CSRF proof.
 *
 * Registered custody stores (custody-quarantine.ts) are never discarded: they
 * are locked under a new fence first. Device preferences that are not private
 * (colour mode, accessibility) are kept. Never throws.
 */
import { isLegacyCredentialKey } from "@/lib/bff/legacy-session-purge";
import { prodConsole } from "@/lib/production-logger";
import { deleteLegacyOfflineDatabases, LEGACY_OFFLINE_STORAGE_PREFIXES } from "@/lib/offline/offline-purge";
import { clearCsrfProof } from "./csrf-proof";
import { purgeAllCacheStorage, unregisterLegacyServiceWorkers } from "@/lib/legacy-sw-cache-purge";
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
const LEGACY_PROVIDER_SESSION = { test: isLegacyCredentialKey };

export function isPrivateStorageKey(key: string): boolean {
  return (
    PRIVATE_KEYS.has(key) ||
    PRIVATE_PREFIXES.some((prefix) => key.startsWith(prefix)) ||
    LEGACY_PROVIDER_SESSION.test(key)
  );
}

function sweepStorage(area: "localStorage" | "sessionStorage", removed: string[]): void {
  const storage = area === "localStorage" ? localStorage : sessionStorage;
  try {
    if (typeof storage === "undefined") return;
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
    const storage = area === "localStorage" ? localStorage : sessionStorage;
    try {
      if (typeof storage === "undefined") continue;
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

async function purgeIndexedDb(deleted: string[]): Promise<void> {
  const names = await deleteLegacyOfflineDatabases((name) => !isCustodyIndexedDb(name));
  deleted.push(...names);
}

async function purgeCaches(deleted: string[]): Promise<void> {
  // G5.8 / INV-SEC-047: the start-up retirement's order (retire-legacy-sw.ts):
  // unregister the legacy `/service-worker.js` FIRST, so it cannot outlive the
  // sign-out and re-create a cache for the next principal, then delete every
  // cache (a superset of the legacy names). Neither step rejects. Cache Storage
  // is reached only through the purge module.
  await unregisterLegacyServiceWorkers();
  deleted.push(...(await purgeAllCacheStorage()));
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
