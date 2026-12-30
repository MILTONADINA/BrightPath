import { describe, it, expect, vi, afterEach } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { renderHook, act } from '@testing-library/react';
import { toast } from 'sonner';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import { useAttendanceConflicts } from '@/hooks/useAttendanceConflicts';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { flushClientSessionData } from '@/contexts/auth-helpers';
import { LEGACY_OFFLINE_DB_NAMES, purgeLegacyOfflineQueueData } from '@/lib/offline/offline-purge';
import type { AttendanceDraft } from '@/pages/attendance-marking-guard';

/**
 * LB-18 guard: the generic offline mutation queue and its replay must not come
 * back under FIRST_SCHOOL_PORTAL_V1 (section 6, online-only). Enforces
 * INV-CONC-015, INV-CONC-016 and INV-CONC-019 for the portal: the portal admits
 * no replay queue, so a failed mutation is reported and never stored.
 */
// INV-VERIFY-024-CLASS: Enumerates every non-test portal source file for the removed-queue and no-IndexedDB repo-wide rules.
const SRC = path.resolve(__dirname, '../../..');

const REMOVED_FILES = [
  'lib/offline/queue-manager.ts',
  'lib/offline/offline-replay.ts',
  'lib/offline/offlineQueue/manager.ts',
  'lib/offline/syncQueue.ts',
  'lib/offline/sync-service.ts',
  'lib/offline/background-sync.ts',
  'lib/offline/indexedDB.ts',
  'lib/offline/offline-preload.helper.ts',
  'lib/offline/offline-storage.ts',
  'lib/offline/offlineStorage.ts',
  'hooks/useOfflineQuery.ts',
  'lib/offlineQueue.ts',
  'lib/serviceWorker.ts',
  'hooks/useOfflineSync/useOfflineSync.ts',
  'hooks/useOfflineSync/helpers.ts',
  'hooks/useOfflineSync/tenantSyncLock.ts',
  'components/pwa/SyncStatusPanel.tsx',
  'components/pwa/SyncOperationsList.tsx',
  'components/offline/SyncStatusIndicator.tsx',
  'components/offline/ConflictResolutionDialog.tsx',
];

/** Module-path suffixes that no production import may name. */
const REMOVED_MODULE_SUFFIXES = [
  'queue-manager',
  'offline-replay',
  'lib/offline/offlineQueue',
  'lib/offlineQueue',
  'offline/syncQueue',
  'sync-service',
  'background-sync',
  'offline/indexedDB',
  'offline-preload.helper',
  'offline/offline-storage',
  'hooks/useOfflineQuery',
  'offline/offlineStorage',
  'hooks/useOfflineSync',
  'SyncStatusPanel',
  'SyncOperationsList',
  'SyncStatusIndicator',
  'offline/ConflictResolutionDialog',
];

const IMPORT_SPECIFIER =
  /(?:\bfrom\s*|\bimport\s*\(\s*|\bvi\.mock\s*\(\s*|\bimport\s+)['"]([^'"]+)['"]/g;

function productionSourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry !== 'tests') productionSourceFiles(full, out);
    } else if (/\.(?:ts|tsx)$/.test(entry) && !/\.test\./.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

describe('no generic offline mutation queue (LB-18)', () => {
  it('the removed queue, replay and sync modules are absent', () => {
    const present = REMOVED_FILES.filter((rel) => existsSync(path.join(SRC, rel)));
    expect(present).toEqual([]);
  });

  it('no production module imports a removed queue or replay module', () => {
    const offenders: string[] = [];
    for (const file of productionSourceFiles(SRC)) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(IMPORT_SPECIFIER)) {
        const specifier = match[1];
        if (REMOVED_MODULE_SUFFIXES.some((suffix) => specifier.endsWith(suffix))) {
          offenders.push(`${path.relative(SRC, file)} -> ${specifier}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});

/**
 * Records every localStorage write and every IndexedDB open made during a test.
 * setup-tests.ts installs an in-memory Storage instance (not Storage.prototype),
 * so the spy is put on that instance. A positive control proves it is live: a
 * "nothing was written" assertion means nothing if the spy cannot see a write.
 */
function spyPersistence() {
  const setItem = vi.spyOn(localStorage, 'setItem');
  const idbOpen = vi.fn();
  vi.stubGlobal('indexedDB', { open: idbOpen, deleteDatabase: vi.fn() });
  localStorage.setItem('__persistence_probe__', '1');
  localStorage.removeItem('__persistence_probe__');
  if (setItem.mock.calls.length !== 1) throw new Error('localStorage write spy is not live');
  setItem.mockClear();
  return { setItem, idbOpen };
}

const buildOptions = (overrides?: Partial<Parameters<typeof useAttendanceConflicts>[0]>) => ({
  classId: 'cls1',
  date: '2026-04-09',
  sessionType: 'morning',
  sessionId: undefined,
  attendance: {
    stu1: { status: 'present', remarks: '' },
    stu2: { status: 'absent', remarks: 'sick' },
  } satisfies AttendanceDraft,
  studentIds: ['stu1', 'stu2'],
  setAttendance: vi.fn(),
  existingSessions: [],
  createAttendanceSession: vi.fn().mockResolvedValue({ id: 'sess1' }),
  bulkUpsertAttendance: vi.fn().mockResolvedValue(undefined),
  isOnline: true,
  ...overrides,
});

describe('a failed mutation is reported and never queued (LB-18, INV-CONC-015/016)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('a save that fails with a lost connection shows an error and writes nothing to storage', async () => {
    vi.mocked(toast.error).mockClear();
    const persistence = spyPersistence();
    const createAttendanceSession = vi
      .fn()
      .mockRejectedValue(new Error('Network Error: fetch failed'));
    const bulkUpsertAttendance = vi.fn();
    const { result } = renderHook(() =>
      useAttendanceConflicts(
        buildOptions({ isOnline: true, createAttendanceSession, bulkUpsertAttendance })
      )
    );

    await act(async () => {
      await result.current.handleSave();
    });

    expect(toast.error).toHaveBeenCalledWith(
      expect.stringMatching(/not saved: the connection was lost/i)
    );
    expect(toast.success).not.toHaveBeenCalled();
    expect(persistence.setItem).not.toHaveBeenCalled();
    expect(persistence.idbOpen).not.toHaveBeenCalled();
  });

  it('an offline save is refused with an error and writes nothing to storage', async () => {
    vi.mocked(toast.error).mockClear();
    const persistence = spyPersistence();
    const createAttendanceSession = vi.fn();
    const { result } = renderHook(() =>
      useAttendanceConflicts(buildOptions({ isOnline: false, createAttendanceSession }))
    );

    await act(async () => {
      await result.current.handleSave();
    });

    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/not saved: you are offline/i));
    expect(createAttendanceSession).not.toHaveBeenCalled();
    expect(persistence.setItem).not.toHaveBeenCalled();
    expect(persistence.idbOpen).not.toHaveBeenCalled();
  });

  it('reconnecting replays nothing: no request is sent and no write is retried', async () => {
    vi.mocked(toast.error).mockClear();
    const persistence = spyPersistence();
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const createAttendanceSession = vi.fn().mockRejectedValue(new Error('fetch failed'));
    const bulkUpsertAttendance = vi.fn();
    const { result } = renderHook(() =>
      useAttendanceConflicts(
        buildOptions({ isOnline: false, createAttendanceSession, bulkUpsertAttendance })
      )
    );
    const { result: status } = renderHook(() => useOnlineStatus());
    await act(async () => {
      await result.current.handleSave();
    });
    const callsBefore =
      createAttendanceSession.mock.calls.length + bulkUpsertAttendance.mock.calls.length;

    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(status.current).toBe(true);
    expect(createAttendanceSession.mock.calls.length + bulkUpsertAttendance.mock.calls.length).toBe(
      callsBefore
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(persistence.setItem).not.toHaveBeenCalled();
    expect(persistence.idbOpen).not.toHaveBeenCalled();
  });
});

describe('stored legacy queues are purged on logout (LB-18)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('flushClientSessionData deletes every legacy queue and read-cache database', async () => {
    const deleted: string[] = [];
    vi.stubGlobal('indexedDB', {
      deleteDatabase(name: string) {
        deleted.push(name);
        const request: { onsuccess?: () => void } = {};
        queueMicrotask(() => request.onsuccess?.());
        return request;
      },
    });

    await flushClientSessionData();

    expect(deleted.sort()).toEqual([...LEGACY_OFFLINE_DB_NAMES].sort());
  });
});

/**
 * INV-STORAGE-009: the portal persists no business data in IndexedDB and ships
 * no service worker (FIRST_SCHOOL_PORTAL_V1 section 6). The only permitted
 * IndexedDB reference is the single browser-store owner's delete-only purge.
 */
const PURGE_FILE = path.join(SRC, 'lib/offline/offline-purge.ts');
const PURGE_OWNER_FILES = [
  PURGE_FILE,
  path.join(SRC, 'lib/auth/durable-auth-storage.ts'),
  path.join(SRC, 'lib/auth/browser-store-database-purge.ts'),
];
const IDB_SURFACE =
  /\bindexedDB\b|\bIDB(?:Database|ObjectStore|Factory|Transaction|Request|KeyRange|Cursor)\b|\bcreateObjectStore\b|from\s*['"](?:idb|localforage|dexie)['"]/;
const IDB_WRITE_OPERATION =
  /\.open\s*\(|\.put\s*\(|\.add\s*\(|\.putAll\s*\(|\.addAll\s*\(|\bcreateObjectStore\s*\(|\.objectStore\s*\(|\.transaction\s*\(/;
const UNSAFE_CAST = /as\s+unknown\s+as\b/;

describe('no IndexedDB business data and no service-worker plugin (INV-STORAGE-009)', () => {
  it('no non-test portal module touches IndexedDB except the delete-only browser-store owner', () => {
    const offenders: string[] = [];
    for (const file of productionSourceFiles(SRC)) {
      if (PURGE_OWNER_FILES.includes(file)) continue;
      if (IDB_SURFACE.test(readFileSync(file, 'utf8'))) offenders.push(path.relative(SRC, file));
    }
    expect(offenders).toEqual([]);
  });

  it('the legacy purge module only deletes databases; it never opens, creates or writes one', () => {
    for (const file of PURGE_OWNER_FILES) {
      const purgeSource = readFileSync(file, 'utf8');
      expect(purgeSource.match(IDB_WRITE_OPERATION)).toBeNull();
    }
  });

  it('running the legacy purge only deletes databases and never opens one (behavioural)', async () => {
    const opened = vi.fn();
    const deleted: string[] = [];
    vi.stubGlobal('indexedDB', {
      open: opened,
      deleteDatabase(name: string) {
        deleted.push(name);
        const request: { onsuccess?: () => void } = {};
        queueMicrotask(() => request.onsuccess?.());
        return request;
      },
    });
    try {
      await purgeLegacyOfflineQueueData();
    } finally {
      vi.unstubAllGlobals();
    }
    expect(opened).not.toHaveBeenCalled();
    expect(deleted.sort()).toEqual([...LEGACY_OFFLINE_DB_NAMES].sort());
  });

  it('positive control: the IndexedDB and write-operation patterns detect a real write', () => {
    const sample =
      "const r = indexedDB.open('BrightPathOfflineDB'); r.result.createObjectStore('students');";
    expect(IDB_SURFACE.test(sample)).toBe(true);
    expect(IDB_WRITE_OPERATION.test(sample)).toBe(true);
  });

  it('the portal manifest and lockfile declare no vite-plugin-pwa service-worker plugin', () => {
    const manifest = readFileSync(path.resolve(SRC, '../package.json'), 'utf8');
    const lockfile = readFileSync(path.resolve(SRC, '../../../pnpm-lock.yaml'), 'utf8');
    expect(manifest).not.toMatch(/vite-plugin-pwa/);
    expect(lockfile).not.toMatch(/vite-plugin-pwa/);
  });

  it('the offline purge test uses no `as unknown as` cast (PR #445 review)', () => {
    const purgeTest = readFileSync(
      path.join(SRC, 'tests/lib/offline/offline-purge.test.ts'),
      'utf8'
    );
    expect(purgeTest.match(UNSAFE_CAST)).toBeNull();
  });
});
