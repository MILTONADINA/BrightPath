/**
 * INV-SEC-047 config guard. The VitePWA call in vite.config.ts must be built only
 * from an allowlisted grammar (known keys, literal values). Any key, spread,
 * computed name or value outside it is a problem, so a new way to precache or
 * runtime-cache a URL (additionalManifestEntries, injectManifest, importScripts,
 * a non-literal pattern...) fails closed until a reviewer extends the allowlist.
 */
import ts from 'typescript';
import vm from 'node:vm';
import { parse, sameShape, walk } from './sw-guard-scan';
import { checkViteConfigGrammar } from './sw-guard-vite';

const PWA_KEYS = ['injectRegister', 'registerType', 'devOptions', 'workbox', 'manifest'];
const WORKBOX_KEYS = [
  'maximumFileSizeToCacheInBytes', 'globPatterns', 'manifestTransforms',
  'runtimeCaching', 'navigateFallback', 'navigateFallbackDenylist',
];
const RULE_KEYS = ['urlPattern', 'handler', 'options'];
const OPTION_KEYS = ['cacheName', 'cacheableResponse', 'expiration'];

/**
 * Positive allowlist: the only runtime cache rule is this exact matcher. It is a
 * function (not a regex) so the origin is pinned: workbox passes `sameOrigin`
 * (`url.origin === location.origin`), and the path must start at `/assets/` and
 * end in a static-asset extension. The full text is compared structurally, so a
 * regex alternation or a dropped origin check cannot be appended unnoticed.
 */
export const PINNED_ASSET_MATCHER =
  '({ sameOrigin, url }) => sameOrigin && /^\\/assets\\/[^?#]*\\.(?:css|js|png|svg|ico|woff2?)$/.test(url.pathname)';

export type UrlMatcher = (url: string) => boolean;

/** Evaluates a matcher's source the way workbox calls it: `({ url, sameOrigin })` for a request from `origin`. */
export function compileMatcher(text: string, origin = 'https://x.test'): UrlMatcher {
  const fn = vm.runInNewContext(`(${text})`, Object.create(null), { timeout: 200 }) as (o: { url: URL; sameOrigin: boolean }) => unknown;
  return (u) => {
    const url = new URL(u, origin);
    return !!fn({ url, sameOrigin: url.origin === origin });
  };
}

/** Foreign-origin asset URLs the matcher must reject (round 5: a CacheFirst rule must not store them). */
export const FOREIGN_ASSET_URLS = [
  'https://cdn.example/assets/x.js',
  'https://x.test.evil.example/assets/js/a.js',
  'http://x.test/assets/css/a.css',
  'https://x.test:8443/assets/a.png',
  'https://api.x.test/assets/x.js',
];

/** Pinned values: every key that can name a URL is compared to the exact reviewed value. */
export const PINNED_GLOBS = [
  '**/*.{html,png,svg,ico,woff,woff2}',
  'load-fonts.js',
  'assets/css/index-*.css',
  'assets/js/*.js',
];
export const PINNED_NAVIGATE_FALLBACK = '/index.html';
/** The one reviewed manifest transform; it may only call the filter-only selector. */
export const PINNED_MANIFEST_TRANSFORM = `async (entries) => ({
  manifest: selectCriticalOfflineManifest(entries, path.resolve(__dirname, 'dist')),
  warnings: [],
})`;
const PINNED_SCALARS: Record<string, string> = {
  injectRegister: 'false',
  registerType: '"prompt"',
  devOptions: '{ enabled: false }',
  maximumFileSizeToCacheInBytes: '5 * 1024 * 1024',
};

export interface PwaConfig {
  matchers: UrlMatcher[];
  matcherSources: string[];
  navigateFallback?: string;
  denylist: string[];
  globs: string[];
  cacheNames: string[];
  problems: string[];
}

function strictObject(o: ts.ObjectLiteralExpression, allowed: string[], ctx: string, problems: string[]): Map<string, ts.Expression> {
  const out = new Map<string, ts.Expression>();
  for (const p of o.properties) {
    const key = ts.isPropertyAssignment(p) && (ts.isIdentifier(p.name) || ts.isStringLiteralLike(p.name)) ? p.name.text : undefined;
    if (key === undefined || !allowed.includes(key) || !ts.isPropertyAssignment(p)) {
      problems.push(`${ctx}: property not allowlisted: ${p.getText().slice(0, 60)}`);
      continue;
    }
    out.set(key, p.initializer);
  }
  return out;
}

function literalArray(e: ts.Expression, ctx: string, problems: string[]): ts.Expression[] {
  if (!ts.isArrayLiteralExpression(e)) {
    problems.push(`${ctx}: not an array literal`);
    return [];
  }
  return [...e.elements];
}

/**
 * The pinned transform only calls selectCriticalOfflineManifest, so that function
 * must be incapable of adding a URL: `entries` may only be mapped or filtered and
 * the function must return `entries.filter(...)`, a subset of its input.
 */
function checkSelectorIsFilterOnly(sf: ts.SourceFile, problems: string[]): void {
  const decls: ts.FunctionDeclaration[] = [];
  walk(sf, (n) => {
    if (ts.isFunctionDeclaration(n) && n.name?.text === 'selectCriticalOfflineManifest') decls.push(n);
  });
  if (decls.length !== 1 || !decls[0].body) {
    problems.push('expected exactly one selectCriticalOfflineManifest declaration');
    return;
  }
  const body = decls[0].body;
  walk(body, (n) => {
    if (!ts.isIdentifier(n) || n.text !== 'entries') return;
    const p = n.parent;
    const ok = ts.isPropertyAccessExpression(p) && p.expression === n && ['map', 'filter'].includes(p.name.text);
    if (!ok) problems.push(`selectCriticalOfflineManifest uses entries beyond map/filter: ${p.getText().slice(0, 40)}`);
  });
  const last = body.statements[body.statements.length - 1];
  const ret = last && ts.isReturnStatement(last) ? last.expression : undefined;
  const isFilter = !!ret && ts.isCallExpression(ret) && ts.isPropertyAccessExpression(ret.expression) &&
    ts.isIdentifier(ret.expression.expression) && ret.expression.expression.text === 'entries' && ret.expression.name.text === 'filter';
  if (!isFilter) problems.push('selectCriticalOfflineManifest does not return entries.filter(...)');
}

/** Compiles a regex literal's source text (`/^\\/api/i`) the way the config would. */
export function compileRegexText(text: string): RegExp {
  const end = text.lastIndexOf('/');
  return new RegExp(text.slice(1, end), text.slice(end + 1).replace(/[gy]/g, ''));
}

export function extractPwaConfig(source: string): PwaConfig {
  const sf = parse(source, 'vite.config.ts');
  const r: PwaConfig = { matchers: [], matcherSources: [], denylist: [], globs: [], cacheNames: [], problems: [] };
  const calls: ts.CallExpression[] = [];
  walk(sf, (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'VitePWA') calls.push(n);
    if (ts.isImportDeclaration(n) && ts.isStringLiteral(n.moduleSpecifier) && /workbox/i.test(n.moduleSpecifier.text)) r.problems.push('workbox module import is not scanned');
    if (ts.isIdentifier(n) && (n.text === 'registerRoute' || n.text === 'importScripts')) r.problems.push(`${n.text} is not scanned`);
  });
  r.problems.push(...checkViteConfigGrammar(sf));
  // LB-18 / OWNER-UX-001: the portal ships no service worker, so the VitePWA
  // call is absent and there is no pinned config to check. The whole-file
  // grammar above still rejects vite-plugin-pwa imports and any new plugin call.
  if (calls.length === 0) return r;
  if (calls.length !== 1) {
    r.problems.push(`expected at most one VitePWA call, found ${calls.length}`);
    return r;
  }
  checkSelectorIsFilterOnly(sf, r.problems);
  const arg = calls[0].arguments[0];
  if (!arg || !ts.isObjectLiteralExpression(arg)) {
    r.problems.push('VitePWA argument is not an object literal');
    return r;
  }
  const pwa = strictObject(arg, PWA_KEYS, 'VitePWA', r.problems);
  const wbNode = pwa.get('workbox');
  if (!wbNode || !ts.isObjectLiteralExpression(wbNode)) {
    r.problems.push('workbox is missing or not an object literal');
    return r;
  }
  const wb = strictObject(wbNode, WORKBOX_KEYS, 'workbox', r.problems);
  for (const g of literalArray(wb.get('globPatterns') ?? ts.factory.createArrayLiteralExpression(), 'globPatterns', r.problems)) {
    if (ts.isStringLiteralLike(g)) r.globs.push(g.text);
    else r.problems.push('globPatterns entry is not a string literal');
  }
  for (const t of literalArray(wb.get('manifestTransforms') ?? ts.factory.createArrayLiteralExpression(), 'manifestTransforms', r.problems)) {
    if (!sameShape(t, PINNED_MANIFEST_TRANSFORM)) r.problems.push('manifestTransforms entry is not the pinned selectCriticalOfflineManifest arrow');
  }
  const nf = wb.get('navigateFallback');
  if (nf && ts.isStringLiteralLike(nf)) r.navigateFallback = nf.text;
  if (!nf || !ts.isStringLiteralLike(nf) || nf.text !== PINNED_NAVIGATE_FALLBACK) r.problems.push(`navigateFallback is not the pinned '${PINNED_NAVIGATE_FALLBACK}'`);
  if (JSON.stringify(r.globs) !== JSON.stringify(PINNED_GLOBS)) r.problems.push('globPatterns differ from the pinned list');
  for (const [k, src] of Object.entries(PINNED_SCALARS)) {
    const node = k === 'maximumFileSizeToCacheInBytes' ? wb.get(k) : pwa.get(k);
    if (!node || !sameShape(node, src)) r.problems.push(`${k} is not the pinned value ${src}`);
  }
  const manifest = pwa.get('manifest');
  if (!manifest || !ts.isObjectLiteralExpression(manifest)) r.problems.push('manifest is missing or not an object literal');
  else walk(manifest, (n) => {
    if (ts.isSpreadAssignment(n) || ts.isShorthandPropertyAssignment(n) || ts.isComputedPropertyName(n) || ts.isCallExpression(n) || ts.isTemplateExpression(n)) r.problems.push(`manifest: construct not allowed: ${n.getText().slice(0, 40)}`);
    if (ts.isStringLiteralLike(n) && /(?:^|[/\s])(?:api|rest|functions)(?:[/\s?]|$)/i.test(n.text)) r.problems.push(`manifest: private route in value: ${n.text}`);
  });
  const deny = wb.get('navigateFallbackDenylist');
  if (!deny) r.problems.push('navigateFallbackDenylist is missing');
  else {
    for (const d of literalArray(deny, 'navigateFallbackDenylist', r.problems)) {
      if (ts.isRegularExpressionLiteral(d)) r.denylist.push(d.text);
      else r.problems.push('navigateFallbackDenylist entry is not a regex literal');
    }
  }
  const rc = wb.get('runtimeCaching');
  if (!rc) r.problems.push('no runtimeCaching block found');
  else {
    for (const el of literalArray(rc, 'runtimeCaching', r.problems)) {
      if (!ts.isObjectLiteralExpression(el)) {
        r.problems.push(`runtimeCaching entry is not an object literal: ${el.getText()}`);
        continue;
      }
      const rule = strictObject(el, RULE_KEYS, 'runtimeCaching rule', r.problems);
      const up = rule.get('urlPattern');
      if (!up || !sameShape(up, PINNED_ASSET_MATCHER)) r.problems.push(`urlPattern is not the pinned same-origin asset matcher: ${(up ?? el).getText().slice(0, 80)}`);
      else {
        r.matcherSources.push(up.getText());
        r.matchers.push(compileMatcher(up.getText()));
      }
      const h = rule.get('handler');
      if (!h || !ts.isStringLiteralLike(h)) r.problems.push('handler is not a string literal');
      const o = rule.get('options');
      if (o && ts.isObjectLiteralExpression(o)) {
        const opts = strictObject(o, OPTION_KEYS, 'runtimeCaching options', r.problems);
        const cn = opts.get('cacheName');
        if (cn && ts.isStringLiteralLike(cn)) r.cacheNames.push(cn.text);
      } else if (o) r.problems.push('options is not an object literal');
    }
  }
  return r;
}

/** Route prefixes that carry authenticated data. */
const PRIVATE_PREFIXES = ['/api', '/API', '/Api', '/rest', '/functions', '/auth', '/storage', '/realtime'];
const MIDS = ['', '/v1', '/v2', '/v1/x/y', '/assets', '/x/assets'];
const TAILS = [
  '', '/', '/students', '/assets/a.png', '/assets/js/x.js', '/x.json', '/x.csv', '/x.pdf',
  '/x.xml', '/x.png', '/x.css', '/x.svg', '/x.woff2', '/x.js', '/x.ico', '/files/signed',
];
const QUERIES = ['', '?token=x', '?a=1&b=2#h'];
const ORIGINS = ['', 'https://x.test', 'https://x.test:8443', 'https://api.x.test', 'http://localhost:8080'];

/** Every URL on a private route, across origins, depth, case, suffix and query. */
export const API_PROBES: string[] = ORIGINS.flatMap((o) =>
  PRIVATE_PREFIXES.flatMap((p) =>
    MIDS.flatMap((m) => TAILS.flatMap((t) => QUERIES.map((q) => `${o}${p}${m}${t}${q}`))),
  ),
);

export function matchedApiProbes(m: UrlMatcher): string[] {
  return API_PROBES.filter((u) => m(u));
}
