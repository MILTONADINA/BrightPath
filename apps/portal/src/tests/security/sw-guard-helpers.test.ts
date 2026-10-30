/**
 * INV-SEC-047 scanner regression probes: every evasion found by an earlier review
 * round, plus the structural fail-closed cases. These must stay red-on-regression.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { callsAtStartup, findCacheApiTextUse, findCacheApiUse, findCachesGlobalUse } from './sw-guard-scan';
import { API_PROBES, compileRegexText, extractPwaConfig, matchedApiProbes } from './sw-guard-config';

const viteSource = readFileSync(path.resolve(__dirname, '../../../vite.config.ts'), 'utf8');
const pwa = (workbox: string, extra = '') => `VitePWA({ registerType: "prompt", workbox: { ${workbox} }${extra} })`;
/** The real config with only the runtimeCaching urlPattern replaced (everything else stays valid). */
const REAL_PATTERN = extractPwaConfigPatternText();
function extractPwaConfigPatternText(): string {
  const m = /urlPattern:\s*(\/.*\/[a-z]*),/.exec(viteSource);
  if (!m) throw new Error('urlPattern literal not found in vite.config.ts');
  return m[1];
}
const withPattern = (lit: string) => viteSource.replace(REAL_PATTERN, () => lit);
/** The real config with one exact snippet replaced; fails loudly if the snippet moved. */
function mutate(from: string, to: string): string {
  if (!viteSource.includes(from)) throw new Error(`snippet not in vite.config.ts: ${from}`);
  return viteSource.replace(from, () => to);
}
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
    ['static side-effect import (round 4)', "import '/w.js';"],
    ['static named import (round 4)', "import { a } from '/w.js';"],
    ['export star from (round 4)', "export * from '/w.js';"],
    ['export named from (round 4)', "export { a } from '/w.js';"],
    ['import equals require (round 4)', "import a = require('/w.js');"],
    ['require call (round 4)', "require('/w.js')"],
    ['import.meta (round 4)', 'const u = import.meta.url;'],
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
    expect(findCacheApiTextUse('<svg><script href="/w.js"></script></svg>')).toBe(true);
    expect(findCacheApiTextUse('<svg><script xlink:href="/w.js"/></svg>')).toBe(true);
    expect(findCacheApiTextUse('x.add("/api/x")')).toBe(true);
    expect(findCacheApiTextUse('<p>offline, cached reports</p>')).toBe(false);
  });
});

describe('application-source cache scan fails closed', () => {
  it.each([
    ['bare caches', 'caches.open("x")'],
    ['self.caches', 'self.caches.open("x")'],
    ['window bracket', "window['caches'].open('x')"],
    ['alias', 'const c = caches;'],
    ['workbox import', "import { precacheAndRoute } from 'workbox-precaching';"],
  ])('flags %s', (_n, src) => {
    expect(findCachesGlobalUse(src).length).toBeGreaterThan(0);
  });

  it('leaves an i18n-style `caches:` object key and plain prose alone', () => {
    expect(findCachesGlobalUse("const o = { caches: ['localStorage'] }; // caches")).toEqual([]);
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
    const { patterns, problems } = extractPwaConfig(withPattern(lit));
    expect(problems).toEqual([]);
    expect(matchedApiProbes(patterns[0]).length).toBeGreaterThan(0);
  });

  it('the probes themselves match what they claim (nothing vacuous)', () => {
    expect(API_PROBES).toEqual(expect.arrayContaining([
      '/api', 'https://x.test/api/v1/assets/a.png', '/api/assets/x.js', '/API/v2/x.xml?token=x',
      'https://api.x.test/rest/x/assets/x.js', '/storage/students',
    ]));
  });

  it('a foreign-origin /assets/ URL matches the asset rule by design; no private route does', () => {
    const { patterns } = extractPwaConfig(viteSource);
    expect(patterns.some((re) => re.test('https://api.x.test/assets/x.js'))).toBe(true);
    expect(patterns.some((re) => re.test('https://api.x.test/api/assets/x.js'))).toBe(false);
    expect(patterns.some((re) => re.test('https://api.x.test/rest/v1/assets/x.js'))).toBe(false);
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

  it.each([
    ['manifest transform appends /api/me (round 4)', mutate("manifest: selectCriticalOfflineManifest(entries, path.resolve(__dirname, 'dist')),", "manifest: [...selectCriticalOfflineManifest(entries, path.resolve(__dirname, 'dist')), { url: '/api/me', revision: null }],")],
    ['manifest transform is a different function', mutate("manifest: selectCriticalOfflineManifest(entries, path.resolve(__dirname, 'dist')),", 'manifest: entries,')],
    ['second manifest transform', mutate('manifestTransforms: [', "manifestTransforms: [async (entries) => ({ manifest: [{ url: '/api/me' }], warnings: [] }),")],
    ['navigateFallback /api/me (round 4)', mutate("navigateFallback: '/index.html'", "navigateFallback: '/api/me'")],
    ['globPatterns **/* (round 4)', mutate("'assets/js/*.js',", "'assets/js/*.js', '**/*',")],
    ['glob swapped', mutate("'load-fonts.js',", "'**/*.json',")],
    ['selector pushes onto entries', mutate('const queue: string[] = [];', "const queue: string[] = []; entries.push({ url: '/api/me' } as T);")],
    ['selector returns a new array', mutate('return entries.filter((entry) => {', "return [{ url: '/api/me' } as T].concat(entries).filter((entry) => {")],
    ['devOptions enabled', mutate('devOptions: { enabled: false }', 'devOptions: { enabled: true }')],
    ['registerType autoUpdate', mutate('registerType: "prompt"', 'registerType: "autoUpdate"')],
    ['manifest api value', mutate('start_url: "/"', 'start_url: "/api/me"')],
    ['manifest spread', mutate('display: "standalone",', '...x,')],
    ['plugin emitFile', mutate('const addSecurityHeaders', "const w = { emitFile() {} };\nconst addSecurityHeaders")],
    ['plugin writeBundle', mutate('const addSecurityHeaders', "const w = { writeBundle() {} };\nconst addSecurityHeaders")],
  ])('rejects the %s', (_n, src) => {
    expect(extractPwaConfig(src).problems.length).toBeGreaterThan(0);
  });

  it('the denylist regexes, once compiled, really deny /api/x, /rest/x and /functions/x', () => {
    const res = extractPwaConfig(viteSource).denylist.map(compileRegexText);
    for (const u of ['/api/x', '/rest/x', '/functions/x']) expect(res.some((re) => re.test(u)), u).toBe(true);
    const gutted = extractPwaConfig(mutate('/^\\/api/, ', '/^\\/apix/, ')).denylist.map(compileRegexText);
    expect(gutted.some((re) => re.test('/api/x'))).toBe(false);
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
    ['awaited call (blocks start-up)', `${imp}await f();`, false],
    ['call with arguments', `${imp}void f(1);`, false],
    ['after top-level await (round 4)', `${imp}await new Promise(() => {});\nvoid f();`, false],
    ['after while(1) (round 4)', `${imp}while (1) {}\nvoid f();`, false],
    ['after do-while (round 4)', `${imp}do {} while (true);\nvoid f();`, false],
    ['after labeled for (round 4)', `${imp}a: for (;;) {}\nvoid f();`, false],
    ['after null deref throw (round 4)', `${imp}null.x;\nvoid f();`, false],
    ['after another call', `${imp}g();\nvoid f();`, false],
    ['after an if', `${imp}if (x) { }\nvoid f();`, false],
    ['after try block', `${imp}try { g(); } catch {}\nvoid f();`, false],
    ['after window flag and type decls', `${imp}declare global { interface Window { a?: boolean } }\ninterface I {}\nwindow.a = true;\nvoid f();`, true],
    ['after window assignment of a call', `${imp}window.a = g();\nvoid f();`, false],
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
