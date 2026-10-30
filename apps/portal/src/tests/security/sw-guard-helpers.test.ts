/**
 * INV-SEC-047 scanner regression probes: every evasion found by an earlier review
 * round, plus the structural fail-closed cases. These must stay red-on-regression.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { callsAtStartup, findCacheApiTextUse, findCacheApiUse } from './sw-guard-scan';
import { API_PROBES, extractPwaConfig, matchedApiProbes } from './sw-guard-config';

const viteSource = readFileSync(path.resolve(__dirname, '../../../vite.config.ts'), 'utf8');
const pwa = (workbox: string, extra = '') => `VitePWA({ registerType: "prompt", workbox: { ${workbox} }${extra} })`;
const rc = (lit: string) => pwa(`runtimeCaching: [{ urlPattern: ${lit}, handler: 'CacheFirst' }], navigateFallbackDenylist: [/^\\/api/]`);

describe('Cache API script scan fails closed', () => {
  it('regex literal containing // does not hide caches.open', () => {
    expect(findCacheApiUse('const u=/https?:\\/\\//; caches.open("x");').length).toBeGreaterThan(0);
  });

  it.each([
    ['alias put', 'const c = x; c.put(r);'],
    ['alias add', 'const c = x; c.add("/api/x");'],
    ['bracket open', "caches['open']('x')"],
    ['destructured', 'const {open} = caches;'],
    ['optional chain', 'caches?.open("x")'],
    ['self member', 'self.caches.match(r)'],
    ['bracket on self', "self['caches'].open('x')"],
    ['alias of caches', 'const k = caches; k.open("x")'],
    ['concatenated name', 'self["ca"+"ches"].open("x")'],
    ['template name', 'self[`ca${"ches"}`].open("x")'],
    ['variable name', 'const n = "caches"; self[n].open("x")'],
    ['string only', 'Object.getOwnPropertyDescriptor(self, "caches")'],
    ['eval', 'eval("caches.open(1)")'],
    ['new Function', 'new Function("return caches")()'],
    ['dynamic import', 'import("./w.js")'],
    ['Reflect', 'Reflect.get(self, "x")'],
    ['workbox route', 'registerRoute(a, b)'],
    ['importScripts', "importScripts('workbox.js')"],
    ['spawn worker', "new Worker('/w.js')"],
    ['register', "navigator.serviceWorker.register('/w.js')"],
  ])('flags %s', (_n, src) => {
    expect(findCacheApiUse(src).length).toBeGreaterThan(0);
  });

  it('the allowed cleanup shape and comments pass', () => {
    const ok = `// caches.open(x)\n/* cache.put */ if (window.caches) { caches.keys().then(k => k.forEach(n => caches.delete(n))); }`;
    expect(findCacheApiUse(ok)).toEqual([]);
  });

  it('text files and inline html scripts are flagged', () => {
    expect(findCacheApiTextUse('<script>caches.open("x")</script>')).toBe(true);
    expect(findCacheApiTextUse('<script>self["ca"+"ches"].open(1)</script>')).toBe(true);
    expect(findCacheApiTextUse('<script>var s=self; s[k]()</script>')).toBe(true);
    expect(findCacheApiTextUse('<script src="/w.js"></script>')).toBe(true);
    expect(findCacheApiTextUse('x.add("/api/x")')).toBe(true);
    expect(findCacheApiTextUse('<p>offline, cached reports</p>')).toBe(false);
  });
});

describe('VitePWA config scan fails closed', () => {
  it('the production config is clean and its rule matches no private-route probe', () => {
    const c = extractPwaConfig(viteSource);
    expect(c.problems).toEqual([]);
    c.patterns.forEach((re) => expect(matchedApiProbes(re)).toEqual([]));
  });

  it.each([
    ['file extension', '/\\.(?:json|csv|pdf)$/'],
    ['auth path', '/\\/api\\/v1\\/auth\\/me/'],
    ['bare api', '/\\/api/'],
    ['class with slash', '/[/]api/'],
    ['v2 path', '/\\/api\\/v2\\/reports/'],
    ['uppercase', '/\\/API\\//i'],
    ['uppercase no flag', '/\\/API\\//'],
    ['old assets rule (round 3)', '/\\/assets\\/.*\\.(?:css|js|png|svg|ico|woff2?)$/'],
    ['deep assets', '/\\/assets\\/[^/]+$/'],
    ['xml', '/\\.xml$/'],
    ['query string', '/\\?token=/'],
    ['api host', '/^https:\\/\\/api\\./'],
    ['rest route', '/\\/rest\\/v1\\//'],
    ['storage signed', '/\\/storage\\/v1\\/object\\/sign\\//'],
  ])('rejects the %s pattern (unanchored, so not on the allowlist)', (_n, lit) => {
    const { problems } = extractPwaConfig(rc(lit));
    expect(problems.length).toBeGreaterThan(0);
  });

  it.each([
    ['alternation leak', '/^https?:\\/\\/[^/]+\\/assets\\/|\\/api\\//'],
    ['alternation of assets', '/^https?:\\/\\/[^/]+\\/assets\\/|\\/assets\\/[^/]+$/'],
    ['alternation of extension', '/^https?:\\/\\/[^/]+\\/assets\\/|\\.xml$/'],
    ['alternation of rest', '/^https?:\\/\\/[^/]+\\/assets\\/|^https:\\/\\/x\\.test\\/rest/'],
  ])('probes still catch an anchored-but-leaky pattern: %s', (_n, lit) => {
    const { patterns, problems } = extractPwaConfig(rc(lit));
    expect(problems).toEqual([]);
    expect(matchedApiProbes(patterns[0]).length).toBeGreaterThan(0);
  });

  it('the probes themselves match what they claim (nothing vacuous)', () => {
    expect(API_PROBES).toEqual(expect.arrayContaining([
      '/api', 'https://x.test/api/v1/assets/a.png', '/api/assets/x.js', '/API/v2/x.xml?token=x',
      'https://api.x.test/rest/x/assets/x.js', '/storage/students',
    ]));
  });

  it('a safe root-anchored assets rule passes', () => {
    const { patterns } = extractPwaConfig(rc('/^https?:\\/\\/[^/]+\\/assets\\/[^?#]*\\.js$/'));
    expect(matchedApiProbes(patterns[0])).toEqual([]);
  });

  it.each([
    ['additionalManifestEntries', pwa('additionalManifestEntries: [{url:"/api/me"}], runtimeCaching: [], navigateFallbackDenylist: []')],
    ['globPatterns key via spread', pwa('...extra, runtimeCaching: [], navigateFallbackDenylist: []')],
    ['injectManifest strategy', pwa('runtimeCaching: [], navigateFallbackDenylist: []', ', strategies: "injectManifest", srcDir: "src", filename: "sw.ts"')],
    ['importScripts option', pwa('importScripts: ["x.js"], runtimeCaching: [], navigateFallbackDenylist: []')],
    ['swSrc', pwa('swSrc: "x.js", runtimeCaching: [], navigateFallbackDenylist: []')],
    ['computed key', pwa('["runtime"+"Caching"]: [], runtimeCaching: [], navigateFallbackDenylist: []')],
    ['quoted extra key', pwa('"additionalManifestEntries": [], runtimeCaching: [], navigateFallbackDenylist: []')],
    ['shorthand runtimeCaching', pwa('runtimeCaching, navigateFallbackDenylist: []')],
    ['non-literal urlPattern', pwa("runtimeCaching: [{ urlPattern: new RegExp('x'), handler: 'CacheFirst' }], navigateFallbackDenylist: []")],
    ['function urlPattern', pwa("runtimeCaching: [{ urlPattern: ({url}) => true, handler: 'CacheFirst' }], navigateFallbackDenylist: []")],
    ['spread rule', pwa('runtimeCaching: [rule], navigateFallbackDenylist: []')],
    ['rule plugins', pwa("runtimeCaching: [{ urlPattern: /^x/, handler: 'CacheFirst', options: { plugins: [p] } }], navigateFallbackDenylist: []")],
    ['rule method key', pwa("runtimeCaching: [{ urlPattern: /^x/, handler: 'CacheFirst', method: 'POST' }], navigateFallbackDenylist: []")],
    ['non-literal denylist', pwa('runtimeCaching: [], navigateFallbackDenylist: denyList')],
    ['missing denylist', pwa('runtimeCaching: []')],
    ['missing runtimeCaching', pwa('navigateFallbackDenylist: []')],
    ['extra top-level option', 'VitePWA({ workbox: { runtimeCaching: [], navigateFallbackDenylist: [] }, includeAssets: ["api/**"] })'],
    ['unknown manifest transform', pwa('manifestTransforms: [add], runtimeCaching: [], navigateFallbackDenylist: []')],
    ['two VitePWA calls', `${rc('/^x/')}; ${rc('/^y/')}`],
    ['no VitePWA call', 'x({})'],
  ])('reports a problem for %s', (_n, src) => {
    expect(extractPwaConfig(src).problems.length).toBeGreaterThan(0);
  });

  it('the denylist is read from the AST, even when an entry contains ]', () => {
    const c = extractPwaConfig(pwa("runtimeCaching: [], navigateFallbackDenylist: [/^\\/[a]/, /^\\/api/, /^\\/rest/]"));
    expect(c.denylist).toEqual(['/^\\/[a]/', '/^\\/api/', '/^\\/rest/']);
  });

  it('a multi-line nested array does not truncate the scan', () => {
    const c = extractPwaConfig(pwa(`runtimeCaching: [
      { urlPattern: /^\\/a\\//, handler: 'x', options: { expiration: { a: 1 }, cacheableResponse: { statuses: [0, 200] } } },
      { urlPattern: /\\/api\\//, handler: 'NetworkFirst' },
    ], navigateFallbackDenylist: []`));
    expect(c.patterns.length).toBe(2);
    expect(c.patterns.some((re) => matchedApiProbes(re).length > 0)).toBe(true);
  });
});

describe('start-up call detection fails closed', () => {
  const imp = `import { f } from './m';\n`;
  it.each([
    ['plain void call', `${imp}void f();`, true],
    ['awaited call', `${imp}await f();`, true],
    ['dead branch', `${imp}if (false) {\n  void f();\n}`, false],
    ['aliased import', `import { f as g } from './m';\nvoid f();`, false],
    ['nested call', `${imp}function h() { f(); }`, false],
    ['commented call', `${imp}// f();`, false],
    ['no import', 'void f();', false],
    ['wrong module', `import { f } from './other';\nvoid f();`, false],
    ['type-only import', `import type { f } from './m';\nvoid f();`, false],
    ['type-only specifier', `import { type f } from './m';\nvoid f();`, false],
    ['after top-level throw', `${imp}throw new Error('x');\nvoid f();`, false],
    ['after top-level return', `${imp}return;\nvoid f();`, false],
    ['after infinite loop', `${imp}while (true) {}\nvoid f();`, false],
    ['shadowing const', `${imp}const f = () => 0;\nvoid f();`, false],
    ['shadowing function', `${imp}function f() {}\nvoid f();`, false],
    ['destructured rebinding', `${imp}const { f } = o;\nvoid f();`, false],
    ['reassignment', `${imp}f = () => 0;\nvoid f();`, false],
    ['namespace import', `import * as f from './m';\nvoid f();`, false],
  ])('%s', (_n, src, expected) => {
    expect(callsAtStartup(src, 'f', './m')).toBe(expected);
  });
});
