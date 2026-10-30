/**
 * INV-SEC-047: no portal service worker may cache an /api/ response.
 * Repo-level checks; the scanner's own regression probes are in sw-guard-helpers.test.ts.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  LEGACY_SW_CACHE_NAMES,
  LEGACY_SW_STEP_TIMEOUT_MS,
  purgeLegacyServiceWorkerCaches,
  retireLegacyServiceWorker,
  unregisterLegacyServiceWorkers,
} from '@/lib/legacy-sw-cache-purge';
import { callsAtStartup, findCacheApiTextUse, findCacheApiUse, firstImportIsSideEffect, loadsOnlyModuleEntry } from './sw-guard-scan';
import { LEGACY_PURGE_SCAN, findAppHtmlUse, findAppSourceCacheUse, isScannedAppFile } from './sw-guard-src';
import { FOREIGN_ASSET_URLS, PINNED_GLOBS, compileRegexText, extractPwaConfig, matchedApiProbes } from './sw-guard-config';

const portalRoot = path.resolve(__dirname, '../../..');
const publicDir = path.join(portalRoot, 'public');
const mainSource = readFileSync(path.join(portalRoot, 'src/main.tsx'), 'utf8');
const retireEntrySource = readFileSync(path.join(portalRoot, 'src/retire-legacy-sw.ts'), 'utf8');
const indexHtml = readFileSync(path.join(portalRoot, 'index.html'), 'utf8');
const viteSource = readFileSync(path.join(portalRoot, 'vite.config.ts'), 'utf8');

const BINARY_EXT = /\.(?:png|jpe?g|gif|webp|ico|woff2?|ttf|otf|eot|pdf|mp[34]|webm|zip|gz|wasm)$/i;
const SCRIPT_EXT = /\.(?:[cm]?[jt]s|[jt]sx)$/i;
/** Positive allowlist: the only executable scripts that may ship from public/. */
const ALLOWED_SCRIPTS = ['load-fonts.js', 'sw-cleanup.js'];

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}

describe('INV-SEC-047 portal service workers never cache /api/', () => {
  const files = listFiles(publicDir);
  const rel = (f: string) => path.relative(publicDir, f);
  const textFiles = files.filter((f) => !BINARY_EXT.test(f));

  it('the legacy public/service-worker.js does not exist', () => {
    expect(existsSync(path.join(publicDir, 'service-worker.js'))).toBe(false);
  });

  it('only allowlisted scripts ship under public/ (whatever their name)', () => {
    const scripts = files.map(rel).filter((f) => SCRIPT_EXT.test(f) || /\.(?:map|wasm)$/i.test(f));
    expect(scripts.sort()).toEqual(ALLOWED_SCRIPTS);
  });

  it('nothing under public/ has an api path segment (it would be copied into dist)', () => {
    const segs = files.flatMap((f) => rel(f).split(path.sep).slice(0, -1));
    expect(segs.filter((s) => /^api$/i.test(s))).toEqual([]);
  });

  it('scans at least one text file under public/', () => {
    expect(textFiles.length).toBeGreaterThan(0);
  });

  it('no text file under public/ references an /api/ path', () => {
    const offenders = textFiles
      .filter((f) => /\/api\b/i.test(readFileSync(f, 'utf8')))
      .map((f) => path.relative(portalRoot, f));
    expect(offenders).toEqual([]);
  });

  it('no file under public/ uses the Cache API beyond keys()/delete()', () => {
    const offenders = textFiles
      .filter((f) => {
        const src = readFileSync(f, 'utf8');
        return SCRIPT_EXT.test(f) ? findCacheApiUse(src).length > 0 : findCacheApiTextUse(src);
      })
      .map((f) => path.relative(portalRoot, f));
    expect(offenders).toEqual([]);
  });

  it('every application source file (any name or extension, tests excluded only under src/tests/) passes the positive global-object grammar', () => {
    const rels = listFiles(portalRoot).map((f) => path.relative(portalRoot, f)).filter(isScannedAppFile);
    expect(rels.filter((r) => r.startsWith('src/')).length).toBeGreaterThan(100);
    expect(rels).toContain('index.html');
    expect(rels).toContain('src/lib/legacy-sw-cache-purge.ts');
    const purge = path.join('src', 'lib', 'legacy-sw-cache-purge.ts');
    const offenders = rels.flatMap((r) => {
      const text = readFileSync(path.join(portalRoot, r), 'utf8');
      const hits = r.endsWith('.html') ? findAppHtmlUse(text) : findAppSourceCacheUse(text, r, r === purge ? LEGACY_PURGE_SCAN : {});
      return hits.map((h) => `${r}: ${h}`);
    });
    expect(offenders).toEqual([]);
  }, 180_000);

  const cfg = extractPwaConfig(viteSource);

  it('the VitePWA config is built only from the allowlisted grammar', () => {
    expect(cfg.problems).toEqual([]);
    expect(cfg.matchers.length).toBeGreaterThan(0);
  });

  it('no runtimeCaching urlPattern can match a private-route URL', () => {
    for (const m of cfg.matchers) expect(matchedApiProbes(m), 'matches private-route URLs').toEqual([]);
  });

  it('the production asset rule matches real same-origin root assets and no foreign-origin URL', () => {
    expect(cfg.matchers.length).toBe(1);
    expect(cfg.matchers.some((m) => m('https://x.test/assets/js/index-abc.js'))).toBe(true);
    expect(cfg.matchers.some((m) => m('https://x.test/assets/css/index-abc.css'))).toBe(true);
    for (const u of FOREIGN_ASSET_URLS) expect(cfg.matchers.some((m) => m(u)), u).toBe(false);
  });

  it('no precache glob names an api path and the glob list is the pinned one', () => {
    expect(cfg.globs.filter((g) => /api/i.test(g))).toEqual([]);
    expect(cfg.globs).toEqual(PINNED_GLOBS);
  });

  it('navigateFallback is pinned to /index.html', () => {
    expect(cfg.navigateFallback).toBe('/index.html');
  });

  it('the compiled navigateFallbackDenylist really denies /api/x, /rest/x and /functions/x', () => {
    const res = cfg.denylist.map(compileRegexText);
    for (const u of ['/api/x', '/rest/x', '/functions/x']) expect(res.some((re) => re.test(u)), u).toBe(true);
  });

  it('purge targets only the historic legacy names, never the PWA worker caches', async () => {
    const live = ['brightpath-v1', 'brightpath-runtime', ...cfg.cacheNames, 'workbox-precache-v2-https://x.test/'];
    const store = new Set(live);
    await purgeLegacyServiceWorkerCaches({ delete: async (n) => store.delete(n) });
    expect([...store].sort()).toEqual([...cfg.cacheNames, 'workbox-precache-v2-https://x.test/'].sort());
    expect(cfg.cacheNames.length).toBeGreaterThan(0);
    expect([...LEGACY_SW_CACHE_NAMES].filter((n) => cfg.cacheNames.includes(n) || n.startsWith('workbox'))).toEqual([]);
  });

  it('purge survives a rejecting delete and missing Cache Storage', async () => {
    const del = vi.fn().mockRejectedValue(new Error('boom'));
    await expect(purgeLegacyServiceWorkerCaches({ delete: del })).resolves.toBeUndefined();
    expect(del).toHaveBeenCalledTimes(LEGACY_SW_CACHE_NAMES.length);
    await expect(purgeLegacyServiceWorkerCaches(undefined)).resolves.toBeUndefined();
  });

  describe('unregisterLegacyServiceWorkers', () => {
    const reg = (w: Record<string, { scriptURL: string }>) => ({ ...w, unregister: vi.fn().mockResolvedValue(true) });
    const run = (rs: ReturnType<typeof reg>[]) => unregisterLegacyServiceWorkers({ getRegistrations: async () => rs });
    it('unregisters active, waiting and installing legacy workers, with or without a query', async () => {
      const o = location.origin;
      const rs = [
        reg({ active: { scriptURL: `${o}/service-worker.js` } }),
        reg({ waiting: { scriptURL: '/service-worker.js' } }),
        reg({ installing: { scriptURL: `${o}/service-worker.js` } }),
        reg({ active: { scriptURL: `${o}/service-worker.js?v=2#h` } }),
      ];
      await run(rs);
      rs.forEach((r) => expect(r.unregister).toHaveBeenCalledTimes(1));
    });

    it('leaves /sw.js, other paths and other origins alone', async () => {
      const o = location.origin;
      const rs = [
        reg({ active: { scriptURL: `${o}/sw.js` } }),
        reg({ active: { scriptURL: `${o}/sub/service-worker.js` } }),
        reg({ active: { scriptURL: `${o}/service-worker.js.map` } }),
        reg({ active: { scriptURL: 'https://other.test/service-worker.js' } }),
        reg({}),
      ];
      await run(rs);
      rs.forEach((r) => expect(r.unregister).not.toHaveBeenCalled());
    });

    it('never throws when getRegistrations or unregister rejects, or there is no container', async () => {
      await expect(unregisterLegacyServiceWorkers({ getRegistrations: () => Promise.reject(new Error('x')) })).resolves.toBeUndefined();
      const bad = { active: { scriptURL: '/service-worker.js' }, unregister: vi.fn().mockRejectedValue(new Error('y')) };
      await expect(run([bad])).resolves.toBeUndefined();
      expect(bad.unregister).toHaveBeenCalledTimes(1);
      await expect(unregisterLegacyServiceWorkers(null)).resolves.toBeUndefined();
    });
  });

  describe('purge robustness (round 4)', () => {
    it('survives a synchronous throw and a non-promise result from delete', async () => {
      const thrower = vi.fn(() => { throw new Error('sync'); });
      await expect(purgeLegacyServiceWorkerCaches({ delete: thrower as never })).resolves.toBeUndefined();
      expect(thrower).toHaveBeenCalledTimes(LEGACY_SW_CACHE_NAMES.length);
      const plain = vi.fn(() => true);
      await expect(purgeLegacyServiceWorkerCaches({ delete: plain as never })).resolves.toBeUndefined();
      expect(plain).toHaveBeenCalledTimes(LEGACY_SW_CACHE_NAMES.length);
    });

    it('survives a SecurityError when reading caches or navigator.serviceWorker', async () => {
      const deny = () => {
        throw new DOMException('denied', 'SecurityError');
      };
      const targets: [object, string][] = [[globalThis, 'caches'], [navigator, 'serviceWorker']];
      const saved = targets.map(([o, k]) => Object.getOwnPropertyDescriptor(o, k));
      targets.forEach(([o, k]) => Object.defineProperty(o, k, { configurable: true, get: deny }));
      try {
        await expect(purgeLegacyServiceWorkerCaches()).resolves.toBeUndefined();
        await expect(unregisterLegacyServiceWorkers()).resolves.toBeUndefined();
        await expect(retireLegacyServiceWorker()).resolves.toBeUndefined();
      } finally {
        targets.forEach(([o, k], i) => {
          const d = saved[i];
          if (d) Object.defineProperty(o, k, d);
          else Reflect.deleteProperty(o, k);
        });
      }
    });

    it('unregister throwing synchronously does not escape', async () => {
      const bad = { active: { scriptURL: '/service-worker.js' }, unregister: vi.fn(() => { throw new Error('sync'); }) };
      await expect(unregisterLegacyServiceWorkers({ getRegistrations: async () => [bad as never] })).resolves.toBeUndefined();
      expect(bad.unregister).toHaveBeenCalledTimes(1);
    });
  });

  it('retire unregisters BEFORE it purges, and purges again on every later call (round 4)', async () => {
    const order: string[] = [];
    let live = new Set<string>();
    const worker = {
      active: { scriptURL: '/service-worker.js' },
      unregister: vi.fn(async () => {
        await Promise.resolve();
        order.push('unregister');
        return true;
      }),
    };
    const caches = {
      delete: vi.fn(async (n: string) => {
        order.push(`delete:${n}`);
        return live.delete(n);
      }),
    };
    await retireLegacyServiceWorker({ getRegistrations: async () => [worker] }, caches);
    expect(order[0]).toBe('unregister');
    expect(order.slice(1)).toEqual(LEGACY_SW_CACHE_NAMES.map((n) => `delete:${n}`));
    // The still-controlling legacy worker re-creates its cache; the next load clears it.
    live = new Set(['brightpath-runtime']);
    await retireLegacyServiceWorker({ getRegistrations: async () => [] }, caches);
    expect(live.size).toBe(0);
  });

  it('retire never rejects when unregister fails, and still purges', async () => {
    const del = vi.fn().mockResolvedValue(true);
    await expect(
      retireLegacyServiceWorker({ getRegistrations: () => Promise.reject(new Error('x')) }, { delete: del }),
    ).resolves.toBeUndefined();
    expect(del).toHaveBeenCalledTimes(LEGACY_SW_CACHE_NAMES.length);
  });

  it('the retirement runs first: main.tsx imports it before every other module and index.html loads main.tsx', () => {
    expect(firstImportIsSideEffect(mainSource, './retire-legacy-sw')).toBe(true);
    expect(callsAtStartup(retireEntrySource, 'retireLegacyServiceWorker', './lib/legacy-sw-cache-purge')).toBe(true);
    expect(loadsOnlyModuleEntry(indexHtml, '/src/main.tsx')).toBe(true);
  });

  describe('a hung browser call cannot stop the purge (round 5)', () => {
    afterEach(() => {
      vi.useRealTimers();
    });
    const never = () => new Promise<never>(() => {});

    it.each([
      ['getRegistrations hangs', { getRegistrations: never }],
      ['unregister hangs', { getRegistrations: async () => [{ active: { scriptURL: '/service-worker.js' }, unregister: never }] }],
    ])('%s: retire still deletes both legacy caches after the timeout', async (_n, container) => {
      vi.useFakeTimers();
      const del = vi.fn().mockResolvedValue(true);
      const done = vi.fn();
      void retireLegacyServiceWorker(container as never, { delete: del }).then(done);
      await vi.advanceTimersByTimeAsync(LEGACY_SW_STEP_TIMEOUT_MS - 1);
      expect(del).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(2);
      expect(del.mock.calls.map((c) => c[0]).sort()).toEqual([...LEGACY_SW_CACHE_NAMES].sort());
      await vi.advanceTimersByTimeAsync(LEGACY_SW_STEP_TIMEOUT_MS);
      expect(done).toHaveBeenCalledTimes(1);
    });

    it('a delete that never settles does not keep retire pending past the timeout', async () => {
      vi.useFakeTimers();
      const done = vi.fn();
      void retireLegacyServiceWorker(null, { delete: never as never }).then(done);
      await vi.advanceTimersByTimeAsync(LEGACY_SW_STEP_TIMEOUT_MS + 1);
      expect(done).toHaveBeenCalledTimes(1);
    });
  });
});
