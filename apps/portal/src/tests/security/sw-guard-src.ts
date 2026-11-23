/**
 * INV-SEC-047 scan of portal application source (src/**), written as a positive
 * grammar over the global object instead of a list of spellings of `caches`.
 *
 * Cache Storage can only be reached through the global object (or code that is
 * evaluated from a string, or a module this scan never reads). So the grammar
 * allows exactly these ways to touch a global-object name (window, self,
 * globalThis, ...): `G.name`, `G['literal']` and `typeof G`, where the member
 * is not `caches` and does not hand back another global object. Every other
 * use (an alias, an argument, a destructuring source, a computed key, a spread)
 * is a violation, so `window['ca'+'ches']`, `const w = window; w[k]`,
 * `Reflect.get(self, k)` and `({...window})` cannot be spelled. `eval`,
 * `Function`, `.constructor`, string timers, workbox modules and imports of the
 * test tree are banned outright.
 */
import ts from 'typescript';
import { htmlAttributeCode, parse, walk } from './sw-guard-scan';

const GLOBAL_OBJECTS = ['window', 'self', 'globalThis', 'global', 'top', 'parent', 'frames'];
/** Members that return a global object (or code evaluator), so they would launder the receiver. */
const LAUNDERING_MEMBERS = [
  ...GLOBAL_OBJECTS, 'caches', 'eval', 'Function', 'constructor', '__proto__',
  'defaultView', 'contentWindow', 'opener',
];
const CODE_FROM_STRING = ['eval', 'Function'];
const STRING_TIMERS = ['setTimeout', 'setInterval'];
const WATCHED = [...GLOBAL_OBJECTS, 'caches', 'eval', 'Function'];
const CACHE_STORE_METHODS = ['open', 'put', 'add', 'addAll', 'match', 'matchAll', 'keys'];

export interface AppScanOptions {
  /** The one function in which a bare `caches` read is allowed (the legacy purge module). */
  allowCachesIn?: string;
  /** Property names that may not appear at all (Cache methods other than delete). */
  bannedMembers?: readonly string[];
  /** A banned member allowed only as `.member` inside one named function (never by bracket access). */
  allowMemberIn?: { readonly fn: string; readonly members: readonly string[] };
}

export const LEGACY_PURGE_SCAN: AppScanOptions = {
  allowCachesIn: 'defaultCacheStorage',
  bannedMembers: CACHE_STORE_METHODS,
  // FR-018 revocation purge: CacheStorage.keys() names caches to delete. `open`,
  // `match` and `matchAll` stay banned, so no Cache handle or body is reachable.
  allowMemberIn: { fn: 'purgeAllCacheStorage', members: ['keys'] },
};

export function isDeclarationOrKey(n: ts.Identifier): boolean {
  const p = n.parent;
  if (ts.isPropertyAccessExpression(p) && p.name === n) return true;
  if (ts.isQualifiedName(p) && p.right === n) return true;
  if ((ts.isPropertyAssignment(p) || ts.isPropertySignature(p) || ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p) || ts.isMethodSignature(p) || ts.isEnumMember(p) || ts.isJsxAttribute(p)) && p.name === n) return true;
  if (ts.isBindingElement(p) && p.propertyName === n) return true;
  if (ts.isImportSpecifier(p) || ts.isImportClause(p) || ts.isNamespaceImport(p) || ts.isImportEqualsDeclaration(p)) return true;
  if ((ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isFunctionDeclaration(p) || ts.isClassDeclaration(p) || ts.isTypeAliasDeclaration(p) || ts.isInterfaceDeclaration(p) || ts.isTypeParameterDeclaration(p)) && p.name === n) return true;
  return false;
}

function declaresName(scope: ts.Node, name: string): boolean {
  const bound = (b: ts.BindingName): boolean =>
    ts.isIdentifier(b) ? b.text === name : b.elements.some((e) => !ts.isOmittedExpression(e) && bound(e.name));
  const inStatements = (stmts: readonly ts.Statement[]): boolean =>
    stmts.some((s) =>
      (ts.isVariableStatement(s) && s.declarationList.declarations.some((d) => bound(d.name))) ||
      ((ts.isFunctionDeclaration(s) || ts.isClassDeclaration(s)) && s.name?.text === name));
  if (ts.isSourceFile(scope) || ts.isBlock(scope) || ts.isModuleBlock(scope)) return inStatements(scope.statements);
  if (ts.isFunctionLike(scope) && 'parameters' in scope) return scope.parameters.some((p) => bound(p.name));
  if (ts.isCatchClause(scope)) return !!scope.variableDeclaration && bound(scope.variableDeclaration.name);
  if (ts.isForStatement(scope) || ts.isForInStatement(scope) || ts.isForOfStatement(scope)) {
    const i = scope.initializer;
    return !!i && ts.isVariableDeclarationList(i) && i.declarations.some((d) => bound(d.name));
  }
  return false;
}

/** True when `name` resolves to a declaration in an enclosing scope of this file (not the global). */
function isLocal(n: ts.Identifier): boolean {
  for (let c: ts.Node | undefined = n.parent; c; c = c.parent) if (declaresName(c, n.text)) return true;
  return false;
}

/** Type positions cannot execute: skip identifiers inside a type node, an interface, a type alias or `declare` block. */
export function inTypePosition(n: ts.Node): boolean {
  for (let c: ts.Node | undefined = n.parent; c; c = c.parent) {
    if (ts.isExpressionWithTypeArguments(c)) return false;
    if (ts.isTypeNode(c) || ts.isInterfaceDeclaration(c) || ts.isTypeAliasDeclaration(c)) return true;
    if (ts.isModuleDeclaration(c)) return true;
    if (ts.isStatement(c)) return false;
  }
  return false;
}

/** Skips wrappers that do not change the value (`(x)`, `x as T`, `x!`, `<T>x`, `x satisfies T`). */
function effective(n: ts.Node): ts.Node {
  let c = n;
  while (c.parent && (ts.isParenthesizedExpression(c.parent) || ts.isAsExpression(c.parent) || ts.isNonNullExpression(c.parent) || ts.isTypeAssertionExpression(c.parent) || ts.isSatisfiesExpression(c.parent))) c = c.parent;
  return c;
}

/** Every string a specifier can fold to (literals, substitution-free templates, `+`, consts of the same file). */
function foldStrings(e: ts.Expression, sf: ts.SourceFile): string[] | undefined {
  if (ts.isStringLiteralLike(e)) return [e.text];
  if (ts.isParenthesizedExpression(e)) return foldStrings(e.expression, sf);
  if (ts.isTemplateExpression(e)) {
    let acc = [e.head.text];
    for (const span of e.templateSpans) {
      const part = foldStrings(span.expression, sf);
      if (!part) return undefined;
      acc = acc.flatMap((a) => part.map((p) => a + p + span.literal.text));
    }
    return acc;
  }
  if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const l = foldStrings(e.left, sf);
    const r = foldStrings(e.right, sf);
    return l && r ? l.flatMap((a) => r.map((b) => a + b)) : undefined;
  }
  if (ts.isIdentifier(e)) {
    const decls: ts.VariableDeclaration[] = [];
    walk(sf, (n) => {
      if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === e.text) decls.push(n);
    });
    if (decls.length === 0 || decls.some((d) => !d.initializer || !ts.isVariableDeclarationList(d.parent) || !(d.parent.flags & ts.NodeFlags.Const))) return undefined;
    const parts = decls.map((d) => foldStrings(d.initializer as ts.Expression, sf));
    return parts.some((p) => !p) ? undefined : parts.flatMap((p) => p as string[]);
  }
  return undefined;
}

function insideFunctionNamed(n: ts.Node, name: string | undefined): boolean {
  if (!name) return false;
  for (let c: ts.Node | undefined = n; c; c = c.parent) {
    if (ts.isFunctionDeclaration(c) && c.name?.text === name) return true;
  }
  return false;
}

/** G is used only as the receiver of `.name` / `['literal']` (name not laundering), `typeof G`, `'k' in G`, or a type query. */
function globalUseIsAllowed(id: ts.Identifier): boolean {
  const n = effective(id);
  const p = n.parent;
  if (ts.isTypeOfExpression(p)) return true;
  if (ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.InKeyword && p.right === n) return true;
  if (ts.isPropertyAccessExpression(p) && p.expression === n) return !LAUNDERING_MEMBERS.includes(p.name.text);
  if (ts.isElementAccessExpression(p) && p.expression === n) {
    const a = p.argumentExpression;
    return ts.isStringLiteralLike(a) && !LAUNDERING_MEMBERS.includes(a.text);
  }
  return false;
}

const TESTS_SEGMENT = /(?:^|[\\/])tests?(?:[\\/]|$)/;

function checkSpecifier(spec: ts.Expression | undefined, kind: string, hits: string[], sf: ts.SourceFile): void {
  const values = spec ? foldStrings(spec, sf) : undefined;
  if (!values) {
    hits.push(`${kind} with a specifier that does not fold to a constant string`);
    return;
  }
  for (const v of values) {
    if (/workbox/i.test(v)) hits.push(`workbox module: ${v}`);
    if (TESTS_SEGMENT.test(v)) hits.push(`production code imports the test tree: ${v}`);
  }
}

export function findAppSourceCacheUse(source: string, fileName = 'x.tsx', opts: AppScanOptions = {}): string[] {
  const sf = parse(source, fileName);
  const hits: string[] = [];
  walk(sf, (n) => {
    if (ts.isIdentifier(n) && WATCHED.includes(n.text) && !isDeclarationOrKey(n) && !inTypePosition(n)) {
      if (GLOBAL_OBJECTS.includes(n.text) && !isLocal(n) && !globalUseIsAllowed(n)) hits.push(`global object used as a value: ${n.parent.getText(sf).slice(0, 40)}`);
      if (n.text === 'caches' && !isLocal(n) && !insideFunctionNamed(n, opts.allowCachesIn)) hits.push(`caches reference: ${n.parent.getText(sf).slice(0, 40)}`);
      const instanceofRhs = ts.isBinaryExpression(n.parent) && n.parent.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword && n.parent.right === n;
      if (CODE_FROM_STRING.includes(n.text) && !instanceofRhs && !isLocal(n)) hits.push(`code from string: ${n.text}`);
    }
    if (ts.isPropertyAccessExpression(n)) {
      if (n.name.text === 'caches' && !insideFunctionNamed(n, opts.allowCachesIn)) hits.push('caches member access');
      if (['constructor', '__proto__'].includes(n.name.text)) hits.push(`member ${n.name.text}`);
      const allowedHere = opts.allowMemberIn?.members.includes(n.name.text) && insideFunctionNamed(n, opts.allowMemberIn.fn);
      if (opts.bannedMembers?.includes(n.name.text) && !allowedHere) hits.push(`banned member: ${n.name.text}`);
    }
    if (ts.isElementAccessExpression(n)) {
      const a = n.argumentExpression;
      if (ts.isStringLiteralLike(a) && (LAUNDERING_MEMBERS.includes(a.text) || opts.bannedMembers?.includes(a.text))) hits.push(`bracket access: ${a.text}`);
    }
    if (ts.isImportDeclaration(n)) checkSpecifier(n.moduleSpecifier, 'import', hits, sf);
    if (ts.isExportDeclaration(n) && n.moduleSpecifier) checkSpecifier(n.moduleSpecifier, 'export from', hits, sf);
    if (ts.isImportEqualsDeclaration(n) && ts.isExternalModuleReference(n.moduleReference)) checkSpecifier(n.moduleReference.expression, 'import =', hits, sf);
    if (ts.isCallExpression(n)) {
      const callee = n.expression;
      if (callee.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(callee) && callee.text === 'require')) checkSpecifier(n.arguments[0], 'dynamic import/require', hits, sf);
      if (ts.isIdentifier(callee) && STRING_TIMERS.includes(callee.text) && n.arguments[0] && !ts.isArrowFunction(n.arguments[0]) && !ts.isFunctionExpression(n.arguments[0]) && !ts.isIdentifier(n.arguments[0])) hits.push('string or computed timer callback');
      if (ts.isPropertyAccessExpression(callee) && callee.expression.kind === ts.SyntaxKind.MetaProperty && /^glob/.test(callee.name.text)) {
        const a = n.arguments[0];
        const lits = a && ts.isArrayLiteralExpression(a) ? [...a.elements] : a ? [a] : [];
        if (lits.length === 0 || lits.some((l) => !ts.isStringLiteralLike(l) || TESTS_SEGMENT.test(l.text) || /workbox/i.test(l.text))) hits.push('import.meta.glob of a non-literal, workbox or test path');
      }
    }
  });
  return [...new Set(hits)];
}

/** Scripts an application HTML entry may load by URL (everything else is a violation). */
export const ALLOWED_HTML_SCRIPT_SRCS = ['/load-fonts.js', '/src/main.tsx'];

/** HTML in the application tree: no code-carrying attribute, inline scripts follow the source grammar, `src` is allowlisted. */
export function findAppHtmlUse(text: string): string[] {
  const hits: string[] = [];
  const attrs = htmlAttributeCode(text);
  if (attrs.opaque) hits.push('srcdoc or entity-encoded handler/URL');
  for (const body of attrs.bodies) hits.push(...findAppSourceCacheUse(body, 'attr.js').map((h) => `event handler / javascript: URL: ${h}`));
  for (const m of text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const src = /\bsrc\s*=\s*["']([^"']*)["']/i.exec(m[1])?.[1];
    if (/\b(?:href|xlink:href)\s*=/i.test(m[1])) hits.push('script href');
    if (src !== undefined && !ALLOWED_HTML_SCRIPT_SRCS.includes(src)) hits.push(`script src not allowlisted: ${src}`);
    if (src === undefined && m[2].trim()) hits.push(...findAppSourceCacheUse(m[2], 'inline.js'));
  }
  if (/<script\b[^>]*\/>/i.test(text)) hits.push('self-closing script');
  return [...new Set(hits)];
}

const SCANNED_EXT = /\.(?:[cm]?[jt]s|[jt]sx|html)$/i;
/**
 * Which files under apps/portal are production source. Everything except the
 * vitest tree `src/tests/` (which production code may not import, see
 * checkSpecifier), whatever its name: a `x.test.ts` or `x.spec.tsx` outside
 * `src/tests/` is still scanned. `rel` is relative to apps/portal.
 */
export function isScannedAppFile(rel: string): boolean {
  const p = rel.split('\\').join('/');
  if (p === 'index.html') return true;
  return p.startsWith('src/') && !p.startsWith('src/tests/') && SCANNED_EXT.test(p);
}
