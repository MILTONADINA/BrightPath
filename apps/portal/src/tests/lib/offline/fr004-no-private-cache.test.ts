// INV-VERIFY-024-TOPOLOGY: Entry point main.tsx wiring only unregisters older workers and runs the legacy queue purge at startup.
// INV-VERIFY-024-CLASS: Enumerates every portal production source and asserts none registers a worker, writes Cache Storage, imports the cache strategy or opens IndexedDB.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const { webSessionLogout } = vi.hoisted(() => ({ webSessionLogout: vi.fn() }));
vi.mock('@/lib/api/auth/web-session', () => ({
  webSessionLogout: () => webSessionLogout(),
  onWebSessionChange: () => () => undefined,
}));

import { flushClientSessionData, signOutUser } from '@/contexts/auth-helpers';
import {
  LEGACY_OFFLINE_DB_NAMES,
  LEGACY_OFFLINE_STORAGE_PREFIXES,
} from '@/lib/offline/offline-purge';

/**
 * FR-004 (BP-OFFLINE-PRELOAD-001), feature 57: service-worker or app caches
 * MUST NOT hold a signed private URL or a generic queued mutation; PWA policy
 * checks MUST fail such a design; logout or tenant switch MUST lock or purge
 * approved projections.
 *
 * The portal is online-only (FIRST_SCHOOL_PORTAL_V1 section 6, LB-18), so the
 * design that satisfies FR-004 is "no service worker, no app cache of
 * authenticated responses, no IndexedDB queue". These cases prove that design
 * against the real sources and prove the policy scanners would fail a design
 * that reintroduced one. Written, not run (owner order 2026-11-10).
 */

const SRC = path.resolve(__dirname, '../../..');
const PORTAL = path.resolve(SRC, '..');
const PUBLIC_DIR = path.join(PORTAL, 'public');

/** The only module that still defines Cache Storage strategies. It must stay unreachable. */
const CACHE_STRATEGY_FILE = path.join(SRC, 'lib/offline/cache-strategy.ts');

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

/** A design that installs a service worker or precaches. */
const SW_DESIGN =
  /serviceWorker\s*\.\s*register\s*\(|\bregisterSW\b|\bVitePWA\b|vite-plugin-pwa|__WB_MANIFEST|\bprecacheAndRoute\b|workbox-(?:precaching|routing|strategies|window)/;

/** A design that writes a response (possibly a signed URL) into Cache Storage. */
const CACHE_WRITE = /\bcaches\s*\.\s*open\s*\(|\bcache\s*\.\s*(?:put|add|addAll)\s*\(/;

/** A design that persists a generic mutation queue in IndexedDB. */
const IDB_QUEUE = /\bindexedDB\s*\.\s*open\s*\(|\bcreateObjectStore\s*\(|from\s*['"](?:idb|localforage|dexie)['"]/;

const IMPORT_SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"]([^'"]+)['"]/g;

describe('FR-004: no service worker or app cache can hold a signed URL or generic mutation', () => {
  it('FR-004: no production portal module registers a service worker or precaches', () => {
    const offenders = productionSourceFiles(SRC)
      .filter((file) => SW_DESIGN.test(readFileSync(file, 'utf8')))
      .map((file) => path.relative(SRC, file));
    expect(offenders).toEqual([]);
  });

  it('FR-004: the start-up path only unregisters workers left by older builds', () => {
    const main = readFileSync(path.join(SRC, 'main.tsx'), 'utf8');
    expect(main).toMatch(/serviceWorker[\s\S]*getRegistrations\(\)/);
    expect(main).toMatch(/registration\.unregister\(\)/);
    expect(main).not.toMatch(/serviceWorker\s*\.\s*register\s*\(/);
    // The legacy queue purge runs on every load, independent of who signs in.
    expect(main).toMatch(/void purgeLegacyOfflineQueueData\(\)/);
  });

  it('FR-004: the public folder ships no service-worker script; sw-cleanup.js only unregisters and deletes caches', () => {
    const shipped = readdirSync(PUBLIC_DIR);
    const workers = shipped.filter((name) =>
      /^(?:sw|service-worker|serviceworker)\.js$|^workbox-.*\.js$/i.test(name),
    );
    expect(workers).toEqual([]);

    const cleanupPath = path.join(PUBLIC_DIR, 'sw-cleanup.js');
    if (existsSync(cleanupPath)) {
      const cleanup = readFileSync(cleanupPath, 'utf8');
      expect(cleanup).not.toMatch(/serviceWorker\s*\.\s*register\s*\(/);
      expect(cleanup).not.toMatch(CACHE_WRITE);
      expect(cleanup).toMatch(/\.unregister\(\)/);
      expect(cleanup).toMatch(/caches\.delete\(/);
    }
  });

  it('FR-004: the build config carries no PWA or Workbox plugin', () => {
    const viteConfig = readFileSync(path.join(PORTAL, 'vite.config.ts'), 'utf8');
    // Comments may mention the removed plugin; executable config may not.
    const code = viteConfig.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(code).not.toMatch(SW_DESIGN);
  });

  it('FR-004: no production module writes to Cache Storage except the unreachable strategy module', () => {
    const offenders = productionSourceFiles(SRC)
      .filter((file) => file !== CACHE_STRATEGY_FILE)
      .filter((file) => CACHE_WRITE.test(readFileSync(file, 'utf8')))
      .map((file) => path.relative(SRC, file));
    expect(offenders).toEqual([]);
  });

  it('FR-004: the Cache Storage strategy module is imported by no production module, so it can never cache a signed URL', () => {
    const importers: string[] = [];
    for (const file of productionSourceFiles(SRC)) {
      if (file === CACHE_STRATEGY_FILE) continue;
      for (const match of readFileSync(file, 'utf8').matchAll(IMPORT_SPECIFIER)) {
        if (match[1].endsWith('offline/cache-strategy')) importers.push(path.relative(SRC, file));
      }
    }
    expect(importers).toEqual([]);
  });

  it('FR-004: no production module opens an IndexedDB store that could queue a generic mutation', () => {
    const offenders = productionSourceFiles(SRC)
      .filter((file) => IDB_QUEUE.test(readFileSync(file, 'utf8')))
      .map((file) => path.relative(SRC, file));
    expect(offenders).toEqual([]);
  });
});

describe('FR-004: the PWA policy checks fail a design that would cache private data', () => {
  it('FR-004: the service-worker scanner detects a registration and a Workbox precache', () => {
    expect(SW_DESIGN.test("navigator.serviceWorker.register('/sw.js')")).toBe(true);
    expect(SW_DESIGN.test('precacheAndRoute(self.__WB_MANIFEST)')).toBe(true);
    expect(SW_DESIGN.test("import { VitePWA } from 'vite-plugin-pwa'")).toBe(true);
  });

  it('FR-004: the cache-write scanner detects a signed private URL being cached', () => {
    const design =
      "const c = await caches.open('api'); await c.put('/storage/v1/object/sign/report.pdf?token=abc', res);";
    expect(CACHE_WRITE.test(design)).toBe(true);
  });

  it('FR-004: the IndexedDB scanner detects a generic mutation queue', () => {
    const design =
      "const r = indexedDB.open('offline-queue'); r.result.createObjectStore('mutations');";
    expect(IDB_QUEUE.test(design)).toBe(true);
  });

  it('FR-004: the shipped build check refuses sw.js and Workbox output', () => {
    const check = readFileSync(path.join(PORTAL, 'e2e/pwa-disabled-contract.check.ts'), 'utf8');
    expect(check).toMatch(/dist\/sw\.js must not be emitted/);
    expect(check).toMatch(/serviceWorker\\\.register/);
    expect(check).toMatch(/__WB_MANIFEST/);
  });
});

/** Fake IDBFactory recording deletions; it has no `open`, so any open would throw. */
function recordingFactory() {
  const deleted: string[] = [];
  const factory = {
    deleteDatabase(name: string) {
      deleted.push(name);
      const request: { onsuccess?: () => void } = {};
      queueMicrotask(() => request.onsuccess?.());
      return request;
    },
  };
  return { deleted, factory };
}

describe('FR-004: logout purges the legacy offline stores', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    webSessionLogout.mockReset();
  });

  it('FR-004: flushing the session deletes every legacy queue and read-cache database and every sync-lock key', async () => {
    const { deleted, factory } = recordingFactory();
    vi.stubGlobal('indexedDB', factory);
    const [prefix] = LEGACY_OFFLINE_STORAGE_PREFIXES;
    localStorage.setItem(`${prefix}tenant-1:user-a`, '{"expires":1}');
    localStorage.setItem('theme', 'dark');

    await flushClientSessionData();

    expect([...deleted].sort()).toEqual([...LEGACY_OFFLINE_DB_NAMES].sort());
    expect(localStorage.getItem(`${prefix}tenant-1:user-a`)).toBeNull();
    expect(localStorage.getItem('theme')).toBe('dark');
  });

  it('FR-004: a user-initiated sign-out purges the legacy stores after the session is cleared', async () => {
    const { deleted, factory } = recordingFactory();
    vi.stubGlobal('indexedDB', factory);
    webSessionLogout.mockResolvedValue(undefined);

    await signOutUser(null);

    expect(webSessionLogout).toHaveBeenCalled();
    expect([...deleted].sort()).toEqual([...LEGACY_OFFLINE_DB_NAMES].sort());
  });

  it('FR-004: a sign-out that cannot clear the session does not claim the purge ran', async () => {
    const { deleted, factory } = recordingFactory();
    vi.stubGlobal('indexedDB', factory);
    webSessionLogout.mockRejectedValue(new Error('unavailable'));

    await expect(signOutUser(null)).rejects.toThrow();
    // webSessionLogout forgets the CSRF proof before throwing, and sign-out
    // still purges local legacy stores so a shared device does not keep them.
    expect([...deleted].sort()).toEqual([...LEGACY_OFFLINE_DB_NAMES].sort());
  });

  it('FR-004: the purge set names the removed generic queue databases', () => {
    expect(LEGACY_OFFLINE_DB_NAMES).toEqual(
      expect.arrayContaining(['offline-queue', 'BrightPathOfflineQueue', 'brightpath-offline']),
    );
  });
});
