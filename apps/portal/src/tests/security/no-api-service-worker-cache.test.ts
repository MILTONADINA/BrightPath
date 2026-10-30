/**
 * INV-SEC-047: no portal service worker may cache an /api/ response.
 * Repo-level checks; the scanner's own regression probes are in sw-guard-helpers.test.ts.
 */
import { describe, it, expect, vi } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  LEGACY_SW_CACHE_NAMES,
  purgeLegacyServiceWorkerCaches,
  unregisterLegacyServiceWorkers,
} from '@/lib/legacy-sw-cache-purge';
import { callsAtStartup, findCacheApiTextUse, findCacheApiUse } from './sw-guard-scan';
import { extractPwaConfig, matchedApiProbes } from './sw-guard-config';

const portalRoot = path.resolve(__dirname, '../../..');
const publicDir = path.join(portalRoot, 'public');
const mainSource = readFileSync(path.join(portalRoot, 'src/main.tsx'), 'utf8');
const viteSource = readFileSync(path.join(portalRoot, 'vite.config.ts'), 'utf8');

const BINARY_EXT = /\.(?:png|jpe?g|gif|webp|ico|woff2?|ttf|otf|eot|pdf|mp[34]|webm|zip|gz|wasm)$/i;
const SCRIPT_EXT = /\.(?:[cm]?js|jsx|ts|tsx)$/i;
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

  const cfg = extractPwaConfig(viteSource);

  it('the VitePWA config is built only from the allowlisted grammar', () => {
    expect(cfg.problems).toEqual([]);
    expect(cfg.patterns.length).toBeGreaterThan(0);
  });

  it('no runtimeCaching urlPattern can match a private-route URL', () => {
    for (const re of cfg.patterns) {
      expect(matchedApiProbes(re), `${re} matches private-route URLs`).toEqual([]);
    }
  });

  it('the production asset rule still matches real root assets', () => {
    expect(cfg.patterns.some((re) => re.test('https://x.test/assets/js/index-abc.js'))).toBe(true);
    expect(cfg.patterns.some((re) => re.test('https://x.test/assets/css/index-abc.css'))).toBe(true);
  });

  it('no precache glob names an api path', () => {
    expect(cfg.globs.filter((g) => /api/i.test(g))).toEqual([]);
  });

  it('navigateFallbackDenylist keeps /api, /rest and /functions', () => {
    expect(cfg.denylist).toEqual(expect.arrayContaining(['/^\\/api/', '/^\\/rest/', '/^\\/functions/']));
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
      await expect(unregisterLegacyServiceWorkers(undefined)).resolves.toBeUndefined();
    });
  });

  it('main.tsx calls both legacy retirements unconditionally at start-up', () => {
    const mod = './lib/legacy-sw-cache-purge';
    expect(callsAtStartup(mainSource, 'purgeLegacyServiceWorkerCaches', mod)).toBe(true);
    expect(callsAtStartup(mainSource, 'unregisterLegacyServiceWorkers', mod)).toBe(true);
  });
});
