/**
 * INV-SEC-047 config guard. The VitePWA call in vite.config.ts must be built only
 * from an allowlisted grammar (known keys, literal values). Any key, spread,
 * computed name or value outside it is a problem, so a new way to precache or
 * runtime-cache a URL (additionalManifestEntries, injectManifest, importScripts,
 * a non-literal pattern...) fails closed until a reviewer extends the allowlist.
 */
import ts from 'typescript';
import { parse, walk } from './sw-guard-scan';

const PWA_KEYS = ['injectRegister', 'registerType', 'devOptions', 'workbox', 'manifest'];
const WORKBOX_KEYS = [
  'maximumFileSizeToCacheInBytes', 'globPatterns', 'manifestTransforms',
  'runtimeCaching', 'navigateFallback', 'navigateFallbackDenylist',
];
const RULE_KEYS = ['urlPattern', 'handler', 'options'];
const OPTION_KEYS = ['cacheName', 'cacheableResponse', 'expiration'];

/** Positive allowlist: a runtime cache rule may only start by matching <origin>/assets/. */
export const ROOT_ASSETS_ANCHOR = '/^https?:\\/\\/[^/]+\\/assets\\/';

export interface PwaConfig {
  patterns: RegExp[];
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

function toRegExp(el: ts.RegularExpressionLiteral): RegExp {
  const text = el.text;
  const end = text.lastIndexOf('/');
  return new RegExp(text.slice(1, end), text.slice(end + 1).replace(/[gy]/g, ''));
}

export function extractPwaConfig(source: string): PwaConfig {
  const sf = parse(source, 'vite.config.ts');
  const r: PwaConfig = { patterns: [], denylist: [], globs: [], cacheNames: [], problems: [] };
  const calls: ts.CallExpression[] = [];
  walk(sf, (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'VitePWA') calls.push(n);
    if (ts.isImportDeclaration(n) && ts.isStringLiteral(n.moduleSpecifier) && /workbox/i.test(n.moduleSpecifier.text)) r.problems.push('workbox module import is not scanned');
    if (ts.isIdentifier(n) && (n.text === 'registerRoute' || n.text === 'importScripts')) r.problems.push(`${n.text} is not scanned`);
  });
  if (calls.length !== 1) {
    r.problems.push(`expected exactly one VitePWA call, found ${calls.length}`);
    return r;
  }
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
    if (!/selectCriticalOfflineManifest\(\s*entries/.test(t.getText())) r.problems.push('manifestTransforms entry is not selectCriticalOfflineManifest');
  }
  const nf = wb.get('navigateFallback');
  if (nf && !ts.isStringLiteralLike(nf)) r.problems.push('navigateFallback is not a string literal');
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
      if (!up || !ts.isRegularExpressionLiteral(up)) r.problems.push(`urlPattern is not a regex literal: ${(up ?? el).getText()}`);
      else {
        if (!up.text.startsWith(ROOT_ASSETS_ANCHOR)) r.problems.push(`urlPattern is not anchored at ${ROOT_ASSETS_ANCHOR}: ${up.text}`);
        r.patterns.push(toRegExp(up));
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

export function matchedApiProbes(re: RegExp): string[] {
  return API_PROBES.filter((u) => re.test(u));
}
