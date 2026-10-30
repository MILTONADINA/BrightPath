/**
 * AST helpers for the INV-SEC-047 guard. They parse with the TypeScript
 * compiler instead of regexes, so regex literals, comments, quoted keys, nested
 * arrays, aliases and bracket access cannot hide a cached /api/ response.
 */
import ts from 'typescript';

export function parse(source: string, fileName = 'x.ts'): ts.SourceFile {
  return ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true);
}

function walk(node: ts.Node, visit: (n: ts.Node) => void): void {
  visit(node);
  ts.forEachChild(node, (child) => walk(child, visit));
}

function keyName(name: ts.PropertyName | undefined): string | undefined {
  if (!name) return undefined;
  if (ts.isIdentifier(name) || ts.isStringLiteralLike(name)) return name.text;
  return undefined;
}

function isNamedAccessOf(node: ts.Node, names: readonly string[]): boolean {
  if (ts.isPropertyAccessExpression(node)) return names.includes(node.name.text);
  if (ts.isElementAccessExpression(node)) {
    const a = node.argumentExpression;
    return ts.isStringLiteralLike(a) && names.includes(a.text);
  }
  return false;
}

/** Names whose mere appearance in a shipped worker means a Cache API / workbox route. */
const FORBIDDEN_NAMES = ['put', 'addAll', 'registerRoute', 'importScripts', 'Cache'];
/** The only Cache Storage operations a cleanup script may use. */
const SAFE_CACHES_MEMBERS = ['keys', 'delete'];

/**
 * Cache API misuse in a script: any reference to `caches` (bare, `self.caches`,
 * `window['caches']`, destructured, aliased, optional-chained) other than a
 * truthiness test or `.keys()` / `.delete()`, plus cache.put / addAll /
 * workbox registerRoute / importScripts.
 */
export function findCacheApiUse(source: string): string[] {
  const sf = parse(source, 'x.js');
  const hits: string[] = [];
  walk(sf, (n) => {
    const bare = ts.isIdentifier(n) && n.text === 'caches' && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n);
    const member = ts.isPropertyAccessExpression(n) && n.name.text === 'caches';
    const bracket = ts.isElementAccessExpression(n) && ts.isStringLiteralLike(n.argumentExpression) && n.argumentExpression.text === 'caches';
    if (bare || member || bracket) {
      const p = n.parent;
      const safeMember =
        (ts.isPropertyAccessExpression(p) || ts.isElementAccessExpression(p)) &&
        p.expression === n &&
        isNamedAccessOf(p, SAFE_CACHES_MEMBERS);
      const guard =
        (ts.isIfStatement(p) && p.expression === n) ||
        (ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && p.left === n);
      if (!safeMember && !guard) hits.push(`caches reference: ${n.getText(sf)}`);
    }
    if (ts.isIdentifier(n) && FORBIDDEN_NAMES.includes(n.text)) hits.push(`forbidden name: ${n.text}`);
    if (ts.isStringLiteralLike(n) && FORBIDDEN_NAMES.includes(n.text)) hits.push(`forbidden name: ${n.text}`);
  });
  return [...new Set(hits)];
}

/** Non-JS text (html, etc.): scripts inside it are not parsed, so flag the tokens outright. */
export function findCacheApiTextUse(text: string): boolean {
  return /\bcaches\b|registerRoute|importScripts|\.addAll\b|\.put\s*\(/.test(text);
}

export interface RuntimeCachingResult {
  patterns: RegExp[];
  problems: string[];
}

/**
 * Collects every `runtimeCaching` array in a config, whatever its key quoting or
 * nesting, and requires each entry to be an object literal whose `urlPattern` is
 * a regex literal. Anything we cannot evaluate is reported as a problem.
 */
export function extractRuntimeCaching(source: string): RuntimeCachingResult {
  const sf = parse(source, 'vite.config.ts');
  const patterns: RegExp[] = [];
  const problems: string[] = [];
  let blocks = 0;
  walk(sf, (n) => {
    if (ts.isPropertyAssignment(n) && keyName(n.name) === 'swSrc') problems.push('custom worker source (swSrc) is not scanned');
    if (ts.isIdentifier(n) && n.text === 'registerRoute') problems.push('registerRoute is not scanned');
    if (ts.isShorthandPropertyAssignment(n) && n.name.text === 'runtimeCaching') problems.push('shorthand runtimeCaching is not evaluable');
    if (!ts.isPropertyAssignment(n) || keyName(n.name) !== 'runtimeCaching') return;
    blocks++;
    if (!ts.isArrayLiteralExpression(n.initializer)) {
      problems.push('runtimeCaching is not an array literal');
      return;
    }
    for (const el of n.initializer.elements) {
      if (!ts.isObjectLiteralExpression(el)) {
        problems.push(`runtimeCaching entry is not an object literal: ${el.getText(sf)}`);
        continue;
      }
      const prop = el.properties.find((p): p is ts.PropertyAssignment => ts.isPropertyAssignment(p) && keyName(p.name) === 'urlPattern');
      if (!prop || !ts.isRegularExpressionLiteral(prop.initializer)) {
        problems.push(`urlPattern is not a regex literal: ${(prop ?? el).getText(sf)}`);
        continue;
      }
      const text = prop.initializer.text;
      const end = text.lastIndexOf('/');
      patterns.push(new RegExp(text.slice(1, end), text.slice(end + 1).replace(/[gy]/g, '')));
    }
  });
  if (blocks === 0) problems.push('no runtimeCaching block found');
  return { patterns, problems };
}

const API_SUFFIXES = [
  '', 'students', 'v1/auth/me', 'v1/files/signed?token=x', 'reports/x.js', 'x.json',
  'x.csv', 'x.pdf', 'x.png', 'x.css', 'x.svg', 'x.woff2',
];
const ORIGINS = ['', 'https://x.test', 'https://api.x.test:8443'];

/** Every probe URL under /api/ that a cache rule must not match. */
export const API_PROBES: string[] = ORIGINS.flatMap((o) => [
  `${o}/api`,
  ...API_SUFFIXES.map((s) => `${o}/api/${s}`),
]);

export function matchedApiProbes(re: RegExp): string[] {
  return API_PROBES.filter((u) => re.test(u));
}

/**
 * True when `source` has a top-level (always executed) statement calling `fn`
 * that was imported under its own name from `moduleSpec`. Dead branches,
 * aliased imports and calls nested in functions do not count.
 */
export function callsAtStartup(source: string, fn: string, moduleSpec: string): boolean {
  const sf = parse(source, 'main.tsx');
  const imported = sf.statements.some((s) => {
    if (!ts.isImportDeclaration(s) || !ts.isStringLiteral(s.moduleSpecifier) || s.moduleSpecifier.text !== moduleSpec) return false;
    const b = s.importClause?.namedBindings;
    return !!b && ts.isNamedImports(b) && b.elements.some((e) => e.name.text === fn && !e.propertyName);
  });
  const called = sf.statements.some((s) => {
    if (!ts.isExpressionStatement(s)) return false;
    let e = s.expression;
    if (ts.isVoidExpression(e)) e = e.expression;
    if (ts.isAwaitExpression(e)) e = e.expression;
    return ts.isCallExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === fn;
  });
  return imported && called;
}
