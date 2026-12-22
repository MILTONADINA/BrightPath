#!/usr/bin/env node
/** INV-AUTHZ-169: static, source-bound portal call census. No application boot/network.
 * Usage: node scripts/check-portal-release-calls.mjs [--write|--check|--check-fresh] [--root DIR]
 * --write retains findings but still exits 1 for incompatible calls. --check also
 * refuses stale retained inventories. --check-fresh answers ONLY whether the retained
 * inventories equal a fresh census (exit 0 CURRENT, 1 STALE), whatever the findings;
 * every other mode's exit also counts findings, and its last line names each cause
 * (INV-VERIFY-221). Named imports/re-exports are followed to
 * declarations; all branches of a reached declaration/object are conservative.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve, relative, extname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { loadCatalogueEntries } from './check-release-catalogue.mjs';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const PROFILE = 'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md';
export const SCOPE = 'docs/security/inventories/portal-release-calls.scope.json';
export const ALLOW = 'docs/security/inventories/portal-release-calls.allow.json';
const OUTPUT = 'docs/security/inventories/portal-release-calls';
const OPS = 'packages/shared/src/api/generated/operations.ts';
const ENTRIES = 'backend/src/release-catalogue/release-catalogue.entries.ts';
const HTTP = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options']);
const UNKNOWN = '{*}';
const propName = (n) => n?.text;
function walk(node, fn) {
  if (!node || ts.isTypeNode(node) || ts.isInterfaceDeclaration(node)) return;
  fn(node);
  ts.forEachChild(node, (child) => walk(child, fn));
}
function unwrap(n) {
  while (n && (ts.isAsExpression(n) || ts.isParenthesizedExpression(n) || ts.isNonNullExpression(n) || ts.isSatisfiesExpression(n))) n = n.expression;
  return n;
}
const product = (left, right) => [...new Set(left.flatMap((a) => right.map((b) => a + b)))];

export class SourceGraph {
  constructor(root) { this.root = root; this.modules = new Map(); this.parameterValues = new Map(); }
  resolve(from, spec) {
    let base;
    if (spec.startsWith('@/')) base = resolve(this.root, 'apps/portal/src', spec.slice(2));
    else if (spec.startsWith('.')) base = resolve(dirname(from), spec);
    else if (spec.startsWith('@brightpath/shared')) {
      const manifest = JSON.parse(readFileSync(resolve(this.root, 'packages/shared/package.json'), 'utf8'));
      const subpath = '.' + spec.slice('@brightpath/shared'.length);
      const target = manifest.exports[subpath];
      if (typeof target !== 'string') throw new Error(`UNRESOLVED_PACKAGE_EXPORT ${spec}`);
      base = resolve(this.root, 'packages/shared', target);
    }
    else return null; // npm dependency internals are not portal business call sites.
    for (const suffix of ['', '.ts', '.tsx', '.mjs', '.js', '/index.ts', '/index.tsx']) {
      const path = base + suffix;
      if (existsSync(path) && extname(path) && !/\.(css|json|svg|png)$/.test(path)) return path;
    }
    if (/\.(css|json|svg|png)$/.test(base)) return null;
    throw new Error(`UNRESOLVED_IMPORT ${relative(this.root, from)} -> ${spec}`);
  }
  module(path) {
    if (this.modules.has(path)) return this.modules.get(path);
    const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, path.endsWith('tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const m = { path, source, locals: new Map(), exports: new Map(), imports: new Map(), stars: [], effects: [] };
    this.modules.set(path, m);
    const exported = (n) => n.modifiers?.some((v) => v.kind === ts.SyntaxKind.ExportKeyword);
    for (const n of source.statements) {
      if (ts.isImportDeclaration(n)) {
        if (n.importClause?.isTypeOnly) continue;
        const spec = n.moduleSpecifier.text;
        const target = this.resolve(path, spec);
        if (!target) continue;
        const clause = n.importClause;
        if (!clause) { m.effects.push({ target }); continue; }
        if (clause.name) m.imports.set(clause.name.text, { target, name: 'default' });
        const bindings = clause.namedBindings;
        if (bindings && ts.isNamedImports(bindings)) for (const b of bindings.elements) {
          if (!b.isTypeOnly) m.imports.set(b.name.text, { target, name: b.propertyName?.text ?? b.name.text });
        }
        if (bindings && ts.isNamespaceImport(bindings)) m.imports.set(bindings.name.text, { target, name: '*' });
      } else if (ts.isExportDeclaration(n) && !n.isTypeOnly) {
        const target = n.moduleSpecifier ? this.resolve(path, n.moduleSpecifier.text) : path;
        if (n.exportClause && ts.isNamedExports(n.exportClause)) for (const e of n.exportClause.elements) {
          if (!e.isTypeOnly) m.exports.set(e.name.text, { target, name: e.propertyName?.text ?? e.name.text });
        }
        else if (target) m.stars.push(target);
      } else if (ts.isExportAssignment(n)) m.exports.set('default', n.expression);
      else if (ts.isVariableStatement(n)) for (const d of n.declarationList.declarations) {
        if (ts.isIdentifier(d.name)) {
          m.locals.set(d.name.text, d);
          if (exported(n)) m.exports.set(d.name.text, d);
          const init = unwrap(d.initializer);
          const call = init && ts.isAwaitExpression(init) ? init.expression : init;
          if (call && ts.isCallExpression(call) && ((ts.isPropertyAccessExpression(call.expression) && HTTP.has(call.expression.name.text)) || (ts.isIdentifier(call.expression) && ['fetch', 'webSessionRequest', 'bffRequest'].includes(call.expression.text)))) m.effects.push(d);
        }
      } else if ((ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n)) && n.name) {
        m.locals.set(n.name.text, n);
        if (exported(n)) m.exports.set(n.modifiers?.some((v) => v.kind === ts.SyntaxKind.DefaultKeyword) ? 'default' : n.name.text, n);
      } else if (ts.isFunctionDeclaration(n) && !n.name) m.exports.set('default', n);
      else if (ts.isExpressionStatement(n)) m.effects.push(n);
    }
    return m;
  }
  declaration(m, name, seen = new Set()) {
    const id = `${m.path}:${name}`;
    if (seen.has(id)) return null;
    seen.add(id);
    const n = m.locals.get(name) ?? m.imports.get(name) ?? m.exports.get(name);
    if (n?.target) return n.target === m.path && n.name === name ? null : this.declaration(this.module(n.target), n.name, seen);
    if (n) return { m, node: n };
    for (const path of m.stars) {
      const found = this.declaration(this.module(path), name, seen);
      if (found) return found;
    }
    return null;
  }
  lexical(n, m, name) {
    for (let scope = n.parent; scope; scope = scope.parent) {
      if (ts.isFunctionLike(scope)) {
        const parameter = scope.parameters.find((p) => ts.isIdentifier(p.name) && p.name.text === name);
        if (parameter) return { m, node: parameter };
      }
      if (ts.isBlock(scope)) for (const statement of scope.statements) {
        if (ts.isFunctionDeclaration(statement) && statement.name?.text === name) return { m, node: statement };
        if (ts.isVariableStatement(statement)) for (const d of statement.declarationList.declarations) {
          if (ts.isIdentifier(d.name) && d.name.text === name) return { m, node: d };
        }
      }
    }
    return this.declaration(m, name);
  }
  definition(node, m, seen = new Set()) {
    const n = unwrap(node);
    if (!n || seen.has(n)) return { node: n, m };
    seen.add(n);
    if (ts.isIdentifier(n)) {
      const d = this.lexical(n, m, n.text);
      if (d) return this.definition(d.node.initializer ?? d.node, d.m, seen);
    }
    if (ts.isCallExpression(n) && n.expression.getText() === 'Object.freeze') return this.definition(n.arguments[0], m, seen);
    if (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) {
      const owner = this.definition(n.expression, m, seen);
      const name = ts.isPropertyAccessExpression(n) ? n.name.text : n.argumentExpression?.text;
      if (owner.node && ts.isObjectLiteralExpression(owner.node)) {
        const p = owner.node.properties.find((v) => propName(v.name) === name);
        if (p) return this.definition(p.initializer ?? p, owner.m, seen);
      }
    }
    return { node: n, m };
  }
  value(node, m, seen = new Set()) {
    const n = unwrap(node);
    if (!n) return [UNKNOWN];
    const id = `${m.path}:${n.pos}`;
    if (seen.has(id)) return [UNKNOWN];
    seen = new Set([...seen, id]);
    if (ts.isStringLiteralLike(n) || ts.isNumericLiteral(n)) return [n.text];
    if (ts.isTemplateExpression(n)) {
      let result = [n.head.text];
      for (const span of n.templateSpans) result = product(product(result, this.value(span.expression, m, seen)), [span.literal.text]);
      return result;
    }
    if (ts.isConditionalExpression(n)) return [...new Set([...this.value(n.whenTrue, m, seen), ...this.value(n.whenFalse, m, seen)])];
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken) return product(this.value(n.left, m, seen), this.value(n.right, m, seen));
    if (ts.isIdentifier(n)) {
      const d = this.lexical(n, m, n.text);
      if (d) {
        const supplied = this.parameterValues.get(`${d.m.path}:${d.node.pos}`);
        if (supplied?.size) return [...supplied];
        const found = d.node;
        if (found.type && ts.isUnionTypeNode(found.type)) {
          const values = found.type.types.filter(ts.isLiteralTypeNode).map((v) => v.literal.text).filter((v) => typeof v === 'string');
          if (values.length) return values;
        }
        return this.value(found.initializer ?? found, d.m, seen);
      }
    }
    if (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) {
      const d = this.definition(n, m);
      if (d.node !== n) return this.value(d.node, d.m, seen);
      const name = ts.isPropertyAccessExpression(n) ? n.name.text : this.value(n.argumentExpression, m, seen)[0];
      let base = unwrap(n.expression);
      let owner = m;
      if (ts.isIdentifier(base)) {
        const d = this.lexical(base, m, base.text);
        if (d) { base = unwrap(d.node.initializer ?? d.node); owner = d.m; }
      }
      if (base && ts.isObjectLiteralExpression(base)) {
        const p = base.properties.find((v) => propName(v.name) === name);
        if (p) return this.value(p.initializer ?? p, owner, seen);
      }
    }
    if (ts.isCallExpression(n)) {
      if (ts.isIdentifier(n.expression) && n.expression.text === 'encodeURIComponent') return this.value(n.arguments[0], m, seen);
      let fn = n.expression;
      let owner = m;
      if (ts.isIdentifier(fn)) {
        const d = this.lexical(fn, m, fn.text);
        if (d) { fn = unwrap(d.node.initializer ?? d.node); owner = d.m; }
      } else if (ts.isPropertyAccessExpression(fn) && ts.isIdentifier(fn.expression)) {
        const d = this.declaration(m, fn.expression.text);
        const obj = unwrap(d?.node.initializer);
        if (obj && ts.isObjectLiteralExpression(obj)) {
          const p = obj.properties.find((v) => propName(v.name) === fn.name.text);
          if (p) { fn = unwrap(p.initializer ?? p); owner = d.m; }
        }
      }
      if (ts.isArrowFunction(fn) && !ts.isBlock(fn.body)) {
        const prior = new Map(this.parameterValues);
        try {
          fn.parameters.forEach((p, i) => this.parameterValues.set(`${owner.path}:${p.pos}`, new Set(this.value(n.arguments[i], m, seen))));
          return this.value(fn.body, owner, seen);
        } finally { this.parameterValues = prior; }
      }
      if (ts.isFunctionLike(fn) && fn.body) {
        const returns = [];
        walk(fn.body, (v) => { if (ts.isReturnStatement(v) && v.expression) returns.push(...this.value(v.expression, owner, seen)); });
        if (returns.length) return [...new Set(returns)];
      }
    }
    return [UNKNOWN];
  }
  location(m, n) { return `${relative(this.root, m.path)}:${m.source.getLineAndCharacterOfPosition(n.getStart(m.source)).line + 1}`; }
  calls(roots) {
    const rows = new Map();
    const seen = new Set();
    const nodes = [];
    const executed = new Set();
    const effects = (m, chain) => {
      if (executed.has(m.path)) return;
      executed.add(m.path);
      for (const imported of [...m.imports.values(), ...m.exports.values()]) if (imported?.target && imported.target !== m.path) effects(this.module(imported.target), chain);
      for (const target of m.stars) effects(this.module(target), chain);
      for (const effect of m.effects) {
        if (effect.target) effects(this.module(effect.target), chain);
        else visit(m, effect, chain);
      }
    };
    const visitSymbol = (m, name, chain) => {
      effects(m, chain);
      if (name === '*') {
        if (seen.has(`${m.path}:*`)) return;
        seen.add(`${m.path}:*`);
        for (const key of m.exports.keys()) visitSymbol(m, key, chain);
        for (const target of m.stars) visitSymbol(this.module(target), '*', chain);
        return;
      }
      const d = this.declaration(m, name);
      if (d) visit(d.m, d.node, chain);
    };
    const visit = (m, node, chain) => {
      const identity = `${m.path}:${node.pos}`;
      if (seen.has(identity)) return;
      seen.add(identity);
      chain = [...chain, this.location(m, node)];
      nodes.push({ m, node, chain });
      effects(m, chain);
      walk(node, (n) => {
        if (ts.isCallExpression(n)) {
          const e = n.expression;
          if (e.kind === ts.SyntaxKind.ImportKeyword && !ts.isStringLiteral(n.arguments[0])) throw new Error(`UNRESOLVED_DYNAMIC_IMPORT ${this.location(m, n)}`);
          if (e.kind === ts.SyntaxKind.ImportKeyword && ts.isStringLiteral(n.arguments[0])) {
            const target = this.resolve(m.path, n.arguments[0].text);
            if (target && relative(this.root, target) !== 'apps/portal/src/routes/index.tsx') visitSymbol(this.module(target), '*', chain);
          }

        }
        if (!ts.isIdentifier(n) || n === node.name) return;
        const parent = n.parent;
        if (ts.isPropertyAccessExpression(parent) && parent.name === n) return;
        if ((ts.isPropertyAssignment(parent) || ts.isMethodDeclaration(parent)) && parent.name === n) return;
        // Route tables are independent roots, never traverse the entire router from a shell.
        const imp = m.imports.get(n.text);
        if (imp && relative(this.root, imp.target) !== 'apps/portal/src/routes/index.tsx') visitSymbol(this.module(imp.target), imp.name, chain);
        else if (m.locals.has(n.text)) visit(m, m.locals.get(n.text), chain);
      });
    };
    for (const root of roots) {
      const m = this.module(resolve(this.root, root.file));
      if (!this.declaration(m, root.symbol)) throw new Error(`UNRESOLVED_ROOT ${root.file} ${root.symbol}`);
      visitSymbol(m, root.symbol, []);
    }
    // Propagate string arguments into generic list/path helpers to a fixed point.
    // Unknown segments stay symbolic; no concrete record ids are invented.
    this.parameterValues.clear();
    for (let round = 0; round < 8; round++) {
      let changed = false;
      for (const { m, node } of nodes) walk(node, (n) => {
        if (!ts.isCallExpression(n) || !ts.isIdentifier(n.expression)) return;
        const d = this.lexical(n.expression, m, n.expression.text);
        const fn = unwrap(d?.node.initializer ?? d?.node);
        if (!fn || !ts.isFunctionLike(fn)) return;
        fn.parameters.forEach((p, i) => {
          const values = this.value(n.arguments[i], m).filter((v) => v !== UNKNOWN);
          const key = `${d.m.path}:${p.pos}`;
          const previous = this.parameterValues.get(key) ?? new Set();
          for (const value of values) if (!previous.has(value)) { previous.add(value); changed = true; }
          this.parameterValues.set(key, previous);
        });
      });
      if (!changed) break;
      if (round === 7) throw new Error('PATH_PROPAGATION_DID_NOT_CONVERGE');
    }
    for (const { m, node, chain } of nodes) walk(node, (n) => {
      if (!ts.isCallExpression(n)) return;
      const call = this.httpCall(m, n);
      if (call) for (const method of call.methods) for (const path of call.paths) {
        const location = this.location(m, n);
        const column = m.source.getLineAndCharacterOfPosition(n.getStart(m.source)).character + 1;
        const key = `${location}:${column}:${method}:${path}`;
        rows.set(key, { method, path, location, column, expression: n.getText(m.source).split('\n')[0], import_chain: chain });
      }
    });
    return [...rows.values()];
  }
  httpCall(m, n) {
    const e = n.expression;
    let paths, methods;
    if (ts.isPropertyAccessExpression(e) && (HTTP.has(e.name.text) || e.name.text === 'request')) {
      const receiver = e.expression.getText(m.source);
      const imported = ts.isIdentifier(e.expression) ? m.imports.get(e.expression.text)?.name : null;
      const d = this.definition(e.expression, m);
      const alias = d.node?.name?.text === 'backendApi' || d.node?.getText().includes('createAuthenticatedApiClient(');
      if (imported !== 'backendApi' && !alias && !/^(backendApi|axios|apiClient|api|http)$/.test(receiver)) return null;
      if (e.name.text === 'request') {
        const config = this.definition(n.arguments[0], m);
        const fields = config.node && ts.isObjectLiteralExpression(config.node) ? config.node.properties : [];
        const field = (name) => fields.find((p) => propName(p.name) === name)?.initializer;
        paths = this.value(field('url'), config.m);
        methods = field('method') ? this.value(field('method'), config.m).map((v) => v.toUpperCase()) : ['GET'];
      } else { methods = [e.name.text.toUpperCase()]; paths = this.value(n.arguments[0], m); }
    } else if ((ts.isIdentifier(e) && ['webSessionRequest', 'bffRequest', 'fetch', 'fetcher', 'bounded', 'send'].includes(e.text)) || (ts.isPropertyAccessExpression(e) && ['fetch', '#fetch'].includes(e.name.text))) {
      const name = ts.isIdentifier(e) ? e.text : e.name.text;
      if (name === 'bounded') {
        const d = this.definition(e, m);
        if (!d.node || !ts.isCallExpression(d.node) || d.node.expression.getText() !== 'boundedFetch') return null;
      }
      if (name === 'send') {
        const d = this.definition(e, m);
        if (!d.node || !ts.isFunctionLike(d.node) || !/\b(?:fetch|fetcher|bounded)\(/.test(d.node.body?.getText() ?? '')) return null;
      }
      let options;
      if (name === 'webSessionRequest') options = unwrap(n.arguments[0]);
      else if (name === 'bffRequest') options = unwrap(n.arguments[1]);
      else { paths = this.value(n.arguments[0], m); options = unwrap(n.arguments[1]); }
      const fields = options && ts.isObjectLiteralExpression(options) ? options.properties : [];
      const field = (name) => { const p = fields.find((p) => propName(p.name) === name); return p?.initializer ?? (p && ts.isShorthandPropertyAssignment(p) ? p.name : undefined); };
      if (name === 'webSessionRequest') paths = this.value(field('path'), m);
      if (name === 'bffRequest') paths = this.value(field('path'), m).map((p) => `/auth/web-session${p}`);
      methods = field('method') ? this.value(field('method'), m) : ['GET'];
      // Explicit external byte transfers are not backend operations. Unknowns fail closed.
      if (!['webSessionRequest', 'bffRequest'].includes(name) && paths.every((p) => /^https?:\/\//.test(p))) return null;
    } else return null;
    return { methods, paths };
  }
}

function literalOperations(root) {
  const graph = new SourceGraph(root);
  const m = graph.module(resolve(root, OPS));
  const obj = unwrap(m.locals.get('API_OPERATIONS')?.initializer);
  if (!obj || !ts.isObjectLiteralExpression(obj)) throw new Error('API_OPERATIONS object missing');
  return obj.properties.map((p) => {
    const fields = p.initializer.properties;
    return { operation: propName(p.name), method: fields.find((v) => propName(v.name) === 'method').initializer.text, path: fields.find((v) => propName(v.name) === 'path').initializer.text };
  });
}
function canonicalPath(path) {
  return (path.startsWith('/api/v1/') ? path : `/api/v1${path}`).split('?')[0].replace(/:[A-Za-z_][\w]*/g, '{*}').replace(/\{[^}]+\}/g, '{*}');
}
function matches(pattern, path) {
  const a = canonicalPath(pattern).split('/'), b = canonicalPath(path).split('/');
  return a.length === b.length && a.every((v, i) => v === UNKNOWN || b[i] === UNKNOWN || v === b[i]);
}
export function enabledRequirements(source) {
  const section = source.split('### A. Proposed ENABLED')[1]?.split('### B.')[0];
  if (!section) throw new Error('Profile list A section missing');
  return new Set([...section.matchAll(/^\| \d+ \| `(BP-[A-Z0-9-]+)`/gm)].map((m) => m[1]));
}
export function census(root = ROOT) {
  const profileSource = readFileSync(resolve(root, PROFILE), 'utf8');
  const enabled = enabledRequirements(profileSource);
  const scope = JSON.parse(readFileSync(resolve(root, SCOPE), 'utf8'));
  const allow = JSON.parse(readFileSync(resolve(root, ALLOW), 'utf8'));
  if (!Array.isArray(allow)) throw new Error('Allowlist must be an array');
  for (const a of allow) if (!a.route || !a.operation || !a.location || typeof a.reason !== 'string' || !a.reason.trim()) throw new Error('Allowlist entries require exact route, operation, location and reason');
  const operations = literalOperations(root);
  const entries = loadCatalogueEntries(resolve(root, ENTRIES), root);
  const graph = new SourceGraph(root);
  const rows = [], screens = [];
  const covered = new Set([...Object.keys(scope.screenless_requirements ?? {}), ...scope.screens.flatMap((s) => s.requirements)]);
  for (const req of enabled) if (!covered.has(req)) throw new Error(`UNMAPPED_PROFILE_REQUIREMENT ${req}`);
  for (const s of scope.screens) {
    for (const req of s.requirements) if (!enabled.has(req)) throw new Error(`Scope requirement is not list A: ${req}`);
    if (!s.reason?.trim() || !s.requirements.length) throw new Error(`Unreasoned screen ${s.route}`);
    const routeModule = graph.module(resolve(root, s.file));
    // Verify the source table still associates this exact route and component.
    let bound = false;
    walk(routeModule.source, (n) => {
      if (ts.isCallExpression(n) && n.arguments.some((a) => ts.isIdentifier(a) && a.text === s.symbol) && n.arguments.some((a) => graph.value(a, routeModule).includes(s.route))) bound = true;
      if (ts.isObjectLiteralExpression(n)) {
        const path = n.properties.find((p) => propName(p.name) === 'path');
        if (path?.initializer && graph.value(path.initializer, routeModule).includes(s.route) && n.getText().includes(s.symbol)) bound = true;
      }
      if (ts.isArrayLiteralExpression(n) && n.elements.some((e) => ts.isStringLiteral(e) && e.text === s.route) && n.parent.parent.getText().includes(s.symbol)) bound = true;
    });
    if (!bound && !s.shell) throw new Error(`STALE_SCREEN_BINDING ${s.route} ${s.file} ${s.symbol}`);
    const calls = graph.calls([{ file: s.file, symbol: s.symbol }]);
    screens.push({ ...s, call_sites: calls.length });
    for (const c of calls) {
      let found = operations.filter((o) => o.method === c.method && matches(c.path, o.path));
      if (!c.path.includes(UNKNOWN) && found.some((o) => canonicalPath(o.path) === canonicalPath(c.path))) found = found.filter((o) => canonicalPath(o.path) === canonicalPath(c.path));
      const candidates = found.length ? found : [{ operation: '(no generated operation)', method: c.method, path: c.path.startsWith('/') ? `/api/v1${c.path.replace(/^\/api\/v1/, '')}` : c.path }];
      for (const o of candidates) {
        const exact = entries.filter((e) => e.binding.split(' ')[0] === o.method && canonicalPath(e.binding.split(' ')[1]) === canonicalPath(o.path));
        if (exact.length > 1) throw new Error(`AMBIGUOUS_CATALOGUE_BINDING ${o.method} ${o.path}`);
        const entry = exact[0];
        const inProfile = Boolean(found.length && entry && !entry.deny_only && enabled.has(entry.requirement_id));
        const verdict = !entry ? 'UNCATALOGUED' : inProfile ? 'OK' : 'NOT-ENABLED';
        rows.push({ screen: s.symbol, route: s.route, operation: o.operation, binding: `${o.method} ${o.path.replace(/\{\*\}/g, ':dynamic').replace(/\{([^}]+)\}/g, ':$1')}`, catalogue_id: entry?.catalogue_operation_id ?? null, requirement_id: entry?.requirement_id ?? null, enabled_in_profile: inProfile, verdict, location: c.location, column: c.column, source_path: c.path, expression: c.expression, import_chain: c.import_chain, allowlist_reason: allow.find((a) => a.route === s.route && a.operation === o.operation && a.location === c.location)?.reason ?? null });
      }
    }
  }
  rows.sort((a, b) => `${a.route}\t${a.location}\t${a.operation}`.localeCompare(`${b.route}\t${b.location}\t${b.operation}`));
  for (const a of allow) if (!rows.some((r) => r.route === a.route && r.operation === a.operation && r.location === a.location && r.verdict !== 'OK')) throw new Error(`STALE_ALLOWLIST ${a.route} ${a.operation}`);
  const counts = Object.fromEntries(['OK', 'UNCATALOGUED', 'NOT-ENABLED'].map((v) => [v, rows.filter((r) => r.verdict === v).length]));
  return { schema: 'brightpath.portal-release-calls.v1', profile: 'FIRST_SCHOOL_PORTAL_V1', scope_basis: 'Proposed list A requirement membership only; NOT signed operation admission. The profile document confers no authority. OK is a static scope verdict, never runtime/release approval.', analysis: 'Declaration-level import graph, named/barrel re-exports, lazy imports, runtime module effects and shared shell. All branches and object members of reached declarations are included conservatively; these are potential calls, not observed network requests. Dynamic path segments expand against generated method/path operations; unresolved paths remain findings, including generic transport forwarding sites. Third-party implementation internals are excluded. The explicit scope mapping is a reviewed static analysis input, not an automatically inferred activation manifest.', sources: [PROFILE, SCOPE, OPS, ENTRIES, ALLOW], enabled_requirement_count: enabled.size, catalogue_entry_count: entries.length, counts, failures: rows.filter((r) => r.verdict !== 'OK' && !r.allowlist_reason).length, screens, calls: rows };
}
export function markdown(report) {
  const cell = (v) => String(v ?? '—').replaceAll('|', '\\|').replaceAll('\n', ' ');
  return `# Portal release calls\n\nGenerated by node scripts/check-portal-release-calls.mjs --write.\n\n${report.scope_basis}\n\n${report.analysis}\n\nCounts: ${Object.entries(report.counts).map(([v, n]) => `${v}=${n}`).join(' ')}; unsuppressed failures=${report.failures}. Counts are screen/call-site/generated-operation rows, not unique operations.\n\nShared shell rows apply to every screened route. Scope mappings and reasons are retained in portal-release-calls.scope.json. No route mapping enables a backend operation.\n\n| Screen / route | Operation | Binding | Catalogued? (id) | Enabled in proposed list A? | Verdict | File:line |\n| --- | --- | --- | --- | --- | --- | --- |\n${report.calls.map((r) => `| ${[`${r.screen} / ${r.route}`, r.operation, r.binding, r.catalogue_id, r.enabled_in_profile ? 'yes' : 'no', r.verdict, r.location].map(cell).join(' | ')} |`).join('\n')}\n`;
}
export function main(args = process.argv.slice(2)) {
  const fresh = args.includes('--check-fresh');
  if (fresh && (args.includes('--write') || args.includes('--check'))) throw new Error('USAGE --check-fresh is freshness only; combine it with neither --write nor --check');
  const rootIndex = args.indexOf('--root');
  const root = rootIndex < 0 ? ROOT : resolve(args[rootIndex + 1]);
  const report = census(root);
  const outputs = { '.json': JSON.stringify(report, null, 2) + '\n', '.md': markdown(report) };
  let stale = false;
  for (const [suffix, text] of Object.entries(outputs)) {
    const path = resolve(root, OUTPUT + suffix);
    if (args.includes('--write')) writeFileSync(path, text);
    else if ((fresh || args.includes('--check')) && (!existsSync(path) || readFileSync(path, 'utf8') !== text)) { console.error(`STALE_INVENTORY ${OUTPUT + suffix}`); stale = true; }
  }
  console.log(`portal_release_calls OK=${report.counts.OK} UNCATALOGUED=${report.counts.UNCATALOGUED} NOT-ENABLED=${report.counts['NOT-ENABLED']} failures=${report.failures}`);
  if (!args.includes('--summary')) for (const r of report.calls.filter((r) => r.verdict !== 'OK')) console.log(`${r.verdict} ${r.route} ${r.screen} ${r.operation} ${r.binding} ${r.location}`);
  console.log(`portal_release_calls_inventory ${stale ? 'STALE' : 'CURRENT'}; allowlist_entries=${JSON.parse(readFileSync(resolve(root, ALLOW), 'utf8')).length}`);
  const causes = fresh ? (stale ? ['inventory STALE'] : []) : [...(stale ? ['inventory STALE'] : []), ...(report.failures ? [`findings=${report.failures}`] : [])];
  console.log(`portal_release_calls_exit ${causes.length ? 1 : 0} (${fresh ? 'freshness only' : 'freshness and findings'}): ${causes.join(', ') || 'none'}`);
  return causes.length ? 1 : 0;
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try { process.exitCode = main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
