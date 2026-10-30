/**
 * INV-SEC-047: no portal service worker may cache an /api/ response.
 */
import { describe, it, expect, vi } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  LEGACY_SW_CACHE_NAMES,
  purgeLegacyServiceWorkerCaches,
  unregisterLegacyServiceWorkers,
} from '@/lib/legacy-sw-cache-purge';
import {
  callsAtStartup,
  extractRuntimeCaching,
  findCacheApiTextUse,
  findCacheApiUse,
  matchedApiProbes,
} from './sw-guard-scan';

const portalRoot = path.resolve(__dirname, '../../..');
const publicDir = path.join(portalRoot, 'public');
const mainSource = readFileSync(path.join(portalRoot, 'src/main.tsx'), 'utf8');
const viteSource = readFileSync(path.join(portalRoot, 'vite.config.ts'), 'utf8');

const BINARY_EXT = /\.(?:png|jpe?g|gif|webp|ico|woff2?|ttf|otf|eot|pdf|mp[34]|webm|zip|gz|wasm)$/i;
const SCRIPT_EXT = /\.(?:[cm]?js|jsx|ts|tsx)$/i;
/** Only sw-cleanup.js (which merely deletes caches) may look like a worker. */
const WORKER_NAME = /(?:^|[\\/])(?:sw|service-?worker|workbox)[^\\/]*\.[cm]?js$/i;

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}

describe('INV-SEC-047 portal service workers never cache /api/', () => {
  const files = listFiles(publicDir);
  const textFiles = files.filter((f) => !BINARY_EXT.test(f));

  it('the legacy public/service-worker.js does not exist', () => {
    expect(existsSync(path.join(publicDir, 'service-worker.js'))).toBe(false);
  });

  it('no worker-named script ships under public/ (only the sw-cleanup.js deleter)', () => {
    const workers = files
      .map((f) => path.relative(publicDir, f))
      .filter((f) => WORKER_NAME.test(f) && f !== 'sw-cleanup.js');
    expect(workers).toEqual([]);
  });

  it('scans at least one text file under public/', () => {
    expect(textFiles.length).toBeGreaterThan(0);
  });

  it('no text file under public/ references an /api/ path', () => {
    const offenders = textFiles
      .filter((f) => /\/api\b/.test(readFileSync(f, 'utf8')))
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

  it('no runtimeCaching urlPattern in vite.config.ts can match an /api/ URL', () => {
    const { patterns, problems } = extractRuntimeCaching(viteSource);
    expect(problems).toEqual([]);
    expect(patterns.length).toBeGreaterThan(0);
    for (const re of patterns) {
      expect(matchedApiProbes(re), `${re} matches /api/ URLs`).toEqual([]);
    }
  });

  it('navigateFallbackDenylist keeps /api, /rest and /functions', () => {
    const m = /navigateFallbackDenylist:\s*\[([^\]]*)\]/.exec(viteSource);
    expect(m).not.toBeNull();
    expect(m?.[1]).toContain('/^\\/api/');
    expect(m?.[1]).toContain('/^\\/rest/');
    expect(m?.[1]).toContain('/^\\/functions/');
  });

  it('purges exactly the historic legacy cache names', async () => {
    expect([...LEGACY_SW_CACHE_NAMES]).toEqual(['brightpath-v1', 'brightpath-runtime']);
    const del = vi.fn().mockResolvedValue(true);
    await purgeLegacyServiceWorkerCaches({ delete: del });
    expect(del.mock.calls.map((c) => c[0])).toEqual(['brightpath-v1', 'brightpath-runtime']);
  });

  it('unregisters a legacy /service-worker.js registration but leaves /sw.js alone', async () => {
    const legacy = { active: { scriptURL: 'https://x.test/service-worker.js' }, unregister: vi.fn().mockResolvedValue(true) };
    const waiting = { waiting: { scriptURL: '/service-worker.js' }, unregister: vi.fn().mockResolvedValue(true) };
    const current = { active: { scriptURL: 'https://x.test/sw.js' }, unregister: vi.fn().mockResolvedValue(true) };
    await unregisterLegacyServiceWorkers({ getRegistrations: async () => [legacy, waiting, current] });
    expect(legacy.unregister).toHaveBeenCalledTimes(1);
    expect(waiting.unregister).toHaveBeenCalledTimes(1);
    expect(current.unregister).not.toHaveBeenCalled();
  });

  it('main.tsx calls both legacy retirements unconditionally at start-up', () => {
    const mod = './lib/legacy-sw-cache-purge';
    expect(callsAtStartup(mainSource, 'purgeLegacyServiceWorkerCaches', mod)).toBe(true);
    expect(callsAtStartup(mainSource, 'unregisterLegacyServiceWorkers', mod)).toBe(true);
  });
});

describe('INV-SEC-047 guard helpers catch the known evasions', () => {
  it('Cache API: regex literal containing // does not hide caches.open', () => {
    expect(findCacheApiUse('const u=/https?:\\/\\//; caches.open("x");').length).toBeGreaterThan(0);
  });

  it.each([
    ['alias put', 'const c = x; c.put(r);'],
    ['bracket open', "caches['open']('x')"],
    ['destructured', 'const {open} = caches;'],
    ['optional chain', 'caches?.open("x")'],
    ['self member', 'self.caches.match(r)'],
    ['bracket on self', "self['caches'].open('x')"],
    ['alias of caches', 'const k = caches; k.open("x")'],
    ['workbox route', 'registerRoute(a, b)'],
    ['importScripts', "importScripts('workbox.js')"],
  ])('Cache API: flags %s', (_n, src) => {
    expect(findCacheApiUse(src).length).toBeGreaterThan(0);
  });

  it('Cache API: the allowed cleanup shape and comments pass', () => {
    const ok = `// caches.open(x)\n/* cache.put */ if (window.caches) { caches.keys().then(k => k.forEach(n => caches.delete(n))); }`;
    expect(findCacheApiUse(ok)).toEqual([]);
  });

  it('runtimeCaching: a multi-line nested array does not truncate the scan', () => {
    const src = `x({ runtimeCaching: [
      { urlPattern: /\\/a\\//, plugins: [
        { a: 1 },
      ] },
      { urlPattern: /\\/api\\//, handler: 'NetworkFirst' },
    ] })`;
    const { patterns } = extractRuntimeCaching(src);
    expect(patterns.length).toBe(2);
    expect(patterns.some((re) => matchedApiProbes(re).length > 0)).toBe(true);
  });

  it.each([
    ['file extension', '/\\.(?:json|csv|pdf)$/'],
    ['auth path', '/\\/api\\/v1\\/auth\\/me/'],
    ['bare api', '/\\/api/'],
  ])('runtimeCaching: probes match %s patterns', (_n, lit) => {
    const { patterns } = extractRuntimeCaching(`x({ runtimeCaching: [{ urlPattern: ${lit} }] })`);
    expect(matchedApiProbes(patterns[0]).length).toBeGreaterThan(0);
  });

  it('runtimeCaching: quoted keys, class with slash, 2nd block and non-literals are handled', () => {
    const src = `a({ "runtimeCaching": [{ "urlPattern": /[/]api/ }] }); b({ runtimeCaching: [{ urlPattern: /\\/ok/ }, { urlPattern: new RegExp('x') }, rule] })`;
    const { patterns, problems } = extractRuntimeCaching(src);
    expect(patterns.length).toBe(2);
    expect(matchedApiProbes(patterns[0]).length).toBeGreaterThan(0);
    expect(problems.length).toBe(2);
  });

  it('runtimeCaching: a missing block is a problem', () => {
    expect(extractRuntimeCaching('x({})').problems.length).toBeGreaterThan(0);
  });

  it('start-up call: dead code, aliases and nested calls do not count', () => {
    const imp = `import { f } from './m';\n`;
    expect(callsAtStartup(`${imp}void f();`, 'f', './m')).toBe(true);
    expect(callsAtStartup(`${imp}if (false) {\n  void f();\n}`, 'f', './m')).toBe(false);
    expect(callsAtStartup(`import { f as g } from './m';\nvoid f();`, 'f', './m')).toBe(false);
    expect(callsAtStartup(`${imp}function h() { f(); }`, 'f', './m')).toBe(false);
    expect(callsAtStartup(`${imp}// f();`, 'f', './m')).toBe(false);
    expect(callsAtStartup(`void f();`, 'f', './m')).toBe(false);
  });

  it('text files: html with an inline caches call is flagged', () => {
    expect(findCacheApiTextUse('<script>caches.open("x")</script>')).toBe(true);
    expect(findCacheApiTextUse('<p>offline</p>')).toBe(false);
  });
});
