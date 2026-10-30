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
  'eval', 'Function', 'Reflect', 'Worker', 'SharedWorker', 'register', 'Proxy',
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
    if (ts.isPropertyAccessExpression(n) && FORBIDDEN_NAMES.includes(n.name.text) && n.name.text !== 'caches') hits.push(`forbidden name: ${n.name.text}`);
    if (ts.isIdentifier(n) && FORBIDDEN_NAMES.includes(n.text) && n.text !== 'caches') hits.push(`forbidden name: ${n.text}`);
    if (ts.isStringLiteralLike(n) && FORBIDDEN_NAMES.includes(n.text)) hits.push(`forbidden name: ${n.text}`);
  });
  return [...new Set(hits)];
}

const TEXT_TOKENS =
  /\bcaches\b|\bCacheStorage\b|registerRoute|importScripts|\beval\b|\bFunction\b|\.\s*(?:addAll|add|put)\s*\(|\[\s*(?:"[^"]*"|'[^']*'|`[^`]*`)\s*\+|["'`]\s*\+\s*["'`]/;

/** Non-JS text (html, md, json...): flag the tokens outright, and parse inline scripts. */
export function findCacheApiTextUse(text: string): boolean {
  if (TEXT_TOKENS.test(text)) return true;
  if (/<script\b[^>]*\bsrc\s*=/i.test(text)) return true;
  return [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].some((m) => findCacheApiUse(m[1]).length > 0);
}

function bindingNames(name: ts.BindingName, out: string[]): void {
  if (ts.isIdentifier(name)) out.push(name.text);
  else name.elements.forEach((e) => !ts.isOmittedExpression(e) && bindingNames(e.name, out));
}

function isInfiniteLoop(s: ts.Statement): boolean {
  return (
    (ts.isWhileStatement(s) && s.expression.kind === ts.SyntaxKind.TrueKeyword) ||
    (ts.isForStatement(s) && !s.condition)
  );
}

/**
 * True when `source` has a top-level (always executed) statement calling `fn`,
 * a real (non-type-only) import of `fn` under its own name from `moduleSpec`,
 * no earlier top-level throw / return / infinite loop, and no other binding or
 * assignment of the name anywhere in the file.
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
  for (const s of sf.statements) {
    if (ts.isThrowStatement(s) || ts.isReturnStatement(s) || isInfiniteLoop(s)) return false;
    if (!ts.isExpressionStatement(s)) continue;
    let e: ts.Expression = s.expression;
    for (;;) {
      if (ts.isParenthesizedExpression(e) || ts.isVoidExpression(e) || ts.isAwaitExpression(e)) e = e.expression;
      else break;
    }
    if (ts.isCallExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === fn) return true;
  }
  return false;
}
