/**
 * AST helpers for the INV-SEC-047 guard. They parse with the TypeScript
 * compiler instead of regexes. Scripts under public/ are checked against a
 * positive grammar (fail closed): the only Cache Storage operations allowed are
 * keys()/delete(), and any dynamic property access, eval, Function, dynamic
 * import or worker-spawning construct is itself a violation, so an indirect
 * route to `caches` cannot be spelled.
 */
import ts from 'typescript';

export function parse(source: string, fileName = 'x.ts'): ts.SourceFile {
  return ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true);
}

export function walk(node: ts.Node, visit: (n: ts.Node) => void): void {
  visit(node);
  ts.forEachChild(node, (child) => walk(child, visit));
}

/** Trivia-free structural fingerprint of a node: kinds plus identifier/literal text. */
function shapeOf(n: ts.Node): string {
  const own =
    ts.isIdentifier(n) || ts.isStringLiteralLike(n) || ts.isNumericLiteral(n) || ts.isRegularExpressionLiteral(n)
      ? `:${n.text}`
      : '';
  const kids: string[] = [];
  ts.forEachChild(n, (c) => {
    kids.push(shapeOf(c));
  });
  return `${ts.SyntaxKind[n.kind]}${own}(${kids.join(',')})`;
}

/** True when `node` is structurally identical to the expression `expected` (whitespace and comments ignored). */
export function sameShape(node: ts.Node, expected: string): boolean {
  const stmt = parse(`(${expected});`).statements[0];
  if (!ts.isExpressionStatement(stmt) || !ts.isParenthesizedExpression(stmt.expression)) return false;
  return shapeOf(node) === shapeOf(stmt.expression.expression);
}

function isNamedAccessOf(node: ts.Node, names: readonly string[]): boolean {
  if (ts.isPropertyAccessExpression(node)) return names.includes(node.name.text);
  if (ts.isElementAccessExpression(node)) {
    const a = node.argumentExpression;
    return ts.isStringLiteralLike(a) && names.includes(a.text);
  }
  return false;
}

/** Names whose mere appearance in a shipped script means a Cache API / workbox / dynamic-code route. */
const FORBIDDEN_NAMES = [
  'put', 'add', 'addAll', 'registerRoute', 'importScripts', 'Cache', 'CacheStorage', 'caches',
  'eval', 'Function', 'Reflect', 'Worker', 'SharedWorker', 'register', 'Proxy', 'require',
];
/** The only Cache Storage operations a cleanup script may use. */
const SAFE_CACHES_MEMBERS = ['keys', 'delete'];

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
    if (ts.isElementAccessExpression(n)) {
      const a = n.argumentExpression;
      if (!ts.isStringLiteralLike(a) && !ts.isNumericLiteral(a)) hits.push(`computed property access: ${n.getText(sf)}`);
    }
    if (ts.isTemplateExpression(n)) hits.push('template literal with substitution');
    if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword) hits.push('dynamic import');
    // A script may not pull in code this scan never reads: no module specifier at all.
    if (ts.isImportDeclaration(n) || (ts.isExportDeclaration(n) && n.moduleSpecifier) || ts.isImportEqualsDeclaration(n)) hits.push(`module specifier: ${n.getText(sf).slice(0, 40)}`);
    if (ts.isMetaProperty(n)) hits.push('import.meta');
    if (ts.isPropertyAccessExpression(n) && FORBIDDEN_NAMES.includes(n.name.text) && n.name.text !== 'caches') hits.push(`forbidden name: ${n.name.text}`);
    if (ts.isIdentifier(n) && FORBIDDEN_NAMES.includes(n.text) && n.text !== 'caches') hits.push(`forbidden name: ${n.text}`);
    if (ts.isStringLiteralLike(n) && FORBIDDEN_NAMES.includes(n.text)) hits.push(`forbidden name: ${n.text}`);
  });
  return [...new Set(hits)];
}

const TEXT_TOKENS =
  /\bcaches\b|\bCacheStorage\b|registerRoute|importScripts|\beval\b|\bFunction\b|\.\s*(?:addAll|add|put)\s*\(|\[\s*(?:"[^"]*"|'[^']*'|`[^`]*`)\s*\+|["'`]\s*\+\s*["'`]/;

const HTML_TAG = /<[a-z](?:"[^"]*"|'[^']*'|[^>"'])*>/gi;
const HTML_ATTR = /[\s/]([a-z][a-z0-9:_-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+))/gi;
const URL_ATTRS = ['href', 'src', 'action', 'formaction', 'data', 'poster', 'xlink:href'];
/** An entity could spell a code token or `javascript:` in a way no scan reads: fail closed. */
const OPAQUE_ENTITY = /&(?:#|colon;|tab;|newline;)/i;

/**
 * The code an HTML text carries outside `<script>` bodies: event-handler
 * attributes and `javascript:` URLs (each returned as a script body to parse).
 * `opaque` is true for `srcdoc` (a nested document) and for entity-encoded
 * handler or URL values, which this scan cannot read, so they are violations.
 */
export function htmlAttributeCode(text: string): { bodies: string[]; opaque: boolean } {
  const bodies: string[] = [];
  let opaque = false;
  for (const tag of text.match(HTML_TAG) ?? []) {
    for (const m of tag.matchAll(HTML_ATTR)) {
      const name = m[1].toLowerCase();
      const value = m[2] ?? m[3] ?? m[4] ?? '';
      if (name === 'srcdoc') opaque = true;
      else if (/^on[a-z]+$/.test(name)) {
        if (OPAQUE_ENTITY.test(value)) opaque = true;
        bodies.push(value);
      } else if (URL_ATTRS.includes(name)) {
        const url = [...value].filter((ch) => ch.charCodeAt(0) > 32).join('');
        if (OPAQUE_ENTITY.test(url)) opaque = true;
        else if (/^javascript:/i.test(url)) bodies.push(url.slice('javascript:'.length));
      }
    }
  }
  return { bodies, opaque };
}

/** Non-JS text (html, md, json...): flag the tokens outright, and parse inline scripts and attribute code. */
export function findCacheApiTextUse(text: string): boolean {
  if (TEXT_TOKENS.test(text)) return true;
  const attrs = htmlAttributeCode(text);
  if (attrs.opaque || attrs.bodies.some((b) => findCacheApiUse(b).length > 0)) return true;
  if (/<script\b[^>]*\b(?:src|href|xlink:href)\s*=/i.test(text)) return true;
  return [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].some((m) => findCacheApiUse(m[1]).length > 0);
}

function bindingNames(name: ts.BindingName, out: string[]): void {
  if (ts.isIdentifier(name)) out.push(name.text);
  else name.elements.forEach((e) => !ts.isOmittedExpression(e) && bindingNames(e.name, out));
}

/**
 * True when `source` has a bare top-level statement calling `fn()`, a real
 * (non-type-only) import of `fn` under its own name from `moduleSpec`, no other
 * binding or assignment of the name, and ONLY inert statements before the call
 * (imports, type declarations, `window.X = <boolean>`). Anything else before it
 * (await, loops, labels, throw, calls, conditionals) fails closed, so the call is
 * provably reached at start-up.
 */
export function callsAtStartup(source: string, fn: string, moduleSpec: string): boolean {
  const sf = parse(source, 'main.tsx');
  let imports = 0;
  let realImport = false;
  const others: string[] = [];
  walk(sf, (n) => {
    if (ts.isImportDeclaration(n)) {
      const clause = n.importClause;
      const b = clause?.namedBindings;
      if (b && ts.isNamedImports(b)) {
        for (const e of b.elements) {
          if (e.name.text !== fn) continue;
          imports++;
          if (ts.isStringLiteral(n.moduleSpecifier) && n.moduleSpecifier.text === moduleSpec && !clause.isTypeOnly && !e.isTypeOnly && !e.propertyName) realImport = true;
        }
      }
      if (clause?.name?.text === fn || (b && ts.isNamespaceImport(b) && b.name.text === fn)) imports++;
    }
    if (ts.isVariableDeclaration(n) || ts.isParameter(n) || ts.isBindingElement(n)) bindingNames(n.name, others);
    if ((ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n) || ts.isEnumDeclaration(n) || ts.isModuleDeclaration(n)) && n.name && ts.isIdentifier(n.name)) others.push(n.name.text);
    if (ts.isImportEqualsDeclaration(n)) others.push(n.name.text);
    if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment && ts.isIdentifier(n.left)) others.push(n.left.text);
    if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && ts.isIdentifier(n.operand)) others.push(n.operand.text);
  });
  if (!realImport || imports !== 1 || others.includes(fn)) return false;
  return statementsRunCall(sf, fn);
}

/** `window.X = true|false`: a flag assignment cannot throw, loop or await. */
function isWindowFlag(s: ts.Statement): boolean {
  if (!ts.isExpressionStatement(s) || !ts.isBinaryExpression(s.expression)) return false;
  const { left, operatorToken, right } = s.expression;
  return (
    operatorToken.kind === ts.SyntaxKind.EqualsToken &&
    ts.isPropertyAccessExpression(left) && ts.isIdentifier(left.expression) && left.expression.text === 'window' &&
    (right.kind === ts.SyntaxKind.TrueKeyword || right.kind === ts.SyntaxKind.FalseKeyword)
  );
}

/** Positive grammar for what may precede the call: nothing that can throw, loop, await or return. */
function isInertStatement(s: ts.Statement): boolean {
  return (
    ts.isImportDeclaration(s) || ts.isInterfaceDeclaration(s) || ts.isTypeAliasDeclaration(s) ||
    (ts.isModuleDeclaration(s) && !!s.modifiers?.some((m) => m.kind === ts.SyntaxKind.DeclareKeyword)) ||
    isWindowFlag(s)
  );
}

/** The call must be a bare `f();` / `void f();` statement (never awaited, never with arguments). */
function isBareCall(s: ts.Statement, fn: string): boolean {
  if (!ts.isExpressionStatement(s)) return false;
  let e: ts.Expression = s.expression;
  while (ts.isParenthesizedExpression(e) || ts.isVoidExpression(e)) e = e.expression;
  return ts.isCallExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === fn && e.arguments.length === 0;
}

function statementsRunCall(sf: ts.SourceFile, fn: string): boolean {
  for (const s of sf.statements) {
    if (isBareCall(s, fn)) return true;
    if (!isInertStatement(s)) return false;
  }
  return false;
}

/** True when the file's FIRST statement is a bare side-effect `import "<moduleSpec>";` (evaluated before every other import). */
export function firstImportIsSideEffect(source: string, moduleSpec: string): boolean {
  const first = parse(source, 'main.tsx').statements[0];
  return !!first && ts.isImportDeclaration(first) && !first.importClause && ts.isStringLiteral(first.moduleSpecifier) && first.moduleSpecifier.text === moduleSpec;
}

/** True when index.html loads `entry` as a module script and as the only module script. */
export function loadsOnlyModuleEntry(html: string, entry: string): boolean {
  const modules = [...html.matchAll(/<script\b([^>]*)>/gi)].filter((m) => /\btype\s*=\s*["']module["']/i.test(m[1]));
  return modules.length === 1 && new RegExp(`\\bsrc\\s*=\\s*["']${entry.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`, 'i').test(modules[0][1]);
}
