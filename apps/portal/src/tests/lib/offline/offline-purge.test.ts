import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  LEGACY_OFFLINE_DB_NAMES,
  LEGACY_OFFLINE_STORAGE_PREFIXES,
  purgeLegacyOfflineQueueData,
} from '@/lib/offline/offline-purge';

/** Fake IDBFactory that records deleteDatabase calls and fires one outcome per request. */
function fakeFactory(outcome: 'success' | 'blocked' | 'throw') {
  const deleted: string[] = [];
  const factory = {
    deleteDatabase(name: string) {
      deleted.push(name);
      if (outcome === 'throw') throw new Error('deleteDatabase unavailable');
      const request: { onsuccess?: () => void; onblocked?: () => void; onerror?: () => void } = {};
      queueMicrotask(() => {
        if (outcome === 'blocked') request.onblocked?.();
        else request.onsuccess?.();
      });
      return request;
    },
  };
  return { deleted, factory };
}

describe('purgeLegacyOfflineQueueData (LB-18)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('deletes every legacy offline-queue and read-cache database', async () => {
    const { deleted, factory } = fakeFactory('success');
    vi.stubGlobal('indexedDB', factory);

    await purgeLegacyOfflineQueueData();

    expect(deleted.sort()).toEqual([...LEGACY_OFFLINE_DB_NAMES].sort());
  });

  it('removes only the legacy sync-lock keys from localStorage', async () => {
    vi.stubGlobal('indexedDB', fakeFactory('success').factory);
    const [prefix] = LEGACY_OFFLINE_STORAGE_PREFIXES;
    localStorage.setItem(`${prefix}tenant-1:owner-a`, '{"expires":1}');
    localStorage.setItem(`${prefix}tenant-2:owner-b`, '{"expires":2}');
    localStorage.setItem('brightpath:unrelated', 'keep');
    localStorage.setItem('theme', 'dark');

    await purgeLegacyOfflineQueueData();

    expect(localStorage.getItem(`${prefix}tenant-1:owner-a`)).toBeNull();
    expect(localStorage.getItem(`${prefix}tenant-2:owner-b`)).toBeNull();
    expect(localStorage.getItem('brightpath:unrelated')).toBe('keep');
    expect(localStorage.getItem('theme')).toBe('dark');
  });

  it('resolves and never throws when IndexedDB refuses the deletion', async () => {
    vi.stubGlobal('indexedDB', fakeFactory('throw').factory);
    await expect(purgeLegacyOfflineQueueData()).resolves.toBeUndefined();
  });

  it('resolves when a deletion is blocked by another open tab', async () => {
    const { deleted, factory } = fakeFactory('blocked');
    vi.stubGlobal('indexedDB', factory);
    await expect(purgeLegacyOfflineQueueData()).resolves.toBeUndefined();
    expect(deleted.length).toBe(LEGACY_OFFLINE_DB_NAMES.length);
  });

  it('pins the exact legacy list, so dropping any entry fails here (LB-18 regression)', () => {
    // Hard-coded on purpose: comparing against the module's own export lets a
    // dropped database name pass silently (the purge would then leave it on disk).
    expect([...LEGACY_OFFLINE_DB_NAMES]).toEqual([
      'offline-queue',
      'BrightPathOfflineQueue',
      'brightpath-offline',
      'BrightPathDB',
      'BrightPathOfflineDB',
      'offlineAppDB',
    ]);
    expect([...LEGACY_OFFLINE_STORAGE_PREFIXES]).toEqual(['brightpath:offline-sync-lock:']);
  });

// INV-VERIFY-024-TOPOLOGY: Entry point main.tsx wiring runs the legacy purge at startup and registers no service worker.
  it('is run on every app load before React mounts (main.tsx)', () => {
    const mainSource = readFileSync(
      path.resolve(__dirname, '../../../main.tsx'),
      'utf8',
    );
    expect(mainSource).toContain('void purgeLegacyOfflineQueueData();');
    expect(mainSource).not.toMatch(/serviceWorker\.register\(/);
  });
});
