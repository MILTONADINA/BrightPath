/**
 * The operations one screen can call, derived from its source (no hand list).
 * Reuses the module resolver and path evaluator of the portal release-call
 * census, but follows references more narrowly than the census does:
 *  - `api.method` on an object literal follows only that method;
 *  - a module is never pulled in for its side effects alone;
 *  - the shared transport (session, CSRF, step-up) is not a screen operation.
 * Every branch of a followed hook or function counts: these are the calls the
 * screen's handlers can make, not an observed request log.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import ts from 'typescript';
import { SourceGraph } from '../../../../../scripts/check-portal-release-calls.mjs';
import { loadCatalogueEntries } from '../../../../../scripts/check-release-catalogue.mjs';

const TRANSPORT = [
  'apps/portal/src/lib/api/backend-api-client.ts',
  'apps/portal/src/lib/api/backendApi.ts',
  'apps/portal/src/lib/bff/',
  'apps/portal/src/lib/web-session/',
  'apps/portal/src/lib/api/auth/bff-mfa-http.ts',
  'apps/portal/src/routes/',
];

const unwrap = (n) => {
  while (n && (ts.isAsExpression(n) || ts.isParenthesizedExpression(n) || ts.isSatisfiesExpression(n) || ts.isNonNullExpression(n))) n = n.expression;
  return n;
};

function walk(node, fn) {
  if (!node || ts.isTypeNode(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) return;
  fn(node);
  ts.forEachChild(node, (child) => walk(child, fn));
}

/**
 * The generated client publishes `/api/v1/...` and the transport owns that
 * prefix, so screens strip it: `operation.path.replace(/^\/api\/v1/, '')`, and
 * fill its parameters: `.replace('{tenantId}', id)`. The census evaluator cannot
 * follow either call and would report a published operation as
 * `UNPUBLISHED GET {*}`; this one reads any chain of them as the path it names.
 */
class ScreenGraph extends SourceGraph {
  value(node, m, seen = new Set()) {
    const n = unwrap(node);
    if (n && ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)
      && n.expression.name.text === 'replace') {
      const [from, to] = n.arguments;
      // `this.value`, not `super.value`: the receiver may itself be a `replace` call.
      if (from?.getText() === '/^\\/api\\/v1/' && to?.text === '') {
        return this.value(n.expression.expression, m, seen).map((path) => path.replace(/^\/api\/v1/, ''));
      }
      // A filled path parameter is still that parameter.
      if (from && ts.isStringLiteral(from) && /^\{\w+\}$/.test(from.text)) {
        return this.value(n.expression.expression, m, seen).map((path) => path.replace(from.text, '{*}'));
      }
    }
    return super.value(node, m, seen);
  }
}

function reachable(graph, root, file) {
  const nodes = [];
  const seen = new Set();
  const inTransport = (m) => TRANSPORT.some((p) => relative(root, m.path).startsWith(p));
  const visit = (m, node) => {
    const id = `${m.path}:${node.pos}`;
    if (seen.has(id) || inTransport(m)) return;
    seen.add(id);
    nodes.push({ m, node });
    walk(node, (n) => {
      if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword && ts.isStringLiteral(n.arguments[0])) {
        const target = graph.resolve(m.path, n.arguments[0].text);
        if (target) {
          const mod = graph.module(target);
          for (const name of mod.exports.keys()) symbol(mod, name);
        }
      }
      if (!ts.isIdentifier(n) || n === node.name) return;
      const parent = n.parent;
      if (ts.isPropertyAccessExpression(parent) && parent.name === n) return;
      if ((ts.isPropertyAssignment(parent) || ts.isMethodDeclaration(parent) || ts.isBindingElement(parent)) && parent.name === n) return;
      if (ts.isJsxAttribute(parent)) return;
      const member = ts.isPropertyAccessExpression(parent) && parent.expression === n ? parent.name.text : null;
      const imported = m.imports.get(n.text);
      if (imported) symbol(graph.module(imported.target), imported.name, member);
      else if (m.locals.has(n.text)) follow(m, m.locals.get(n.text), member);
    });
  };
  const follow = (m, node, member) => {
    const value = unwrap(node.initializer);
    if (member && value && ts.isObjectLiteralExpression(value) && !value.properties.some(ts.isSpreadAssignment)) {
      const property = value.properties.find((p) => p.name?.text === member);
      if (property) return visit(m, property);
    }
    visit(m, node);
  };
  const symbol = (m, name, member = null) => {
    const found = graph.declaration(m, name === '*' ? (member ?? 'default') : name);
    if (found) follow(found.m, found.node, name === '*' ? null : member);
  };
  symbol(graph.module(resolve(root, file)), 'default');
  if (!nodes.length) throw new Error(`UNRESOLVED_SCREEN ${file}`);
  return nodes;
}

/** `METHOD /path` call sites reachable from the screen's default export. */
export function screenCallSites(root, file) {
  const graph = new ScreenGraph(root);
  const nodes = reachable(graph, root, file);
  for (let round = 0; round < 8; round += 1) {
    let changed = false;
    for (const { m, node } of nodes) walk(node, (n) => {
      if (!ts.isCallExpression(n) || !ts.isIdentifier(n.expression)) return;
      const d = graph.lexical(n.expression, m, n.expression.text);
      const fn = unwrap(d?.node.initializer ?? d?.node);
      if (!fn || !ts.isFunctionLike(fn)) return;
      fn.parameters.forEach((p, i) => {
        const key = `${d.m.path}:${p.pos}`;
        const known = graph.parameterValues.get(key) ?? new Set();
        for (const value of graph.value(n.arguments[i], m)) {
          if (value !== '{*}' && !known.has(value)) { known.add(value); changed = true; }
        }
        graph.parameterValues.set(key, known);
      });
    });
    if (!changed) break;
    if (round === 7) throw new Error(`PATH_PROPAGATION_DID_NOT_CONVERGE ${file}`);
  }
  // A correction screen names its aggregate in a `*_CORRECTION_AGGREGATE` constant.
  const aggregates = nodes.flatMap(({ node }) => (
    node.name?.text?.endsWith('_CORRECTION_AGGREGATE') && node.initializer ? [node.initializer.text] : []
  ));
  const calls = [];
  for (const { m, node } of nodes) walk(node, (n) => {
    // No argument: an injected `fetcher()` whose transport is counted where it is built.
    if (!ts.isCallExpression(n) || !n.arguments.length || forwards(n)) return;
    const call = graph.httpCall(m, n);
    if (!call) return;
    const paths = call.paths.flatMap((path) => (
      path === '/{*}/{*}/corrections' && aggregates.length
        ? aggregates.map((aggregate) => `/${aggregate}/{*}/corrections`) : [path]
    ));
    for (const method of call.methods) for (const path of paths) {
      // A wholly unknown path is the caller's `post(path)`; its builder is counted where built.
      if (path === '{*}' && paths.length > 1) continue;
      calls.push({ method, path, location: graph.location(m, n).replace('apps/portal/src/', '') });
    }
  });
  return calls;
}

/** `{ get: (url) => backendApi.get(url) }`: an adapter, not a call of its own. */
function forwards(call) {
  const fn = call.parent;
  const first = call.arguments[0];
  return Boolean(fn && ts.isArrowFunction(fn) && ts.isPropertyAssignment(fn.parent) && first
    && ts.isIdentifier(first) && fn.parameters.some((p) => p.name.getText() === first.text));
}

// A trailing unknown glued to a segment is a query string, not part of the path.
const canonical = (path) => (path.startsWith('/api/v1/') ? path : `/api/v1${path}`)
  .split('?')[0].replace(/:[A-Za-z_]\w*/g, '{*}').replace(/\{[^}]+\}/g, '{*}').replace(/([^/])\{\*\}$/, '$1');

/** The operations published through the generated client. */
export function publishedOperations(root) {
  const text = readFileSync(resolve(root, 'packages/shared/src/api/generated/operations.ts'), 'utf8');
  return text.split(/\n {2}(?=[A-Za-z0-9_]+: \{)/).flatMap((block) => {
    const name = block.match(/^([A-Za-z0-9_]+): \{/);
    const method = block.match(/method: '([A-Z]+)'/);
    const path = block.match(/path: '([^']+)'/);
    return name && method && path ? [{ operation: name[1], method: method[1], path: path[1] }] : [];
  });
}

/**
 * Operation names the screen calls, sorted. A call that matches no published
 * operation is kept as `UNPUBLISHED METHOD path`, so it cannot disappear.
 */
export function screenOperations(root, file, published = publishedOperations(root)) {
  const names = new Set();
  for (const call of screenCallSites(root, file)) {
    // Exact shape only: a literal segment never matches a parameter, or the reverse.
    const found = published.filter((o) => o.method === call.method && canonical(o.path) === canonical(call.path));
    if (found.length) for (const o of found) names.add(o.operation);
    else names.add(`UNPUBLISHED ${call.method} ${call.path}`);
  }
  return [...names].sort();
}

/** The catalogue requirement of a published operation, or null when uncatalogued. */
export function catalogueRequirements(root) {
  const entries = loadCatalogueEntries(resolve(root, 'backend/src/release-catalogue/release-catalogue.entries.ts'), root);
  const published = publishedOperations(root);
  return (name) => {
    const operation = published.find((o) => o.operation === name);
    if (!operation) return null;
    const entry = entries.find((e) => {
      const [method, path] = e.binding.split(' ');
      return method === operation.method && canonical(path) === canonical(operation.path);
    });
    return entry && !entry.deny_only ? entry.requirement_id : null;
  };
}

/** Capability lists of every `@SchoolCapability` controller method (class level when the method has none). */
function declaredCapabilities(root) {
  const methods = new Map();
  const listed = (node) => {
    for (const decorator of ts.getDecorators(node) ?? []) {
      const call = decorator.expression;
      if (!ts.isCallExpression(call) || call.expression.getText() !== 'SchoolCapability') continue;
      // A list built from a constant is not read here; asking about that route is refused.
      const spread = call.arguments.find((a) => !ts.isStringLiteral(a));
      return spread ? { unreadable: spread.getText() } : call.arguments.map((a) => a.text);
    }
    return null;
  };
  const parse = (file) => {
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    for (const statement of source.statements) {
      if (!ts.isClassDeclaration(statement) || !statement.name) continue;
      for (const member of statement.members) {
        if (!ts.isMethodDeclaration(member)) continue;
        methods.set(`${statement.name.text}_${member.name.getText()}`, listed(member) ?? listed(statement));
      }
    }
  };
  const visit = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = resolve(dir, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (/\.controller[\w.-]*\.ts$/.test(entry.name) && !/\.(spec|test)[\w.-]*\.ts$/.test(entry.name)) parse(path);
    }
  };
  visit(resolve(root, 'backend/src'));
  return methods;
}

/** The capabilities the route of a published operation accepts (any one suffices), or null when it names none. */
export function routeCapabilities(root) {
  const methods = declaredCapabilities(root);
  return (name) => {
    const found = methods.get(name) ?? null;
    if (found && !Array.isArray(found)) throw new Error(`UNREADABLE_CAPABILITY ${name} ${found.unreadable}`);
    return found;
  };
}

/** The capabilities `ROLE_CAPABILITIES` gives a first-school role, read from the backend source. */
export function roleCapabilities(root, role) {
  const file = resolve(root, 'backend/src/auth/role-grants/first-school-role.catalogue.ts');
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const frozen = (node) => {
    const inner = unwrap(node);
    return inner && ts.isCallExpression(inner) ? unwrap(inner.arguments[0]) : inner;
  };
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (declaration.name.getText() !== 'ROLE_CAPABILITIES') continue;
      const entry = frozen(declaration.initializer).properties.find((p) => p.name?.getText() === role);
      const list = entry && frozen(entry.initializer);
      if (list && ts.isArrayLiteralExpression(list) && list.elements.every(ts.isStringLiteral)) {
        return list.elements.map((element) => element.text);
      }
    }
  }
  throw new Error(`UNREADABLE_ROLE ${role}`);
}
