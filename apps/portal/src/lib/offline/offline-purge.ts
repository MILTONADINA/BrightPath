/**
 * LB-18 (FIRST_SCHOOL_PORTAL_V1 section 6, offline boundary): the portal is
 * online-only. The generic offline mutation queue and its replay were removed,
 * but browsers that ran older builds still hold their IndexedDB databases and
 * localStorage keys, and those can contain queued tenant payloads and request
 * headers. This module deletes that data. main.tsx calls it on every load and
 * flushClientSessionData calls it on logout, so the purge does not depend on a
 * particular user returning to the same browser. Never throws.
 */
import { prodConsole } from '@/lib/production-logger';
import { browserDatabasePurge, browserPurge } from '../auth/durable-auth-storage';
export { LEGACY_OFFLINE_DB_NAMES } from '../auth/browser-store-database-purge';

/** localStorage key prefixes written by the removed sync lock. */
export const LEGACY_OFFLINE_STORAGE_PREFIXES = ['brightpath:offline-sync-lock:'] as const;

/** Delete every offline IndexedDB database (legacy names plus any listed one) and legacy localStorage keys. Never rejects. */
export async function purgeLegacyOfflineQueueData(): Promise<void> {
  try {
    await browserDatabasePurge(prodConsole).allLegacy();
  } catch (error: unknown) {
    prodConsole.warn('[offline-purge] IndexedDB purge failed', error);
  }
  try {
    browserPurge.offlineLocks();
  } catch (error: unknown) {
    prodConsole.warn('[offline-purge] localStorage purge failed', error);
  }
}

/**
 * Feature 27 FR-009: delete the named per-journey databases and every listed
 * database whose name starts with one of `prefixes` (a journey's namespace).
 * The browser-store owner supplies only deletion operations.
 * Never rejects.
 */
/** Deletes the legacy offline databases, skipping any name `keep` rejects. Returns the names handed to the browser. */
export async function deleteLegacyOfflineDatabases(
  keep: (name: string) => boolean = () => true
): Promise<string[]> {
  try {
    return await browserDatabasePurge(prodConsole).legacy(keep);
  } catch (error: unknown) {
    prodConsole.warn('[offline-purge] IndexedDB purge failed', error);
    return [];
  }
}

export async function purgeOfflineDatabases(
  names: readonly string[],
  prefixes: readonly string[] = []
): Promise<void> {
  try {
    await browserDatabasePurge(prodConsole).journey(names, prefixes);
  } catch (error: unknown) {
    prodConsole.warn('[offline-purge] journey database purge failed', error);
  }
}
