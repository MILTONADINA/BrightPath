// INV-VERIFY-024-TOPOLOGY: Entry point main.tsx wiring runs the legacy purge before createRoot and imports retire-legacy-sw first.
/**
 * Feature 57 FR-029, portal half (BP-OFFLINE-UNSUPPORTED-TRANSPORT-001,
 * BP-OFFLINE-STORAGE-ARCHITECTURE-001).
 *
 * The portal is online-only in FIRST_SCHOOL_PORTAL_V1 (LB-18). Before any
 * release-authorized offline journey activates, the generic offline mutation
 * queue and the stale service worker must be purged, and no generic write may
 * be enqueued or replayed. These cases drive the real start-up modules
 * (`retire-legacy-sw.ts`, `offline-purge.ts`) against recording browser fakes.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import { useAttendanceConflicts } from '@/hooks/useAttendanceConflicts';
import {
  LEGACY_OFFLINE_DB_NAMES,
  LEGACY_OFFLINE_STORAGE_PREFIXES,
  purgeLegacyOfflineQueueData,
} from '@/lib/offline/offline-purge';
import { LEGACY_SW_CACHE_NAMES } from '@/lib/legacy-sw-cache-purge';
import type { AttendanceDraft } from '@/pages/attendance-marking-guard';

const SRC = path.resolve(__dirname, '../../..');

/** IndexedDB fake holding a legacy queue; records deletes and any open (an open is what a replay would need). */
function legacyQueueIdb(extra: readonly string[] = []) {
  const deleted: string[] = [];
  const opened: string[] = [];
  const factory = {
    databases: async () => [...LEGACY_OFFLINE_DB_NAMES, ...extra].map((name) => ({ name })),
    open: vi.fn((name: string) => {
      opened.push(name);
      return {};
    }),
    deleteDatabase(name: string) {
      deleted.push(name);
      const request: { onsuccess?: () => void } = {};
      queueMicrotask(() => request.onsuccess?.());
      return request;
    },
  };
  return { deleted, opened, factory };
}

/** Service-worker container fake: each registration removes itself on unregister. */
function workerContainer(scriptURLs: readonly string[]) {
  const live = new Set<string>(scriptURLs);
  const registrations = scriptURLs.map((scriptURL) => ({
    active: { scriptURL },
    unregister: vi.fn(async () => live.delete(scriptURL)),
  }));
  return {
    live,
    registrations,
    container: { getRegistrations: async () => registrations.filter((r) => live.has(r.active.scriptURL)) },
  };
}

function recordingCaches(names: readonly string[]) {
  const present = new Set<string>(names);
  return {
    present,
    store: {
      keys: async () => [...present],
      open: vi.fn(),
      delete: vi.fn(async (name: string) => present.delete(name)),
    },
  };
}

function installServiceWorker(container: unknown) {
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: container });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'serviceWorker');
  localStorage.clear();
});

describe('feature 57 FR-029 portal: no generic offline queue or stale service worker survives activation', () => {
  it('BP-OFFLINE-UNSUPPORTED-TRANSPORT-001 FR-029 a legacy generic queue present at start-up is purged and never replayed', async () => {
    const { deleted, opened, factory } = legacyQueueIdb(['residual-sync-queue']);
    const fetchSpy = vi.fn();
    vi.stubGlobal('indexedDB', factory);
    vi.stubGlobal('fetch', fetchSpy);
    const [prefix] = LEGACY_OFFLINE_STORAGE_PREFIXES;
    const lockKey = `${prefix}tenant-1:owner-a`;
    localStorage.setItem(lockKey, '{"method":"POST","url":"/api/attendance","authorization":"Bearer old"}');
    localStorage.setItem('theme', 'dark');

    await purgeLegacyOfflineQueueData();

    for (const name of [...LEGACY_OFFLINE_DB_NAMES, 'residual-sync-queue']) {
      expect(deleted).toContain(name);
    }
    expect(localStorage.getItem(lockKey)).toBeNull();
    expect(localStorage.getItem('theme')).toBe('dark');
    // Never replayed: the queue is not opened or read, and nothing is sent.
    expect(opened).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();

    // The purge is wired into start-up before React mounts.
    const main = readFileSync(path.join(SRC, 'main.tsx'), 'utf8');
    const purgeAt = main.indexOf('void purgeLegacyOfflineQueueData()');
    expect(purgeAt).toBeGreaterThan(-1);
    expect(purgeAt).toBeLessThan(main.indexOf('createRoot('));
  });

  it('BP-OFFLINE-UNSUPPORTED-TRANSPORT-001 FR-029 a stale service worker is unregistered at start-up and its caches are deleted', async () => {
    const { live, registrations, container } = workerContainer([
      `${location.origin}/service-worker.js`,
      `${location.origin}/other-sw.js`,
    ]);
    const { present, store } = recordingCaches([...LEGACY_SW_CACHE_NAMES, 'unrelated-assets']);
    installServiceWorker(container);
    vi.stubGlobal('caches', store);
    vi.stubGlobal('indexedDB', legacyQueueIdb().factory);
    vi.resetModules();

    await import('@/retire-legacy-sw');

    await vi.waitFor(() => {
      expect(live.size).toBe(0);
      for (const name of LEGACY_SW_CACHE_NAMES) expect(present.has(name)).toBe(false);
    });
    for (const registration of registrations) expect(registration.unregister).toHaveBeenCalled();
    // Names-and-delete only: no cached request or body is ever opened.
    expect(store.open).not.toHaveBeenCalled();

    const main = readFileSync(path.join(SRC, 'main.tsx'), 'utf8');
    expect((main.match(/^import .*$/gm) ?? [])[0]).toBe('import "./retire-legacy-sw";');
    expect(main).not.toMatch(/serviceWorker\s*\.\s*register\s*\(/);
  });

  it('BP-OFFLINE-UNSUPPORTED-TRANSPORT-001 FR-029 no generic write is enqueued while offline, and reconnecting replays nothing', async () => {
    vi.mocked(toast.error).mockClear();
    const setItem = vi.spyOn(localStorage, 'setItem');
    localStorage.setItem('__probe__', '1');
    localStorage.removeItem('__probe__');
    expect(setItem).toHaveBeenCalledTimes(1); // positive control: the spy sees writes
    setItem.mockClear();
    const { opened, factory } = legacyQueueIdb();
    vi.stubGlobal('indexedDB', factory);
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const createAttendanceSession = vi.fn();
    const bulkUpsertAttendance = vi.fn();
    const { result } = renderHook(() =>
      useAttendanceConflicts({
        classId: 'cls1',
        date: '2026-04-09',
        sessionId: undefined,
        attendance: { stu1: { status: 'present', remarks: '' } } satisfies AttendanceDraft,
        studentIds: ['stu1'],
        setAttendance: vi.fn(),
        existingSessions: [],
        createAttendanceSession,
        bulkUpsertAttendance,
        isOnline: false,
      }),
    );

    await act(async () => {
      await result.current.handleSave();
    });
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await Promise.resolve();
    });

    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/not saved: you are offline/i));
    expect(createAttendanceSession).not.toHaveBeenCalled();
    expect(bulkUpsertAttendance).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    expect(opened).toEqual([]);
  });

  it('BP-OFFLINE-STORAGE-ARCHITECTURE-001 FR-029 a non-legacy worker and every cache it wrote are purged at start-up, the worker unregistered before any cache is deleted', async () => {
    // Feature 27 FR-011: with PWA mode off "an already installed worker is
    // unregistered within one visit and all stores are purged", so start-up
    // deletes unknown-named caches too, not only LEGACY_SW_CACHE_NAMES.
    const order: string[] = [];
    const { live, registrations, container } = workerContainer([`${location.origin}/foreign-sw.js`]);
    registrations[0].unregister.mockImplementation(async () => {
      order.push('unregister');
      return live.delete(`${location.origin}/foreign-sw.js`);
    });
    const { present, store } = recordingCaches(['foreign-runtime', 'workbox-precache-v2']);
    store.delete.mockImplementation(async (name: string) => {
      order.push(`delete:${name}`);
      return present.delete(name);
    });
    installServiceWorker(container);
    vi.stubGlobal('caches', store);
    vi.stubGlobal('indexedDB', legacyQueueIdb().factory);
    vi.resetModules();

    await import('@/retire-legacy-sw');

    await vi.waitFor(() => expect(present.size).toBe(0));
    expect(live.size).toBe(0);
    const firstForeignDelete = order.findIndex((step) => step.startsWith('delete:foreign') || step.startsWith('delete:workbox'));
    expect(order.indexOf('unregister')).toBeGreaterThan(-1);
    expect(order.indexOf('unregister')).toBeLessThan(firstForeignDelete);
    // Names-and-delete only: no cached request or body is ever opened.
    expect(store.open).not.toHaveBeenCalled();
  });
});
