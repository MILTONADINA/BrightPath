#!/usr/bin/env node
// ADR-007 build-time operation catalogue generator (deterministic, no network,
// no boot of the Nest application, no secrets read).
//
// Enumerates three operation sources and emits one sorted, content-addressed
// JSON document (backend/operation-catalogue.json by default):
//   - backend HTTP routes: static AST scan of every non-spec .ts file under
//     backend/src that declares a @Controller class, composed with the global
//     prefix 'api/v1' (backend/src/app-setup.ts);
//   - Edge Function entrypoints: supabase/functions/<name>/index.ts, excluding
//     '_shared' and dot/underscore directories;
//   - scheduled jobs: the crons[] paths in backend/vercel.json. Each job must
//     resolve to an enumerated backend route, otherwise generation fails.
//
// Auth classes are the statically declared guard names only (no runtime authz
// evaluation). An Edge Function's auth class (INV-VERIFY-367) is either
// derived structurally ('inert': the entrypoint can reach no data, secret or
// provider) or read from scripts/edge-function-auth-classes.json, whose
// deciding_guard must be called in the entrypoint; anything else is emitted as
// 'unclassified' rather than guessed. An auth class is the authentication
// class only: it asserts nothing about authorization or tenant/school scope.
//
// Any construct the scanner cannot read statically (non-literal route/prefix
// argument, duplicate operation id, function directory without index.ts,
// cron path without a matching route) throws. The catalogue fails closed.
//
// Usage:
//   node scripts/generate-operation-catalogue.mjs            # write catalogue
//   node scripts/generate-operation-catalogue.mjs --check    # fail if stale
//   node scripts/generate-operation-catalogue.mjs --out <p>  # write elsewhere

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CATALOGUE_SCHEMA = 'brightpath.operation-catalogue.v1';
export const CATALOGUE_RELATIVE_PATH = 'backend/operation-catalogue.json';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = resolve(SCRIPT_DIR, '..');

const API_PREFIX = 'api/v1';
const HTTP_DECORATORS = new Map([
  ['Get', 'GET'],
  ['Post', 'POST'],
  ['Put', 'PUT'],
  ['Patch', 'PATCH'],
  ['Delete', 'DELETE'],
  ['Head', 'HEAD'],
  ['Options', 'OPTIONS'],
  ['All', 'ALL'],
]);
const AUTH_CLASS_BY_GUARD = [
  ['CronSecretGuard', 'cron-secret'],
  ['ServiceRoleBearerGuard', 'service-role-bearer'],
  ['SupabaseGuard', 'supabase-session'],
];

// Always resolved from this repository's backend workspace, so scanned roots
// (including test fixtures) need no node_modules of their own.
function loadTypeScript() {
  const req = createRequire(join(DEFAULT_ROOT, 'backend', 'package.json'));
  return req('typescript');
}

function toPosix(path) {
  return path.split(sep).join('/');
}

function walkTsFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  )) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') walkTsFiles(full, out);
    } else if (
      entry.isFile() &&
      entry.name.endsWith('.ts') &&
      !entry.name.endsWith('.spec.ts') &&
      !entry.name.endsWith('.repo-contract.test.ts') &&
      !entry.name.endsWith('.d.ts')
    ) {
      out.push(full);
    }
  }
  return out;
}

function decoratorExpressions(ts, node) {
  const decorators = ts.getDecorators ? ts.getDecorators(node) : node.decorators;
  return (decorators ?? []).map((d) => d.expression);
}

// Local names bound to @nestjs/common exports in one source file, so an
// aliased import (`Get as Read`) or a namespace import (`nest.Get`) resolves
// to the canonical decorator name instead of being skipped silently.
function nestImportAliases(ts, sf) {
  const named = new Map();
  const namespaces = new Set();
  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) continue;
    if (stmt.moduleSpecifier.text !== '@nestjs/common') continue;
    const bindings = stmt.importClause?.namedBindings;
    if (!bindings) continue;
    if (ts.isNamespaceImport(bindings)) namespaces.add(bindings.name.text);
    else
      for (const el of bindings.elements)
        named.set(el.name.text, (el.propertyName ?? el.name).text);
  }
  return { named, namespaces };
}

let currentAliases = { named: new Map(), namespaces: new Set() };

function decoratorName(ts, expr) {
  const target = ts.isCallExpression(expr) ? expr.expression : expr;
  if (ts.isIdentifier(target)) return currentAliases.named.get(target.text) ?? target.text;
  if (
    ts.isPropertyAccessExpression(target) &&
    ts.isIdentifier(target.expression) &&
    currentAliases.namespaces.has(target.expression.text)
  )
    return target.name.text;
  return null;
}

function fail(file, ts, node, message) {
  const sf = node.getSourceFile();
  const { line } = sf.getLineAndCharacterOfPosition(node.getStart());
  throw new Error(`${file}:${line + 1}: ${message}`);
}

// First argument must be absent or a string literal. Anything else cannot be
// read statically, so it is rejected rather than guessed.
function stringArg(ts, call, file, node) {
  if (!ts.isCallExpression(call)) return '';
  if (call.arguments.length === 0) return '';
  const first = call.arguments[0];
  if (ts.isStringLiteral(first) || ts.isNoSubstitutionTemplateLiteral(first)) {
    return first.text;
  }
  return fail(file, ts, node, 'route/controller path must be a string literal');
}

function guardNames(ts, exprs) {
  const names = [];
  for (const expr of exprs) {
    if (!ts.isCallExpression(expr) || decoratorName(ts, expr) !== 'UseGuards') continue;
    for (const arg of expr.arguments) {
      if (ts.isIdentifier(arg)) names.push(arg.text);
    }
  }
  return names;
}

function authClassFor(guards) {
  for (const [guard, cls] of AUTH_CLASS_BY_GUARD) {
    if (guards.includes(guard)) return cls;
  }
  return guards.length > 0 ? 'other-guards' : 'none-declared';
}

// Effect cardinality declared on a route with @EffectCardinality('NONE' |
// 'ZERO_OR_ONE'). Absent declaration yields null (the key is then omitted). A
// second declaration or any non-literal/unknown value fails closed.
const EFFECT_CARDINALITY_VALUES = ['NONE', 'ZERO_OR_ONE'];
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
function effectCardinalityFor(ts, exprs, file, node) {
  const declared = exprs.filter(
    (e) => ts.isCallExpression(e) && decoratorName(ts, e) === 'EffectCardinality',
  );
  if (declared.length === 0) return null;
  if (declared.length > 1) fail(file, ts, node, 'EffectCardinality declared more than once');
  const arg = declared[0].arguments[0];
  if (!arg || !ts.isStringLiteral(arg) || !EFFECT_CARDINALITY_VALUES.includes(arg.text)) {
    fail(file, ts, node, 'EffectCardinality must be a NONE or ZERO_OR_ONE string literal');
  }
  return arg.text;
}

function joinRoutePath(...segments) {
  const parts = segments
    .flatMap((s) => s.split('/'))
    .filter((s) => s.length > 0);
  return '/' + parts.join('/');
}

function moduleForSourceFile(srcRoot, file) {
  const rel = toPosix(relative(srcRoot, file));
  const first = rel.split('/')[0];
  return rel.includes('/') ? first : basename(rel, '.ts');
}

// Class names listed in the `controllers` array of any @Module decorator. A
// controller outside this set serves no route, so it must not be catalogued.
// A spread of a same-file const (e.g. a flag-gated route list) contributes the
// class identifiers in its array literals; any other spread fails closed.
// A spread may also name a const imported (unaliased or aliased) from a
// relative module; it then resolves to exactly one exported const array of
// that module. A package import, a re-export chain or an ambiguous
// declaration fails closed.
function constDeclarations(ts, sf, name, exportedOnly) {
  const decls = [];
  const find = (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === name && n.initializer) {
      const statement = n.parent?.parent;
      const exported =
        statement &&
        ts.isVariableStatement(statement) &&
        (ts.getModifiers?.(statement) ?? statement.modifiers ?? []).some(
          (m) => m.kind === ts.SyntaxKind.ExportKeyword,
        );
      if (!exportedOnly || exported) decls.push(n);
    }
    ts.forEachChild(n, find);
  };
  find(sf);
  return decls;
}

function importedConstDeclaration(ts, sf, name) {
  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) continue;
    const bindings = stmt.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    const element = bindings.elements.find((el) => el.name.text === name);
    if (!element) continue;
    const specifier = stmt.moduleSpecifier.text;
    if (!specifier.startsWith('.')) return null;
    const base = resolve(dirname(sf.fileName), specifier);
    const target = [`${base}.ts`, join(base, 'index.ts')].find((f) => existsSync(f));
    if (!target) return null;
    const exportedName = (element.propertyName ?? element.name).text;
    const targetSf = ts.createSourceFile(target, readFileSync(target, 'utf8'), ts.ScriptTarget.Latest, true);
    const decls = constDeclarations(ts, targetSf, exportedName, true);
    return decls.length === 1 ? decls[0] : null;
  }
  return null;
}

function localArrayIdentifiers(ts, sf, rel, name, node) {
  let decls = constDeclarations(ts, sf, name, false);
  if (decls.length === 0) {
    const imported = importedConstDeclaration(ts, sf, name);
    if (imported) decls = [imported];
  }
  if (decls.length !== 1) {
    fail(rel, ts, node, `spread ${name} must resolve to exactly one local or relatively imported exported const`);
  }
  const names = new Set();
  const collect = (n) => {
    if (ts.isArrayLiteralExpression(n)) {
      for (const el of n.elements) if (ts.isIdentifier(el)) names.add(el.text);
    }
    ts.forEachChild(n, collect);
  };
  collect(decls[0].initializer);
  return names;
}

function scanModuleRegistrations(root, ts) {
  const srcRoot = join(root, 'backend', 'src');
  const registered = new Set();
  for (const file of walkTsFiles(srcRoot)) {
    const text = readFileSync(file, 'utf8');
    if (!text.includes('@nestjs/common')) continue;
    const rel = toPosix(relative(root, file));
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    currentAliases = nestImportAliases(ts, sf);
    const visit = (node) => {
      if (ts.isClassDeclaration(node)) {
        for (const expr of decoratorExpressions(ts, node)) {
          if (!ts.isCallExpression(expr) || decoratorName(ts, expr) !== 'Module') continue;
          const meta = expr.arguments[0];
          if (!meta) continue;
          // Release review finding 10: a registration the scanner cannot read
          // must fail closed, never be skipped. A non-literal metadata
          // argument, a spread of another object, a shorthand `controllers`
          // or a computed/string-keyed `controllers` would otherwise register
          // controllers the catalogue never sees.
          if (!ts.isObjectLiteralExpression(meta)) {
            fail(rel, ts, meta, '@Module metadata must be an object literal');
          }
          for (const prop of meta.properties) {
            if (ts.isSpreadAssignment(prop)) {
              fail(rel, ts, prop, '@Module metadata must not spread another object');
            }
            if (ts.isShorthandPropertyAssignment(prop) && prop.name.text === 'controllers') {
              fail(rel, ts, prop, '@Module controllers must be an array literal, not a shorthand property');
            }
            if (!ts.isPropertyAssignment(prop)) continue;
            const key = ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : null;
            if (key === null) {
              fail(rel, ts, prop, '@Module metadata keys must be literal');
            }
            if (key !== 'controllers') continue;
            if (!ts.isArrayLiteralExpression(prop.initializer)) {
              fail(rel, ts, prop, '@Module controllers must be an array literal');
            }
            for (const el of prop.initializer.elements) {
              if (ts.isSpreadElement(el) && ts.isIdentifier(el.expression)) {
                for (const name of localArrayIdentifiers(ts, sf, rel, el.expression.text, el)) {
                  registered.add(name);
                }
                continue;
              }
              if (!ts.isIdentifier(el)) {
                fail(rel, ts, el, '@Module controllers entries must be class identifiers');
              }
              registered.add(el.text);
            }
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return registered;
}

function scanBackendRoutes(root, ts) {
  const srcRoot = join(root, 'backend', 'src');
  const ops = [];
  const controllers = [];
  for (const file of walkTsFiles(srcRoot)) {
    const relFile = toPosix(relative(root, file));
    const text = readFileSync(file, 'utf8');
    // Prefilter on the Nest import, not the literal `@Controller`, so an
    // aliased Controller decorator is still scanned.
    if (!text.includes('@nestjs/common')) continue;
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    currentAliases = nestImportAliases(ts, sf);
    const visit = (node) => {
      if (ts.isClassDeclaration(node)) {
        const classExprs = decoratorExpressions(ts, node);
        const controller = classExprs.find((e) => decoratorName(ts, e) === 'Controller');
        if (controller) {
          controllers.push({ name: node.name ? node.name.text : null, file: relFile });
          const prefix = stringArg(ts, controller, relFile, node);
          const classGuards = guardNames(ts, classExprs);
          const classPublic = classExprs.some((e) => decoratorName(ts, e) === 'Public');
          // A class-level declaration covers every mutating route of the class;
          // a member-level declaration on a route overrides it.
          const classEffect = effectCardinalityFor(ts, classExprs, relFile, node);
          for (const member of node.members) {
            if (!ts.isMethodDeclaration(member)) continue;
            const memberExprs = decoratorExpressions(ts, member);
            for (const expr of memberExprs) {
              const method = HTTP_DECORATORS.get(decoratorName(ts, expr) ?? '');
              if (!method) continue;
              const path = joinRoutePath(prefix, stringArg(ts, expr, relFile, member), '');
              const guards = [...new Set([...classGuards, ...guardNames(ts, memberExprs)])].sort();
              const isPublic =
                classPublic || memberExprs.some((e) => decoratorName(ts, e) === 'Public');
              const effect =
                effectCardinalityFor(ts, memberExprs, relFile, member) ??
                (MUTATING_METHODS.has(method) ? classEffect : null);
              ops.push({
                id: `backend:${method} ${joinRoutePath(API_PREFIX, path)}`,
                surface: 'backend-http',
                method,
                path: joinRoutePath(API_PREFIX, path),
                owning_module: moduleForSourceFile(srcRoot, file),
                auth_class: authClassFor(guards),
                guards,
                public_marker: isPublic,
                ...(effect ? { effect_cardinality: effect } : {}),
                source: relFile,
                controller: node.name ? node.name.text : null,
              });
            }
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return { ops, controllers };
}

export const EDGE_AUTH_CLASSES_RELATIVE_PATH = 'scripts/edge-function-auth-classes.json';
export const EDGE_AUTH_CLASSES_SCHEMA = 'brightpath.edge-function-auth-classes.v1';
// Closed vocabulary for a declared Edge Function authentication class. The
// session class is `edge-supabase-session`, never the backend's
// `supabase-session`: that label means SupabaseGuard decides the route, and the
// G2.5 public-surface census (backend/src/auth/public-surface-census.G25.spec.ts)
// leaves such routes out of its conservative selection. An Edge Function proven
// only by a named call is weaker, so it must stay in the census.
export const EDGE_DECLARED_AUTH_CLASSES = Object.freeze([
  'edge-supabase-session',
  'service-role-bearer',
  'supabase-session-or-service-role-bearer',
  'cron-secret',
  'hmac-shared-secret',
  'provider-callback',
  'webauthn-assertion',
  'none-declared',
]);
// An inert entrypoint may load only these modules (and nothing else), on either
// inert path: ES module imports run before the body's first statement.
const INERT_IMPORTS = new Set([
  '../_shared/release-contained-serve.ts',
  '../_shared/cors.ts',
  '../_shared/retired-edge.ts',
]);
// The only globals an inert entrypoint may name (response construction; no I/O).
const INERT_GLOBALS = new Set(['Response', 'JSON', 'Error', 'undefined', 'console']);
// Refused even when a local of the same name is declared (scope shadowing).
const INERT_FORBIDDEN_IDENTIFIERS = new Set([
  'Deno', 'fetch', 'createClient', 'eval', 'Function', 'globalThis', 'self', 'window',
  'process', 'Reflect', 'Proxy', 'Object', 'WebSocket', 'EventSource', 'Worker',
]);
// Property names that reach a constructor (and so `Function`) from any value.
const INERT_FORBIDDEN_PROPERTIES = new Set(['constructor', 'prototype', '__proto__']);

function loadEdgeAuthDeclarations(root) {
  const path = join(root, EDGE_AUTH_CLASSES_RELATIVE_PATH);
  // Absent declarations classify nothing: every non-inert function stays
  // 'unclassified' (fail closed toward the honest answer).
  if (!existsSync(path)) return new Map();
  const doc = JSON.parse(readFileSync(path, 'utf8'));
  if (doc.schema !== EDGE_AUTH_CLASSES_SCHEMA || !doc.functions || typeof doc.functions !== 'object') {
    throw new Error(`${EDGE_AUTH_CLASSES_RELATIVE_PATH}: schema must be ${EDGE_AUTH_CLASSES_SCHEMA} with a functions object`);
  }
  const out = new Map();
  for (const [name, entry] of Object.entries(doc.functions)) {
    const cls = entry?.auth_class;
    const guard = entry?.deciding_guard;
    if (!EDGE_DECLARED_AUTH_CLASSES.includes(cls)) {
      throw new Error(`${EDGE_AUTH_CLASSES_RELATIVE_PATH}: ${name}: unknown auth_class ${JSON.stringify(cls)}`);
    }
    if (cls === 'none-declared' ? guard !== null : typeof guard !== 'string' || !/^[A-Za-z_$][\w$]*$/.test(guard)) {
      throw new Error(
        `${EDGE_AUTH_CLASSES_RELATIVE_PATH}: ${name}: deciding_guard must be ${cls === 'none-declared' ? 'null for none-declared' : 'an identifier'}`,
      );
    }
    out.set(name, { auth_class: cls, deciding_guard: guard });
  }
  return out;
}

// Every module the entrypoint loads, including `export ... from` re-exports.
// An `import x = require(...)` cannot be read as a literal list: opaque.
function loadedModules(ts, sf) {
  const specifiers = [];
  let opaque = false;
  for (const st of sf.statements) {
    if (ts.isImportEqualsDeclaration(st)) opaque = true;
    const spec =
      ts.isImportDeclaration(st) || (ts.isExportDeclaration(st) && st.moduleSpecifier)
        ? st.moduleSpecifier
        : null;
    if (spec) {
      if (ts.isStringLiteral(spec)) specifiers.push(spec.text);
      else opaque = true;
    }
  }
  return { specifiers, opaque };
}

// Names the entrypoint binds itself: imports, variables, functions, classes,
// parameters (including destructured ones).
function boundNames(ts, sf) {
  const names = new Set();
  const visit = (node) => {
    if (
      (ts.isImportSpecifier(node) || ts.isNamespaceImport(node) || ts.isImportClause(node) ||
        ts.isVariableDeclaration(node) || ts.isFunctionDeclaration(node) ||
        ts.isClassDeclaration(node) || ts.isParameter(node) || ts.isBindingElement(node)) &&
      node.name && ts.isIdentifier(node.name)
    ) {
      names.add(node.name.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return names;
}

// Closed allowlist: every name read in `nodes` is one the entrypoint bound or an
// INERT_GLOBALS member; no computed member access, constructor-reaching
// property, `this`, or dynamic import() is allowed (`import.meta` is).
function namesOnlyClosedSet(ts, sf, nodes) {
  const allowed = boundNames(ts, sf);
  for (const name of INERT_GLOBALS) allowed.add(name);
  let ok = true;
  const visit = (node) => {
    if (!ok) return;
    if (ts.isTypeNode(node) || ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node)) return;
    if (ts.isMetaProperty(node)) return; // import.meta: module metadata, no I/O
    if (
      ts.isElementAccessExpression(node) ||
      node.kind === ts.SyntaxKind.ImportKeyword || // dynamic import()
      node.kind === ts.SyntaxKind.ThisKeyword
    ) {
      ok = false;
      return;
    }
    // `const { constructor } = x` binds a forbidden property as a local, and a
    // computed binding key hides its name: both reach the constructor.
    if (ts.isBindingElement(node)) {
      const key = node.propertyName ?? node.name;
      if (
        ts.isComputedPropertyName(key) ||
        ((ts.isIdentifier(key) || ts.isStringLiteral(key)) && INERT_FORBIDDEN_PROPERTIES.has(key.text))
      ) {
        ok = false;
        return;
      }
    }
    if (ts.isIdentifier(node)) {
      const parent = node.parent;
      const isMemberName =
        (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
        (ts.isPropertyAssignment(parent) && parent.name === node);
      if (isMemberName) {
        if (INERT_FORBIDDEN_PROPERTIES.has(node.text)) ok = false;
      } else if (INERT_FORBIDDEN_IDENTIFIERS.has(node.text) || !allowed.has(node.text)) {
        ok = false;
      }
      return;
    }
    ts.forEachChild(node, visit);
  };
  for (const node of nodes) visit(node);
  return ok;
}

// True when the module's evaluation can reach no data, secret or provider. It
// loads only INERT_IMPORTS modules, and either its first non-import statement
// is a top-level throw that, with every hoisted function declaration, names
// only the closed set, or it
// imports release-contained-serve and its whole body names only the closed set.
function isInertEntrypoint(ts, sf) {
  const { specifiers, opaque } = loadedModules(ts, sf);
  if (opaque || !specifiers.every((spec) => INERT_IMPORTS.has(spec))) return false;
  const body = sf.statements.filter(
    (st) => !ts.isImportDeclaration(st) && !(ts.isExportDeclaration(st) && st.moduleSpecifier),
  );
  // Function declarations are hoisted, so the leading throw can call any of
  // them: they are checked with the throw. Code after the throw never runs.
  if (body.length > 0 && ts.isThrowStatement(body[0])) {
    const hoisted = body.filter((st) => ts.isFunctionDeclaration(st));
    return namesOnlyClosedSet(ts, sf, [body[0], ...hoisted]);
  }
  if (!specifiers.includes('../_shared/release-contained-serve.ts')) return false;
  return namesOnlyClosedSet(ts, sf, body);
}

function callsGuard(ts, sf, guard) {
  let found = false;
  const visit = (node) => {
    if (found) return;
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      if (
        (ts.isIdentifier(callee) && callee.text === guard) ||
        (ts.isPropertyAccessExpression(callee) && callee.name.text === guard)
      ) {
        found = true;
        return;
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

function edgeAuthFor(ts, name, indexPath, declarations) {
  const rel = `supabase/functions/${name}/index.ts`;
  const sf = ts.createSourceFile(indexPath, readFileSync(indexPath, 'utf8'), ts.ScriptTarget.Latest, true);
  const declared = declarations.get(name);
  if (isInertEntrypoint(ts, sf)) {
    if (declared) {
      throw new Error(`${EDGE_AUTH_CLASSES_RELATIVE_PATH}: ${name}: inert entrypoint must not be declared`);
    }
    return { auth_class: 'inert', guards: [] };
  }
  if (!declared) return { auth_class: 'unclassified', guards: [] };
  if (declared.deciding_guard === null) return { auth_class: declared.auth_class, guards: [] };
  if (!callsGuard(ts, sf, declared.deciding_guard)) {
    throw new Error(`${rel}: declared deciding_guard ${declared.deciding_guard} is never called`);
  }
  return { auth_class: declared.auth_class, guards: [declared.deciding_guard] };
}

function scanEdgeFunctions(root, ts) {
  const fnRoot = join(root, 'supabase', 'functions');
  // INV-VERIFY-010: an absent edge-function tree used to answer [], so the
  // catalogue was regenerated (and drift-checked) without those operations
  // while still reading as current.
  if (!existsSync(fnRoot)) {
    throw new Error(`INV-VERIFY-010: required evidence tree is missing: ${fnRoot}`);
  }
  const declarations = loadEdgeAuthDeclarations(root);
  const ops = [];
  for (const entry of readdirSync(fnRoot, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  )) {
    if (!entry.isDirectory()) continue;
    if (entry.name === '_shared' || entry.name.startsWith('_') || entry.name.startsWith('.')) {
      continue;
    }
    const index = join(fnRoot, entry.name, 'index.ts');
    if (!existsSync(index) || !statSync(index).isFile()) {
      throw new Error(`supabase/functions/${entry.name}: directory has no index.ts entrypoint`);
    }
    const auth = edgeAuthFor(ts, entry.name, index, declarations);
    ops.push({
      id: `edge:${entry.name}`,
      surface: 'edge-function',
      method: 'ANY',
      path: `/functions/v1/${entry.name}`,
      owning_module: `supabase/functions/${entry.name}`,
      auth_class: auth.auth_class,
      guards: auth.guards,
      public_marker: false,
      source: `supabase/functions/${entry.name}/index.ts`,
    });
  }
  const scanned = new Set(ops.map((op) => op.id.slice('edge:'.length)));
  const stale = [...declarations.keys()].filter((name) => !scanned.has(name));
  if (stale.length > 0) {
    throw new Error(`${EDGE_AUTH_CLASSES_RELATIVE_PATH}: declares missing Edge Functions: ${stale.join(', ')}`);
  }
  return ops;
}

function scanScheduledJobs(root, routes) {
  const vercelPath = join(root, 'backend', 'vercel.json');
  if (!existsSync(vercelPath)) return [];
  const config = JSON.parse(readFileSync(vercelPath, 'utf8'));
  const crons = Array.isArray(config.crons) ? config.crons : [];
  return crons.map((cron) => {
    const route = routes.find((r) => r.method === 'GET' && r.path === cron.path);
    if (!route) {
      throw new Error(
        `backend/vercel.json cron ${cron.path} has no matching backend GET route`,
      );
    }
    return {
      id: `job:GET ${cron.path}`,
      surface: 'scheduled-job',
      method: 'GET',
      path: cron.path,
      schedule: cron.schedule,
      owning_module: route.owning_module,
      auth_class: route.auth_class,
      guards: route.guards,
      public_marker: route.public_marker,
      source: 'backend/vercel.json',
    };
  });
}

// ADR-007 section 3: a globally unreleased candidate is absent from the
// deployable controllers. A controller kept in source but deliberately left
// unregistered is declared here with its decision reference; it serves no
// route, so it is not catalogued. The set is closed: an undeclared
// unregistered controller still fails generation, and a declared one that a
// @Module registers fails as stale (INV-VERIFY-090).
export const WITHHELD_CONTROLLERS = new Map([
  ['AuthImpersonationController', 'O-05-2: /auth/impersonation/* is absent from the release-1 build'],
  ['OfflinePreloadController', 'feature 69 FR-001: GET /offline/preload is owned by LmsOfflineManifestController'],
  ['BrowserSupportElevationController', 'SEC-039 / O-05-2: browser support elevation is deliberately not registered in AuthModule; release-1 support stays absent'],
]);

// Sorts by id (code-unit order) and rejects duplicate ids: an accidental
// duplicate or repeated binding fails closed.
// ADR-007 D-CP-1: the externally invocable release-authority control-plane
// operations are catalogue ids (`catalogue_operation_id`) but not HTTP routes,
// so they are read from the one closed source list
// (RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS) instead of a controller. The
// boot policy verifier refuses CONTROL_PLANE_NOT_CATALOGUED unless every one is
// here. A non-literal element, or a list that cannot be found, fails closed.
const CONTROL_PLANE_SOURCE = 'backend/src/release-authority/release-authority.types.ts';
const CONTROL_PLANE_LIST = 'RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS';
function scanControlPlaneOperations(root, ts) {
  const file = join(root, CONTROL_PLANE_SOURCE);
  if (!existsSync(file)) return [];
  const sf = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const decls = constDeclarations(ts, sf, CONTROL_PLANE_LIST, true);
  if (decls.length !== 1) throw new Error(`${CONTROL_PLANE_SOURCE}: expected one exported ${CONTROL_PLANE_LIST}`);
  let init = decls[0].initializer;
  while (ts.isAsExpression(init) || ts.isParenthesizedExpression(init)) init = init.expression;
  if (!ts.isArrayLiteralExpression(init)) throw new Error(`${CONTROL_PLANE_SOURCE}: ${CONTROL_PLANE_LIST} must be an array literal`);
  const ops = [];
  for (const el of init.elements) {
    if (!ts.isStringLiteral(el)) throw new Error(`${CONTROL_PLANE_SOURCE}: ${CONTROL_PLANE_LIST} element must be a string literal`);
    if (!el.text.startsWith('control-plane:')) continue; // backend:* probes are already catalogued as routes
    ops.push({
      id: el.text,
      surface: 'control-plane',
      method: 'INTERNAL',
      path: el.text.slice('control-plane:'.length),
      owning_module: 'release-authority',
      auth_class: 'release-authority-control',
      guards: [],
      public_marker: false,
      source: CONTROL_PLANE_SOURCE,
    });
  }
  return ops;
}

export function enumerateOperations(root = DEFAULT_ROOT) {
  const ts = loadTypeScript();
  const { ops: routes, controllers } = scanBackendRoutes(root, ts);
  const registered = scanModuleRegistrations(root, ts);
  for (const controller of controllers) {
    if (!controller.name) {
      throw new Error(`${controller.file}: @Controller class must be named`);
    }
    const withheld = WITHHELD_CONTROLLERS.has(controller.name);
    if (withheld && registered.has(controller.name)) {
      throw new Error(
        `${controller.file}: controller ${controller.name} is declared withheld but is registered in a @Module`,
      );
    }
    if (!withheld && !registered.has(controller.name)) {
      throw new Error(
        `${controller.file}: controller ${controller.name} is not registered in any @Module controllers array`,
      );
    }
  }
  const withheldSources = new Set(
    controllers.filter((c) => WITHHELD_CONTROLLERS.has(c.name)).map((c) => `${c.file}#${c.name}`),
  );
  const deployable = routes.filter((op) => !withheldSources.has(`${op.source}#${op.controller}`));
  for (const op of routes) delete op.controller;
  const ops = [
    ...deployable,
    ...scanEdgeFunctions(root, ts),
    ...scanScheduledJobs(root, deployable),
    ...scanControlPlaneOperations(root, ts),
  ];
  ops.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  // Every duplicate is reported at once (each one is a shadowed binding: the
  // router serves only the first registration), so one run lists the whole
  // repair set instead of the first collision.
  const duplicates = [];
  for (let i = 1; i < ops.length; i += 1) {
    if (ops[i].id === ops[i - 1].id) {
      duplicates.push(`${ops[i].id} (${ops[i - 1].source}, ${ops[i].source})`);
    }
  }
  if (duplicates.length > 0) {
    throw new Error(`duplicate catalogue operation id: ${duplicates.join('; ')}`);
  }
  // The router matches by shape, not by parameter name: `:id` and `:ref` in
  // the same position are one route, so the second registration is shadowed
  // exactly like a textual duplicate.
  const byShape = new Map();
  const shapeDuplicates = [];
  for (const op of ops) {
    if (!op.id.startsWith('backend:')) continue;
    const space = op.id.indexOf(' ');
    const shape = op.id.slice(0, space) + op.id.slice(space).replace(/\/:[A-Za-z0-9_]+/g, '/:param');
    const first = byShape.get(shape);
    if (first) shapeDuplicates.push(`${first.id} (${first.source}) ~ ${op.id} (${op.source})`);
    else byShape.set(shape, op);
  }
  if (shapeDuplicates.length > 0) {
    throw new Error(`duplicate route shape (parameter names differ): ${shapeDuplicates.join('; ')}`);
  }
  return ops;
}

export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export function digestOperations(operations) {
  return `sha256:${createHash('sha256').update(canonicalJson(operations)).digest('hex')}`;
}

export function buildCatalogue(operations) {
  return {
    schema: CATALOGUE_SCHEMA,
    digest: digestOperations(operations),
    count: operations.length,
    // Operations whose auth class is not declared in the repo (today: every
    // Edge Function). Reported explicitly so the gap is never silent.
    unclassified_count: operations.filter((op) => op.auth_class === 'unclassified').length,
    operations,
  };
}

export function serializeCatalogue(catalogue) {
  return `${JSON.stringify(catalogue, null, 2)}\n`;
}

// Compares an expected (source-derived) operation list with a catalogue's list.
// Returns ids missing from the catalogue, ids the catalogue lists that no
// longer exist, and ids whose recorded fields differ.
export function diffCatalogue(expected, catalogueOps) {
  const exp = new Map(expected.map((op) => [op.id, op]));
  const got = new Map(catalogueOps.map((op) => [op.id, op]));
  const missing = [...exp.keys()].filter((id) => !got.has(id)).sort();
  const stale = [...got.keys()].filter((id) => !exp.has(id)).sort();
  const changed = [...exp.keys()]
    .filter((id) => got.has(id) && canonicalJson(exp.get(id)) !== canonicalJson(got.get(id)))
    .sort();
  return { missing, stale, changed };
}

function main(argv) {
  const check = argv.includes('--check');
  const outIndex = argv.indexOf('--out');
  const out =
    outIndex >= 0 ? resolve(argv[outIndex + 1]) : join(DEFAULT_ROOT, CATALOGUE_RELATIVE_PATH);
  const catalogue = buildCatalogue(enumerateOperations(DEFAULT_ROOT));
  const text = serializeCatalogue(catalogue);
  if (check) {
    const committed = existsSync(out) ? readFileSync(out, 'utf8') : '';
    if (committed !== text) {
      console.error(`STALE: ${toPosix(relative(DEFAULT_ROOT, out))} does not match source`);
      process.exitCode = 1;
      return;
    }
  } else {
    writeFileSync(out, text);
  }
  console.log(
    `${catalogue.digest} count=${catalogue.count} unclassified=${catalogue.unclassified_count} ${check ? 'check' : 'written'}`,
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2));
}
