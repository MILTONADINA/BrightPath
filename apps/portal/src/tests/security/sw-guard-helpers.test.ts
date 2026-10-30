/**
 * INV-SEC-047 scanner regression probes: every evasion found by an earlier review
 * round, plus the structural fail-closed cases. These must stay red-on-regression.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { callsAtStartup, findCacheApiTextUse, findCacheApiUse, firstImportIsSideEffect, loadsOnlyModuleEntry } from './sw-guard-scan';
import { findAppHtmlUse, findAppSourceCacheUse, isScannedAppFile } from './sw-guard-src';
import { API_PROBES, FOREIGN_ASSET_URLS, compileMatcher, compileRegexText, extractPwaConfig, matchedApiProbes } from './sw-guard-config';

const viteSource = readFileSync(path.resolve(__dirname, '../../../vite.config.ts'), 'utf8');
const pwa = (workbox: string, extra = '') => `VitePWA({ registerType: "prompt", workbox: { ${workbox} }${extra} })`;
/** The reviewed urlPattern, read from the AST (not a regex over source text). */
const REAL_MATCHER = extractPwaConfig(viteSource).matcherSources[0];
if (!REAL_MATCHER) throw new Error('pinned urlPattern matcher not found in vite.config.ts');
/** The real config with only the runtimeCaching urlPattern replaced (everything else stays valid). */
const withMatcher = (text: string) => viteSource.replace(REAL_MATCHER, () => text);
/** The real matcher source with one exact snippet replaced. */
function mutateMatcher(from: string, to: string): string {
  if (!REAL_MATCHER.includes(from)) throw new Error(`snippet not in matcher: ${from}`);
  return REAL_MATCHER.replace(from, () => to);
}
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
    expect(findCacheApiTextUse('<button onclick="location.reload()">retry</button>')).toBe(false);
    for (const x of [
      '<img src=x onerror="navigator.serviceWorker.register(\'/w.js\')">',
      '<img/onerror=\'self[k]()\'/src=x>',
      '<a href="javascript:window[k]()">x</a>',
      '<a href=" java\tscript:caches.open(1)">x</a>',
      '<a href="&#106;avascript:1">x</a>',
      '<img src=x onerror="&#99;aches.open(1)">',
      '<iframe srcdoc="<p>x</p>"></iframe>',
      '<body onload="a>b; caches.open(1)">',
    ]) expect(findCacheApiTextUse(x), x).toBe(true);
  });
});

describe('application-source cache scan is a positive global-object grammar', () => {
  const FLAGGED: [string, string][] = [
    ['bare caches', 'caches.open("x")'],
    ['self.caches', 'self.caches.open("x")'],
    ['window bracket', "window['caches'].open('x')"],
    ['alias', 'const c = caches;'],
    ['concatenated key (round 5)', "window['ca'+'ches'].open('x')"],
    ['template key (round 5)', 'window[`ca${\'ches\'}`].open(\'x\')'],
    ['computed key variable (round 5)', "const k = 'ca' + 'ches'; window[k].open('x')"],
    ['alias of window then computed key', "const w = window; w[k]"],
    ['alias of globalThis', 'const g = globalThis; g.caches'],
    ['self passed as argument', "Reflect.get(self, k)"],
    ['spread window', 'const o = { ...window };'],
    ['destructure from window', 'const { caches: c } = window;'],
    ['computed destructure from self', "const { ['ca'+'ches']: c } = self;"],
    ['window.self launders the receiver', "window.self[k]"],
    ['window.parent launders the receiver', "window.parent.caches"],
    ['document.defaultView', "document.defaultView.caches"],
    ['iframe contentWindow', "frame.contentWindow.caches"],
    ['constructor reaches Function', "(() => {}).constructor('return caches')()"],
    ['eval', "eval('caches.open(1)')"],
    ['new Function', "new Function('return caches')()"],
    ['string timer', "setTimeout('caches.open(1)', 0)"],
    ['cast then bracket', "(window as object)[k]"],
    ['workbox import', "import { precacheAndRoute } from 'workbox-precaching';"],
    ['dynamic import of workbox (round 5)', "import('workbox-window')"],
    ['export star from workbox (round 5)', "export * from 'workbox-core';"],
    ['require of workbox (round 5)', "require('workbox-core')"],
    ['dynamic import of a computed name', "import(name)"],
    ['dynamic import of a folded workbox name', "const n = 'work' + 'box-core'; import(n)"],
    ['require of a computed name', "require(name)"],
    ['import of the test tree', "import { x } from '@/tests/helpers/x';"],
    ['relative import of the test tree', "import('../tests/setup/a')"],
    ['import.meta.glob of the test tree', "import.meta.glob('../tests/**/*.ts')"],
    ['import.meta.glob of a computed pattern', "import.meta.glob(p)"],
  ];
  it.each(FLAGGED)('flags %s', (_n, src) => {
    expect(findAppSourceCacheUse(src).length).toBeGreaterThan(0);
  });

  it.each([
    ['i18n-style key and prose', "const o = { caches: ['localStorage'] }; // caches"],
    ['typed window access', "const x = (window as { Sentry?: unknown }).Sentry; const y = window.localStorage; window.addEventListener('x', f);"],
    ['typeof and in checks', "if (typeof window !== 'undefined' && 'caches' in window) {}"],
    ['declare global', 'declare global { interface Window { a?: boolean } }'],
    ['type query', 'type T = typeof globalThis.KeyboardEvent;'],
    ['local variable shadows a global name', 'function f(top: number) { return top === 1; }'],
    ['instanceof Function', 'const f = v instanceof Function ? v() : v;'],
    ['dynamic import of a folded constant', "const moduleName = `@${'sentry'}/react`; import(moduleName)"],
    ['literal dynamic import', "import('./lib/x')"],
    ['timer with a function', 'setTimeout(() => 1, 0); setInterval(fn, 1);'],
  ])('allows %s', (_n, src) => {
    expect(findAppSourceCacheUse(src)).toEqual([]);
  });

  it('the legacy purge exemption is one function and reads only delete()', () => {
    const o = { allowCachesIn: 'f', bannedMembers: ['open', 'put', 'keys'] };
    expect(findAppSourceCacheUse('function f() { return typeof caches === "undefined" ? 1 : caches; }', 'x.ts', o)).toEqual([]);
    expect(findAppSourceCacheUse('function g() { return caches; }', 'x.ts', o).length).toBeGreaterThan(0);
    expect(findAppSourceCacheUse('function f() { return caches.open("x"); }', 'x.ts', o).length).toBeGreaterThan(0);
    expect(findAppSourceCacheUse('function f(s) { return s["put"](1); }', 'x.ts', o).length).toBeGreaterThan(0);
  });

  it('every file is scanned whatever its name, except under src/tests/ (round 5)', () => {
    for (const p of ['src/lib/x.test.ts', 'src/foo.spec.tsx', 'src/components/y.test.tsx', 'src/x.mjs', 'src/x.cjs', 'src/x.mts', 'src/x.cts', 'src/x.jsx', 'src/x.js', 'src/x.html', 'index.html', 'src/__tests__/a.ts']) {
      expect(isScannedAppFile(p), p).toBe(true);
    }
    for (const p of ['src/tests/a.test.ts', 'src/tests/helpers/b.ts', 'src/readme.md', 'public/x.js', 'vite.config.ts']) expect(isScannedAppFile(p), p).toBe(false);
    expect(isScannedAppFile('src\\lib\\x.test.ts')).toBe(true);
  });

  it('HTML entries: handlers, javascript: URLs, srcdoc, unlisted scripts and unsafe inline scripts are flagged', () => {
    expect(findAppHtmlUse('<script type="module" src="/src/main.tsx"></script><script src="/load-fonts.js" defer></script><p>x</p>')).toEqual([]);
    for (const h of [
      '<img src=x onerror="window[k]()">',
      '<a href="javascript:caches.open(1)">x</a>',
      '<iframe srcdoc="<script>1</script>"></iframe>',
      '<script src="/other.js"></script>',
      '<script>window["ca"+"ches"].open(1)</script>',
      '<script>var w = window; w.x</script>',
      '<body onload="var w = window">',
    ]) expect(findAppHtmlUse(h).length, h).toBeGreaterThan(0);
  });

  it('entry guards: first-import and the only module script', () => {
    expect(firstImportIsSideEffect('// c\nimport "./r";\nimport a from "a";', './r')).toBe(true);
    expect(firstImportIsSideEffect('import a from "a";\nimport "./r";', './r')).toBe(false);
    expect(firstImportIsSideEffect('import { r } from "./r";', './r')).toBe(false);
    expect(firstImportIsSideEffect('import "./other";', './r')).toBe(false);
    expect(loadsOnlyModuleEntry('<script type="module" async src="/src/main.tsx"></script>', '/src/main.tsx')).toBe(true);
    expect(loadsOnlyModuleEntry('<script type="module" src="/src/other.tsx"></script>', '/src/main.tsx')).toBe(false);
    expect(loadsOnlyModuleEntry('<script type="module" src="/src/main.tsx"></script><script type="module" src="/src/x.tsx"></script>', '/src/main.tsx')).toBe(false);
    expect(loadsOnlyModuleEntry('<script src="/src/main.tsx"></script>', '/src/main.tsx')).toBe(false);
  });
});

describe('VitePWA config scan fails closed', () => {
  it('the production config is clean and its rule matches no private-route probe', () => {
    const c = extractPwaConfig(viteSource);
    expect(c.problems).toEqual([]);
    c.matchers.forEach((m) => expect(matchedApiProbes(m)).toEqual([]));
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

  const LEAKS: [string, string][] = [
    ['alternation leak', mutateMatcher('woff2?)$/', 'woff2?)$|\\/api\\//')],
    ['alternation of graphql (round 5)', mutateMatcher('woff2?)$/', 'woff2?)$|\\/graphql/')],
    ['alternation of signed paths (round 5)', mutateMatcher('woff2?)$/', 'woff2?)$|\\/sign\\//')],
    ['alternation of /me (round 5)', mutateMatcher('woff2?)$/', 'woff2?)$|\\/me$/')],
    ['alternation of extension', mutateMatcher('woff2?)$/', 'woff2?)$|\\.xml$/')],
    ['alternation of rest', mutateMatcher('woff2?)$/', 'woff2?)$|^\\/rest/')],
    ['unanchored path', mutateMatcher('/^\\/assets', '/\\/assets')],
    ['dropped origin check (round 5)', mutateMatcher('sameOrigin && ', '')],
    ['origin check replaced by true', mutateMatcher('sameOrigin && ', 'true && ')],
    ['broad catch-all', '({ sameOrigin, url }) => sameOrigin'],
  ];
  it.each(LEAKS)('the pinned matcher rejects the %s', (_n, text) => {
    expect(extractPwaConfig(withMatcher(text)).problems.length).toBeGreaterThan(0);
  });

  it('the probes themselves match what they claim (nothing vacuous)', () => {
    expect(API_PROBES).toEqual(expect.arrayContaining([
      '/api', 'https://x.test/api/v1/assets/a.png', '/api/assets/x.js', '/API/v2/x.xml?token=x',
      'https://api.x.test/rest/x/assets/x.js', '/storage/students',
    ]));
  });

  it('and the probes themselves catch the leaky matchers (so the pin is not the only defence)', () => {
    const leaks = LEAKS.filter(([n]) => ['alternation leak', 'alternation of extension', 'alternation of rest', 'broad catch-all'].includes(n));
    for (const [n, text] of leaks) expect(matchedApiProbes(compileMatcher(text)).length, n).toBeGreaterThan(0);
    for (const [n, text] of LEAKS.filter(([k]) => k.startsWith('dropped') || k.startsWith('origin'))) {
      expect(FOREIGN_ASSET_URLS.some((u) => compileMatcher(text)(u)), n).toBe(true);
    }
  });

  it('the real matcher rejects every foreign-origin asset URL and accepts same-origin ones', () => {
    const m = compileMatcher(REAL_MATCHER);
    for (const u of FOREIGN_ASSET_URLS) expect(m(u), u).toBe(false);
    for (const u of ['/assets/js/a-1.js', 'https://x.test/assets/css/a.css', 'https://x.test/assets/img/a.png']) expect(m(u), u).toBe(true);
    for (const u of ['/api/x', '/assets/x.json', '/assets/', '/assetsx/a.js', '/x/assets/a.js', '/assets/a.js.map']) expect(m(u), u).toBe(false);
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
    ['workbox import', mutate("import path from \"path\";", "import path from \"path\";\nimport * as wb from \"workbox-build\";")],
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
      { urlPattern: ${REAL_MATCHER}, handler: 'x', options: { expiration: { a: 1 }, cacheableResponse: { statuses: [0, 200] } } },
      { urlPattern: ({ sameOrigin }) => sameOrigin, handler: 'NetworkFirst' },
    ], navigateFallbackDenylist: []`));
    expect(c.matchers.length).toBe(1);
    expect(c.problems.some((p) => p.includes('pinned same-origin asset matcher'))).toBe(true);
  });
});

describe('vite.config.ts whole-file grammar fails closed (round 5)', () => {
  const IMPORT_FS = 'import { readFileSync } from "node:fs";';
  const HOOK_ANCHOR = "name: 'security-headers',";
  const TOP_ANCHOR = '  return {\n    server: {';
  it('the production config has no grammar problem', () => {
    expect(extractPwaConfig(viteSource).problems).toEqual([]);
  });

  it.each([
    ['publicDir pointing elsewhere', mutate(TOP_ANCHOR, "  return {\n    publicDir: '../other',\n    server: {")],
    ['build.copyPublicDir', mutate('sourcemap: false,', 'sourcemap: false, copyPublicDir: true,')],
    ['build.outDir', mutate('sourcemap: false,', "sourcemap: false, outDir: '../x',")],
    ['rollup input', mutate('preserveEntrySignatures: "strict",', 'preserveEntrySignatures: "strict", input: { sw: "x.ts" },')],
    ['rollup plugins', mutate('preserveEntrySignatures: "strict",', 'preserveEntrySignatures: "strict", plugins: [p],')],
    ['top-level define', mutate(TOP_ANCHOR, '  return {\n    define: { a: 1 },\n    server: {')],
    ['vite-plugin-static-copy', mutate(IMPORT_FS, `${IMPORT_FS}\nimport { viteStaticCopy } from "vite-plugin-static-copy";`)],
    ['any other plugin import', mutate(IMPORT_FS, `${IMPORT_FS}\nimport other from "some-plugin";`)],
    ['side-effect import', mutate(IMPORT_FS, `${IMPORT_FS}\nimport "x";`)],
    ['fs renameSync', mutate(IMPORT_FS, 'import { readFileSync, renameSync } from "node:fs";')],
    ['fs cp', mutate(IMPORT_FS, 'import { readFileSync, cp } from "node:fs";')],
    ['fs symlinkSync', mutate(IMPORT_FS, 'import { readFileSync, symlinkSync } from "node:fs";')],
    ['fs-extra outputFileSync', mutate(IMPORT_FS, `${IMPORT_FS}\nimport { outputFileSync } from "fs-extra";`)],
    ['whole fs module', mutate(IMPORT_FS, 'import fs from "fs";')],
    ['namespace fs', mutate(IMPORT_FS, 'import * as fs from "node:fs";')],
    ['fs.promises by require', mutate('const addSecurityHeaders', "const w = require('fs');\nconst addSecurityHeaders")],
    ['global access', mutate('const addSecurityHeaders', "const w = globalThis;\nconst addSecurityHeaders")],
    ['process binding', mutate('const addSecurityHeaders', "const w = process.binding('fs');\nconst addSecurityHeaders")],
    ['eval', mutate('const addSecurityHeaders', "const w = eval('1');\nconst addSecurityHeaders")],
    ['Function constructor', mutate('const addSecurityHeaders', "const w = new Function('return 1');\nconst addSecurityHeaders")],
    ['dynamic import', mutate('const addSecurityHeaders', "const w = import('fs');\nconst addSecurityHeaders")],
    ['this with computed emit name', mutate('configureServer(server) {', 'configureServer(server) { this["emit" + "File"](); ')],
    ['computed access on a local', mutate('configureServer(server) {', 'configureServer(server) { const k = "x"; server[k](); ')],
    ['inline plugin writeBundle', mutate(HOOK_ANCHOR, `${HOOK_ANCHOR}\n      writeBundle() {},`)],
    ['inline plugin generateBundle', mutate(HOOK_ANCHOR, `${HOOK_ANCHOR}\n      generateBundle() {},`)],
    ['inline plugin buildEnd', mutate(HOOK_ANCHOR, `${HOOK_ANCHOR}\n      buildEnd() {},`)],
    ['inline plugin by arrow property', mutate(HOOK_ANCHOR, `${HOOK_ANCHOR}\n      closeBundle: () => {},`)],
    ['plugin identifier', mutate('    // Security headers for local dev', '    someOtherPlugin,\n    // Security headers for local dev')],
    ['plugin spread', mutate('    // Security headers for local dev', '    ...more,\n    // Security headers for local dev')],
    ['unknown plugin call', mutate('    // Security headers for local dev', '    copyPlugin(),\n    // Security headers for local dev')],
    ['plugins not an array literal', mutate('plugins: [', 'plugins: [].concat([')],
  ])('rejects %s', (_n, src) => {
    expect(extractPwaConfig(src).problems.length).toBeGreaterThan(0);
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
    ['top-level await after import (round 5: the entry module has no other work)', `${imp}await 1;\nvoid f();`, false],
  ])('%s', (_n, src, expected) => {
    expect(callsAtStartup(src, 'f', './m')).toBe(expected);
  });
});
