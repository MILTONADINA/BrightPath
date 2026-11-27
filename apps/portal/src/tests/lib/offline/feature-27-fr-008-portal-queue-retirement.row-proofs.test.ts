// INV-VERIFY-024-TOPOLOGY: Entry point main.tsx import wiring loads retire-legacy-sw first, runs the purge and registers no worker.
// INV-VERIFY-024-CLASS: Enumerates every portal production source and asserts none imports the retired queue, replay or IndexedDB modules.
/**
 * Feature 27 row proofs for the portal boundary
 * (BP-PORTAL-OFFLINE-BOUNDARY-001, FR-008).
 *
 * FR-008: the portal keeps and replays no queue of arbitrary HTTP requests.
 * The generic offline mutation queue, its header-bearing stored entries and
 * the stale service worker are disabled, purged and retired (LB-18).
 *
 * The cases drive the real purge and retirement modules, and pin the start-up
 * wiring that runs both on every load without registering a worker.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  LEGACY_OFFLINE_DB_NAMES,
  LEGACY_OFFLINE_STORAGE_PREFIXES,
  purgeLegacyOfflineQueueData,
} from '@/lib/offline/offline-purge';
import {
  LEGACY_SW_CACHE_NAMES,
  retireLegacyServiceWorker,
} from '@/lib/legacy-sw-cache-purge';

const SRC = path.resolve(__dirname, '../../..');

function recordingIdb() {
  const deleted: string[] = [];
  return {
    deleted,
    factory: {
      databases: async () => [{ name: 'residual-queue' }],
      deleteDatabase(name: string) {
        deleted.push(name);
        const request: { onsuccess?: () => void } = {};
        queueMicrotask(() => request.onsuccess?.());
        return request;
      },
    },
  };
}

function productionSourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry !== 'tests' && entry !== '__tests__') productionSourceFiles(full, out);
    } else if (/\.(?:ts|tsx)$/.test(entry) && !/\.(?:test|spec)\./.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('feature 27 BP-PORTAL-OFFLINE-BOUNDARY-001 FR-008', () => {
  it('feature 27 BP-PORTAL-OFFLINE-BOUNDARY-001 FR-008: the legacy queue, its header-bearing entries and every stored database are purged without a request', async () => {
    const { deleted, factory } = recordingIdb();
    const fetchSpy = vi.fn();
    vi.stubGlobal('indexedDB', factory);
    vi.stubGlobal('fetch', fetchSpy);
    const [prefix] = LEGACY_OFFLINE_STORAGE_PREFIXES;
    localStorage.setItem(`${prefix}tenant-1:owner-a`, '{"authorization":"Bearer old"}');
    localStorage.setItem('theme', 'dark');

    await purgeLegacyOfflineQueueData();

    // Pinned on purpose: dropping one name would leave that queue on disk.
    expect([...LEGACY_OFFLINE_DB_NAMES]).toEqual([
      'offline-queue',
      'BrightPathOfflineQueue',
      'brightpath-offline',
      'BrightPathDB',
      'BrightPathOfflineDB',
      'offlineAppDB',
    ]);
    for (const name of [...LEGACY_OFFLINE_DB_NAMES, 'residual-queue']) {
      expect(deleted).toContain(name);
    }
    expect(localStorage.getItem(`${prefix}tenant-1:owner-a`)).toBeNull();
    expect(localStorage.getItem('theme')).toBe('dark');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('feature 27 BP-PORTAL-OFFLINE-BOUNDARY-001 FR-008: the stale service worker is unregistered before its cache is purged, and start-up never registers one', async () => {
    const events: string[] = [];
    const legacyA = vi.fn(async () => {
      events.push('unregister:legacy-a');
      return true;
    });
    const legacyB = vi.fn(async () => {
      events.push('unregister:legacy-b');
      return true;
    });
    const other = vi.fn(async () => true);
    const container = {
      getRegistrations: async () => [
        { active: { scriptURL: 'http://localhost:8080/service-worker.js' }, unregister: legacyA },
        { installing: { scriptURL: '/service-worker.js?build=old' }, unregister: legacyB },
        { active: { scriptURL: 'http://localhost:8080/other-sw.js' }, unregister: other },
      ],
    };
    const cache = {
      delete: vi.fn(async (name: string) => {
        events.push(`delete:${name}`);
        return true;
      }),
    };

    await retireLegacyServiceWorker(container, cache);

    expect(legacyA).toHaveBeenCalledTimes(1);
    expect(legacyB).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();
    expect(cache.delete.mock.calls.map(([name]) => name)).toEqual([...LEGACY_SW_CACHE_NAMES]);
    expect(events.slice(0, 2).sort()).toEqual(['unregister:legacy-a', 'unregister:legacy-b']);
    expect(events.slice(2)).toEqual([...LEGACY_SW_CACHE_NAMES].map((name) => `delete:${name}`));

    const main = readFileSync(path.join(SRC, 'main.tsx'), 'utf8');
    const imports = main.match(/^import .*$/gm) ?? [];
    expect(imports[0]).toBe('import "./retire-legacy-sw";');
    expect(main).not.toMatch(/serviceWorker\s*\.\s*register\s*\(/);
    expect(main).toMatch(/void purgeLegacyOfflineQueueData\(\)/);
  });

  it('feature 27 BP-PORTAL-OFFLINE-BOUNDARY-001 FR-008: no production module still ships or imports a generic queue or replay path', () => {
    const retired = [
      'lib/offline/queue-manager.ts',
      'lib/offline/offline-replay.ts',
      'lib/offline/indexedDB.ts',
      'lib/offline/offlineQueue/manager.ts',
      'hooks/useOfflineQuery.ts',
    ];
    expect(retired.filter((rel) => existsSync(path.join(SRC, rel)))).toEqual([]);
    expect(existsSync(path.resolve(SRC, '../public/service-worker.js'))).toBe(false);

    const offenders: string[] = [];
    const IMPORT = /(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g;
    for (const file of productionSourceFiles(SRC)) {
      for (const match of readFileSync(file, 'utf8').matchAll(IMPORT)) {
        if (/queue-manager|offline-replay|offline\/indexedDB|useOfflineQuery/.test(match[1])) {
          offenders.push(`${path.relative(SRC, file)} -> ${match[1]}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
