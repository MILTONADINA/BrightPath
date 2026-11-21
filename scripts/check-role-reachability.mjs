#!/usr/bin/env node
/**
 * INV-AUTHZ-002 — every assignable role MUST be reachable.
 *
 * A role the product can assign but no boundary admits gives its holder a 403
 * on the very workflow the role exists for. `university_bursar` was inert
 * across 29 controllers and `instructor` could not reach the TVET dashboard;
 * both were found by a human reading a report, not by a gate. This checker
 * makes the property mechanical in two directions:
 *
 *   backend reachability  For every assignable (staff) role, at least one
 *                         backend controller `@Roles(...)` must admit it after
 *                         normalising aliases and expanding role implications.
 *                         Decorator arguments are resolved statically: string
 *                         literals, `UserRole`/`APP_ROLES` members, role
 *                         constant arrays, `getStaffRoles()`, and the
 *                         capability-grant maps controllers spread into
 *                         `@Roles(...)`. An argument shape the resolver does
 *                         not understand is a FAIL, never a silent pass — the
 *                         check refuses a decorator it cannot read rather than
 *                         counting it as empty (and therefore satisfied).
 *
 *   alias parity          Every DIRECT Edge handler that decides access by
 *                         matching a raw role string against a literal role
 *                         set must accept the canonical aliases of every role
 *                         in that set. A set holding `bursar` but not
 *                         `university_bursar` reproduces the clause's own
 *                         falsifier: the Edge gate rejects the alias for the
 *                         same finance workflow the backend admits. A handler
 *                         that compares a `normalizeRole(...)` result is
 *                         canonical for every alias and needs no spelling.
 *
 * Existing violations live in scripts/role-reachability-baseline.json. The
 * gate has no write mode: entries can only be deleted by hand once fixed, a
 * stale entry fails, and the pinned ceiling can shrink but never grow.
 *
 * Usage:
 *   node scripts/check-role-reachability.mjs
 *   node scripts/check-role-reachability.mjs --selftest
 *   node scripts/check-role-reachability.mjs --backend-dir <dir> --functions-dir <dir>
 *   node scripts/check-role-reachability.mjs --root <scratch tree>
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BACKEND_DIR = 'backend/src';
const FUNCTIONS_DIR = 'supabase/functions';
const BASELINE_FILE = 'scripts/role-reachability-baseline.json';

/**
 * INV-VERIFY-002: one floor per walked root. A walk that finds nothing is not
 * a pass, and one aggregate floor lets a missing root hide behind a healthy
 * sibling.
 */
export const FLOORS = Object.freeze({
  backendFiles: 1_500,
  controllers: 200,
  edgeFiles: 200,
});

/** An expression this resolver cannot read. Never treated as "no roles". */
export class Unresolved extends Error {}

/** Root that every reported path is relative to (the repo, or a fixture). */
let LABEL_ROOT = REPO_ROOT;

// ------------------------------------------------------------------- sources

const sourceCache = new Map();

function load(filePath) {
  if (!sourceCache.has(filePath)) {
    const text = readFileSync(filePath, 'utf8');
    sourceCache.set(filePath, {
      path: filePath,
      text,
      sf: ts.createSourceFile(
        filePath,
        text,
        ts.ScriptTarget.Latest,
        true,
        filePath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
      ),
    });
  }
  return sourceCache.get(filePath);
}

export function walkFiles(root, accepts) {
  const found = [];
  const visit = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
        visit(path);
      } else if (accepts(entry.name)) {
        found.push(path);
      }
    }
  };
  visit(root);
  return found.sort();
}

/** Top-level declarations and imports of one module. */
function moduleIndex(file) {
  if (file.index) return file.index;
  const bindings = new Map();
  const imports = new Map();
  const reExports = [];
  for (const statement of file.sf.statements) {
    if (ts.isImportDeclaration(statement) && statement.importClause) {
      const spec = statement.moduleSpecifier.text;
      const clause = statement.importClause;
      if (clause.name) imports.set(clause.name.text, { spec, name: 'default' });
      const named = clause.namedBindings;
      if (named && ts.isNamespaceImport(named)) {
        imports.set(named.name.text, { spec, name: '*' });
      } else if (named) {
        for (const element of named.elements) {
          imports.set(element.name.text, {
            spec,
            name: (element.propertyName ?? element.name).text,
          });
        }
      }
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name) && declaration.initializer) {
          bindings.set(declaration.name.text, {
            kind: 'var',
            node: declaration.initializer,
            path: file.path,
          });
        }
      }
    } else if (ts.isExportDeclaration(statement) && statement.moduleSpecifier) {
      const spec = statement.moduleSpecifier.text;
      if (!statement.exportClause) {
        reExports.push({ spec, name: null });
      } else if (ts.isNamedExports(statement.exportClause)) {
        for (const element of statement.exportClause.elements) {
          reExports.push({
            spec,
            name: (element.propertyName ?? element.name).text,
          });
        }
      }
    } else if (ts.isFunctionDeclaration(statement) && statement.name && statement.body) {
      bindings.set(statement.name.text, {
        kind: 'fn',
        node: statement,
        path: file.path,
      });
    }
  }
  file.index = { bindings, imports, reExports };
  return file.index;
}

function resolveModule(fromPath, spec, roots) {
  const base = resolve(dirname(fromPath), spec);
  const candidates = [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')];
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  const where = roots.map((root) => relative(LABEL_ROOT, root)).join(', ');
  if (!roots.some((root) => base.startsWith(resolve(root)))) {
    throw new Unresolved(
      `import \`${spec}\` from ${relative(LABEL_ROOT, fromPath)} leaves the scanned trees (${where})`,
    );
  }
  throw new Unresolved(
    `import \`${spec}\` from ${relative(LABEL_ROOT, fromPath)} does not resolve to a source file`,
  );
}

/** Resolve a name in one module, following imports (never a bare guess). */
function lookup(name, filePath, roots, seen = new Set()) {
  const key = `${filePath}::${name}`;
  if (seen.has(key)) throw new Unresolved(`circular resolution of \`${name}\``);
  seen.add(key);
  const file = load(filePath);
  const index = moduleIndex(file);
  if (index.bindings.has(name)) return index.bindings.get(name);
  const imported = index.imports.get(name);
  if (!imported) {
    // A barrel (`export * from './core'`) is a real boundary: follow it rather
    // than reporting a name that resolves through it as unreadable.
    for (const reExport of index.reExports) {
      if (reExport.name !== null && reExport.name !== name) continue;
      const target = resolveModule(filePath, reExport.spec, roots);
      try {
        return lookup(name, target, roots, seen);
      } catch (error) {
        if (!(error instanceof Unresolved)) throw error;
      }
    }
    throw new Unresolved(
      `\`${name}\` is not declared or imported in ${relative(LABEL_ROOT, filePath)}`,
    );
  }
  const target = resolveModule(filePath, imported.spec, roots);
  if (imported.name === '*') return { kind: 'namespace', path: target };
  return lookup(imported.name, target, roots, seen);
}

// -------------------------------------------------------------- role algebra

function stripWrappers(node) {
  let current = node;
  for (;;) {
    if (
      ts.isParenthesizedExpression(current) ||
      ts.isAsExpression(current) ||
      ts.isSatisfiesExpression?.(current) ||
      ts.isNonNullExpression(current) ||
      ts.isTypeAssertionExpression(current)
    ) {
      current = current.expression;
    } else {
      return current;
    }
  }
}

function literalText(node) {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  return null;
}

/**
 * Evaluate an expression to the SET of role strings it can contribute. Every
 * unreadable shape throws, so the caller reports it instead of assuming an
 * empty (and therefore satisfied) result.
 */
export function evaluateRoles(node, ctx, seen = new Set()) {
  const current = stripWrappers(node);
  const roles = new Set();
  const add = (other) => {
    for (const role of other) roles.add(role);
  };

  if (ts.isSpreadElement(current)) return evaluateRoles(current.expression, ctx, seen);
  if (ts.isArrayLiteralExpression(current)) {
    for (const element of current.elements) add(evaluateRoles(element, ctx, seen));
    return roles;
  }
  const single = literalText(current);
  if (single !== null) {
    roles.add(single);
    return roles;
  }
  if (ts.isIdentifier(current)) {
    if (ctx.env?.has(current.text)) {
      for (const value of ctx.env.get(current.text)) roles.add(value);
      return roles;
    }
    if (ctx.locals?.has(current.text)) {
      return evaluateRoles(ctx.locals.get(current.text), ctx, seen);
    }
    const binding = lookup(current.text, ctx.path, ctx.roots);
    if (binding.kind === 'var') {
      return evaluateRoles(binding.node, { ...ctx, path: binding.path }, seen);
    }
    throw new Unresolved(
      `\`${current.text}\` is a ${binding.kind}, not a role value, in ${relative(LABEL_ROOT, ctx.path)}`,
    );
  }
  if (ts.isConditionalExpression(current)) {
    add(evaluateRoles(current.whenTrue, ctx, seen));
    add(evaluateRoles(current.whenFalse, ctx, seen));
    return roles;
  }
  if (ts.isBinaryExpression(current)) {
    const op = current.operatorToken.kind;
    if (
      op === ts.SyntaxKind.QuestionQuestionToken ||
      op === ts.SyntaxKind.BarBarToken ||
      op === ts.SyntaxKind.AmpersandAmpersandToken
    ) {
      add(evaluateRoles(current.left, ctx, seen));
      add(evaluateRoles(current.right, ctx, seen));
      return roles;
    }
    throw new Unresolved(`unsupported operator in \`${current.getText()}\``);
  }
  if (ts.isPropertyAccessExpression(current)) {
    const map = evaluateRoleMap(current.expression, ctx, seen);
    const key = current.name.text;
    if (!map.has(key)) {
      throw new Unresolved(
        `\`${current.getText()}\` reads \`${key}\` from a role map that does not declare it`,
      );
    }
    add(map.get(key));
    return roles;
  }
  if (ts.isElementAccessExpression(current)) {
    const map = evaluateRoleMap(current.expression, ctx, seen);
    for (const key of evaluateKeys(current.argumentExpression, ctx)) {
      add(map.get(key) ?? new Set());
    }
    return roles;
  }
  if (
    ts.isNewExpression(current) &&
    ts.isIdentifier(stripWrappers(current.expression)) &&
    stripWrappers(current.expression).text === 'Set'
  ) {
    const [argument] = current.arguments ?? [];
    if (!argument) throw new Unresolved('`new Set()` with no argument');
    return evaluateRoles(argument, ctx, seen);
  }
  if (ts.isCallExpression(current)) return evaluateCall(current, ctx, seen);
  throw new Unresolved(`unsupported role expression \`${current.getText()}\``);
}

/**
 * Keys of an element access (a capability id, an operation constant): any
 * expression whose values resolve to strings — literal, `OPS.NAME`, or a
 * constant array member. Unreadable shapes throw.
 */
function evaluateKeys(node, ctx) {
  const keys = [...evaluateRoles(node, ctx)];
  if (keys.length === 0) throw new Unresolved(`unresolved capability key \`${node.getText()}\``);
  return keys.map((key) => String(key));
}

/** A role MAP: object literal whose values are role sets (APP_ROLES, grants). */
export function evaluateRoleMap(node, ctx, seen) {
  const current = stripWrappers(node);
  // `Object.freeze(...)` / `Object.assign({}, ...)` are the same map with a
  // protection wrapper; the contents are still statically readable.
  if (
    ts.isCallExpression(current) &&
    ts.isPropertyAccessExpression(stripWrappers(current.expression)) &&
    ts.isIdentifier(stripWrappers(stripWrappers(current.expression).expression)) &&
    stripWrappers(stripWrappers(current.expression).expression).text === 'Object' &&
    ['freeze', 'assign', 'seal'].includes(stripWrappers(current.expression).name.text)
  ) {
    const [argument] = current.arguments ?? [];
    if (!argument) throw new Unresolved('`Object.freeze()` with no argument');
    if (
      stripWrappers(current.expression).name.text === 'assign' &&
      current.arguments.length > 1
    ) {
      throw new Unresolved('`Object.assign` over several maps is not one role map');
    }
    return evaluateRoleMap(argument, ctx, seen);
  }
  if (ts.isIdentifier(current)) {
    const binding = lookup(current.text, ctx.path, ctx.roots);
    if (binding.kind === 'var') {
      return evaluateRoleMap(binding.node, { ...ctx, path: binding.path }, seen);
    }
    throw new Unresolved(`\`${current.text}\` is not a role map`);
  }
  if (!ts.isObjectLiteralExpression(current)) {
    throw new Unresolved(`\`${current.getText()}\` is not a role map`);
  }
  const map = new Map();
  for (const property of current.properties) {
    if (ts.isPropertyAssignment(property)) {
      let key = null;
      if (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) {
        key = property.name.text;
      } else if (ts.isComputedPropertyName(property.name)) {
        key = [...evaluateRoles(property.name.expression, ctx, seen)][0] ?? null;
      }
      if (key === null) throw new Unresolved('computed object key in a role map');
      map.set(key, evaluateRoles(property.initializer, ctx, seen));
    } else if (ts.isShorthandPropertyAssignment(property)) {
      map.set(property.name.text, evaluateRoles(property.name, ctx, seen));
    } else {
      throw new Unresolved(`unsupported member in a role map (\`${property.getText()}\`)`);
    }
  }
  return map;
}

function collectReturnExpressions(body) {
  if (ts.isArrowFunction(body) && !ts.isBlock(body.body)) return [body.body];
  const returns = [];
  const visit = (node) => {
    if (ts.isReturnStatement(node) && node.expression) returns.push(node.expression);
    ts.forEachChild(node, (child) => {
      if (child !== body && ts.isFunctionLike(child)) return;
      visit(child);
    });
  };
  visit(body);
  return returns;
}

function evaluateFunction(fn, ctx, args, seen) {
  const env = new Map();
  const parameters = fn.parameters ?? [];
  for (let index = 0; index < parameters.length; index += 1) {
    const parameter = parameters[index];
    if (!ts.isIdentifier(parameter.name)) continue;
    const rest = parameter.dotDotDotToken !== undefined;
    const values = rest ? args.slice(index).flat() : (args[index] ?? []).slice();
    env.set(parameter.name.text, new Set(values));
  }
  const body = fn.body;
  if (!body) throw new Unresolved('function without a body');
  // Function-local constants (`const roles = MAP[capability]`) are part of the
  // expression the decorator ultimately spreads; resolve them in place.
  const locals = new Map();
  const visitLocals = (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      if (!locals.has(node.name.text)) locals.set(node.name.text, node.initializer);
    }
    ts.forEachChild(node, (child) => {
      if (ts.isFunctionLike(child)) return;
      visitLocals(child);
    });
  };
  visitLocals(body);
  const returns = collectReturnExpressions(body);
  if (returns.length === 0) throw new Unresolved('function returns no role expression');
  const roles = new Set();
  for (const expression of returns) {
    for (const role of evaluateRoles(expression, { ...ctx, env, locals }, seen)) roles.add(role);
  }
  return roles;
}

function evaluateCall(node, ctx, seen) {
  const callee = stripWrappers(node.expression);
  const args = node.arguments ?? [];
  const roles = new Set();

  if (ts.isIdentifier(callee)) {
    if (callee.text === 'getStaffRoles' || callee.text === 'getAllRoles') {
      // A blanket "every staff role" list does not make a role's own workflow
      // reachable — it is one support surface, and counting it as a grant made
      // the whole reachability question vacuous. Record it and count nothing.
      ctx.onUniversal?.(callee.text);
      return new Set();
    }
    const binding = lookup(callee.text, ctx.path, ctx.roots);
    if (binding.kind !== 'fn') {
      throw new Unresolved(`\`${callee.text}\` is not a function`);
    }
    const values = args.map((argument) => evaluateKeys(argument, ctx));
    return evaluateFunction(binding.node, { ...ctx, path: binding.path }, values, seen);
  }
  if (ts.isPropertyAccessExpression(callee)) {
    const object = stripWrappers(callee.expression);
    if (callee.name.text === 'flatMap') {
      const [callback] = args;
      const keys =
        ts.isIdentifier(object) && ctx.env?.has(object.text)
          ? [...ctx.env.get(object.text)]
          : null;
      if (keys === null || !callback) {
        throw new Unresolved(`unresolved \`flatMap\` over \`${object.getText()}\``);
      }
      const fn = stripWrappers(callback);
      if (!ts.isIdentifier(fn)) {
        throw new Unresolved(`unresolved \`flatMap\` callback \`${callback.getText()}\``);
      }
      const binding = lookup(fn.text, ctx.path, ctx.roots);
      if (binding.kind !== 'fn') {
        throw new Unresolved(`\`${fn.text}\` is not a function`);
      }
      for (const key of keys) {
        for (const role of evaluateFunction(
          binding.node,
          { ...ctx, path: binding.path },
          [[key]],
          seen,
        )) {
          roles.add(role);
        }
      }
      return roles;
    }
    if (callee.name.text === 'values' && ts.isIdentifier(object) && object.text === 'Object') {
      const [argument] = args;
      if (!argument) throw new Unresolved('`Object.values()` with no argument');
      const map = evaluateRoleMap(argument, ctx, seen);
      for (const value of map.values()) for (const role of value) roles.add(role);
      return roles;
    }
  }
  throw new Unresolved(`unsupported role call \`${node.getText()}\``);
}

function staffRoles(universe) {
  return universe.all.filter((role) => !universe.nonStaff.has(role));
}

// -------------------------------------------------------------- app-roles.ts

/** The role universe, read from the single source of truth. */
export function readRoleUniverse(filePath, roots) {
  const ctx = { path: filePath, roots: roots ?? [resolve(filePath, '../../..')] };
  const file = load(filePath);
  const index = moduleIndex(file);
  const appRoles = index.bindings.get('APP_ROLES');
  if (!appRoles) throw new Error(`${relative(LABEL_ROOT, filePath)} declares no APP_ROLES`);
  const map = evaluateRoleMap(appRoles.node, { ...ctx, path: filePath });
  const all = [...map.values()].map((set) => [...set][0]).sort();

  const aliases = new Map();
  const aliasDecl = index.bindings.get('ROLE_ALIASES');
  if (aliasDecl) {
    for (const [key, value] of evaluateRoleMap(aliasDecl.node, { ...ctx, path: filePath })) {
      aliases.set(key, [...value][0]);
    }
  }

  const implications = new Map();
  const implicationDecl = index.bindings.get('ROLE_IMPLICATIONS');
  if (implicationDecl) {
    for (const [key, value] of evaluateRoleMap(implicationDecl.node, { ...ctx, path: filePath })) {
      implications.set(key, [...value]);
    }
  }

  const nonStaff = new Set();
  const nonStaffDecl = index.bindings.get('NON_STAFF_ROLES');
  if (nonStaffDecl) {
    const inner = stripWrappers(nonStaffDecl.node);
    const argument = ts.isNewExpression(inner) ? (inner.arguments ?? [])[0] : inner;
    if (argument) {
      for (const role of evaluateRoles(argument, { ...ctx, path: filePath })) nonStaff.add(role);
    }
  }
  if (nonStaff.size === 0) {
    throw new Error(`${relative(LABEL_ROOT, filePath)} declares no NON_STAFF_ROLES set`);
  }
  return { all, aliases, implications, nonStaff };
}

export function canonical(role, universe) {
  const lower = role.toLowerCase();
  return universe.aliases.get(lower) ?? lower;
}

export function expand(role, universe) {
  const out = new Set();
  const queue = [role];
  while (queue.length > 0) {
    const current = queue.shift();
    if (out.has(current)) continue;
    out.add(current);
    for (const implied of universe.implications.get(current) ?? []) queue.push(implied);
  }
  return out;
}

// -------------------------------------------------------- backend @Roles scan

function controllerFiles(backendDir) {
  return walkFiles(backendDir, (name) => name.endsWith('.controller.ts'));
}

function rolesDecorators(file) {
  const found = [];
  const visit = (node) => {
    if (ts.isCallExpression(node)) {
      const callee = stripWrappers(node.expression);
      if (ts.isIdentifier(callee) && callee.text === 'Roles') found.push(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(file.sf);
  return found;
}

/**
 * Every role admitted by any controller decorator, plus the decorator
 * arguments that could not be resolved (each is a failure, not a skip).
 */
export function backendGrants(backendDir, universe, roots, floors = FLOORS, labelRoot = REPO_ROOT) {
  LABEL_ROOT = labelRoot;
  const files = controllerFiles(backendDir);
  if (files.length < floors.controllers) {
    throw new Error(`scanned only ${files.length} controllers (floor ${floors.controllers})`);
  }
  const grants = new Set();
  const universal = [];
  const unresolved = [];
  let decorators = 0;
  for (const filePath of files) {
    const file = load(filePath);
    for (const decorator of rolesDecorators(file)) {
      for (const argument of decorator.arguments) {
        decorators += 1;
        const blanket = [];
        try {
          const roles = evaluateRoles(argument, {
            path: filePath,
            roots,
            universe,
            onUniversal: (name) => blanket.push(name),
          });
          for (const role of roles) grants.add(canonical(role, universe));
          for (const name of blanket) {
            universal.push({ file: relative(labelRoot, filePath), call: name });
          }
        } catch (error) {
          if (!(error instanceof Unresolved)) throw error;
          unresolved.push({
            file: relative(labelRoot, filePath),
            argument: argument.getText(file.sf).replace(/\s+/g, ' '),
            reason: error.message,
          });
        }
      }
    }
  }
  return { files: files.length, decorators, grants, universal, unresolved };
}

/** Assignable roles no grant admits. */
export function unreachableRoles(grants, universe) {
  const reachable = new Set();
  for (const grant of grants) {
    for (const role of expand(grant, universe)) reachable.add(role);
  }
  return staffRoles(universe).filter(
    (role) => ![...expand(canonical(role, universe), universe)].some((each) => reachable.has(each)),
  );
}

// ---------------------------------------------------------- Edge alias parity

function edgeFiles(functionsDir) {
  return walkFiles(
    functionsDir,
    (name) =>
      name.endsWith('.ts') &&
      !name.endsWith('_test.ts') &&
      !name.endsWith('.test.ts') &&
      !name.endsWith('.d.ts'),
  );
}

/** Array (or canonicalising Set) literals of role names bound to an identifier. */
function roleSetBindings(file, universe) {
  const known = new Set([...universe.all, ...universe.aliases.keys()]);
  const sets = new Map();
  const visit = (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const initializer = stripWrappers(node.initializer);
      if (ts.isArrayLiteralExpression(initializer)) {
        const roles = [];
        let readable = true;
        for (const element of initializer.elements) {
          const value = literalText(stripWrappers(element));
          if (value === null) readable = false;
          else if (known.has(value.toLowerCase())) roles.push(value.toLowerCase());
        }
        if (readable && roles.length > 0) sets.set(node.name.text, roles);
      } else if (
        ts.isNewExpression(initializer) &&
        ts.isIdentifier(stripWrappers(initializer.expression)) &&
        stripWrappers(initializer.expression).text === 'Set'
      ) {
        // A set built from `normalizeRole(...)` holds canonical values only, so
        // it is equivalent for every alias without spelling the alias out.
        const normalising = (initializer.arguments ?? []).some((argument) =>
          /normalizeRole\s*\(/.test(argument.getText(file.sf)),
        );
        if (normalising) sets.set(node.name.text, []);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file.sf);
  return sets;
}

/** Whether a compared expression is a canonical (alias-resolved) value. */
function isNormalised(expression, file) {
  const current = stripWrappers(expression);
  if (/normalizeRole\s*\(/.test(current.getText(file.sf))) return true;
  if (!ts.isIdentifier(current)) return false;
  let normalising = false;
  const visit = (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === current.text &&
      node.initializer &&
      /normalizeRole\s*\(/.test(node.initializer.getText(file.sf))
    ) {
      normalising = true;
    }
    ts.forEachChild(node, visit);
  };
  visit(file.sf);
  return normalising;
}

/**
 * Literal role sets compared against a RAW role value: the Edge gates that can
 * reject a canonical alias. Both the direct `SET.includes(raw)` shape and the
 * `rows.some((r) => SET.includes(r.role))` shape are found, because the second
 * is a call expression inside a callback too.
 */
export function edgeAliasGates(functionsDir, universe, floors = FLOORS, labelRoot = REPO_ROOT) {
  LABEL_ROOT = labelRoot;
  const files = edgeFiles(functionsDir);
  if (files.length < floors.edgeFiles) {
    throw new Error(`scanned only ${files.length} Edge sources (floor ${floors.edgeFiles})`);
  }
  const findings = [];
  const gates = [];
  for (const filePath of files) {
    const file = load(filePath);
    const sets = roleSetBindings(file, universe);
    if (sets.size === 0) continue;
    const visit = (node) => {
      if (ts.isCallExpression(node)) {
        const callee = stripWrappers(node.expression);
        if (
          ts.isPropertyAccessExpression(callee) &&
          ['includes', 'has', 'indexOf'].includes(callee.name.text)
        ) {
          const receiver = stripWrappers(callee.expression);
          const [argument] = node.arguments ?? [];
          if (ts.isIdentifier(receiver) && sets.has(receiver.text) && argument) {
            const roles = sets.get(receiver.text);
            const fileLabel = relative(labelRoot, filePath);
            const id = `${fileLabel}|${receiver.text}`;
            const knownGate = gates.find((gate) => `${gate.file}|${gate.set}` === id);
            if (!knownGate) {
              gates.push({ file: fileLabel, set: receiver.text, roles: roles.length });
            }
            if (roles.length > 0 && !isNormalised(argument, file)) {
              const missing = missingAliases(roles, universe);
              const knownFinding = findings.find((finding) => `${finding.file}|${finding.set}` === id);
              if (missing.length > 0 && !knownFinding) {
                findings.push({ file: fileLabel, set: receiver.text, missing });
              }
            }
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(file.sf);
  }
  return { files: files.length, gates, findings };
}

/** Aliases whose canonical spelling appears in the set but the alias does not. */
export function missingAliases(roles, universe) {
  const present = new Set(roles.map((role) => role.toLowerCase()));
  const missing = new Set();
  for (const [alias, target] of universe.aliases) {
    if (present.has(target) && !present.has(alias)) missing.add(alias);
  }
  return [...missing].sort();
}

// ------------------------------------------------------------------ baseline

export function baselineProblems(findings, baseline) {
  if (!baseline || typeof baseline !== 'object') {
    return [`${BASELINE_FILE} is missing or not an object`];
  }
  const problems = [];
  const id = (entry) => `${entry.file}|${entry.set}`;
  const known = new Map((baseline.edge ?? []).map((entry) => [id(entry), entry]));
  const current = new Map(findings.map((entry) => [id(entry), entry]));
  for (const [key, entry] of current) {
    const declared = known.get(key);
    if (!declared) {
      problems.push(
        `new alias-inconsistent Edge gate: ${entry.file} (${entry.set}) misses ${entry.missing.join(', ')} — fix it or record it in ${BASELINE_FILE}`,
      );
      continue;
    }
    const declaredMissing = [...declared.missing].sort();
    if (declaredMissing.join(',') !== entry.missing.join(',')) {
      problems.push(
        `${entry.file} (${entry.set}) missing-alias set changed: baseline ${declaredMissing.join(', ') || '(none)'} vs ${entry.missing.join(', ')}`,
      );
    }
  }
  for (const [key, entry] of known) {
    if (!current.has(key)) {
      problems.push(
        `${BASELINE_FILE} still lists ${entry.file} (${entry.set}) but the gate no longer finds it — delete the stale entry`,
      );
    }
  }
  if (typeof baseline.ceiling !== 'number' || Number.isNaN(baseline.ceiling)) {
    problems.push(`${BASELINE_FILE} must pin a numeric ceiling`);
  } else if (findings.length > baseline.ceiling) {
    problems.push(
      `${findings.length} alias-inconsistent Edge gates exceed the pinned ceiling ${baseline.ceiling}`,
    );
  }
  return problems;
}

// -------------------------------------------------------------------- driver

export function run(options = {}) {
  const repoRoot = options.repoRoot ?? REPO_ROOT;
  const backendDir = options.backendDir ?? join(repoRoot, BACKEND_DIR);
  const functionsDir = options.functionsDir ?? join(repoRoot, FUNCTIONS_DIR);
  const floors = options.floors ?? FLOORS;
  sourceCache.clear();

  LABEL_ROOT = repoRoot;
  const roots = [backendDir];
  const universe = readRoleUniverse(join(backendDir, 'auth', 'app-roles.ts'), roots);
  const backend = backendGrants(backendDir, universe, roots, floors, repoRoot);
  const unreachable = unreachableRoles(backend.grants, universe);
  const edge = edgeAliasGates(functionsDir, universe, floors, repoRoot);
  const baselinePath = join(repoRoot, BASELINE_FILE);
  const baseline = existsSync(baselinePath)
    ? JSON.parse(readFileSync(baselinePath, 'utf8'))
    : null;
  const problems = baselineProblems(edge.findings, baseline);
  for (const entry of backend.unresolved) {
    problems.push(
      `unreadable @Roles argument in ${entry.file}: \`${entry.argument}\` — ${entry.reason}`,
    );
  }
  if (unreachable.length > 0) {
    problems.push(`assignable roles in no backend @Roles(...): ${unreachable.join(', ')}`);
  }
  return {
    universe,
    backend: {
      files: backend.files,
      decorators: backend.decorators,
      grants: [...backend.grants].sort(),
      universal: backend.universal,
      unresolved: backend.unresolved,
      unreachable,
    },
    edge: { files: edge.files, gates: edge.gates, findings: edge.findings },
    problems,
  };
}

// ---------------------------------------------------------------- selftest

/**
 * INV-VERIFY-001: the detector must be observed firing. The fixture is a
 * complete miniature tree — role source, controllers, a capability map, and
 * Edge sources — so every classification below travels the same code path the
 * real tree does, including the floors (a tiny tree with the production floors
 * must FAIL, not "pass because it is empty").
 */
function writeFixture(root, files) {
  for (const [path, content] of Object.entries(files)) {
    const target = join(root, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
}

const FIXTURE_ROLES = `
export const APP_ROLES = {
  PLATFORM_ADMIN: 'platform_admin',
  OWNER: 'owner',
  ADMIN: 'admin',
  SCHOOL_ADMIN: 'school_admin',
  BURSAR: 'bursar',
  UNIVERSITY_BURSAR: 'university_bursar',
  TEACHER: 'teacher',
  CLASS_TEACHER: 'class_teacher',
  INSTRUCTOR: 'instructor',
  MATRON: 'matron',
  PARENT: 'parent',
} as const;
export const ROLE_ALIASES: Record<string, string> = {
  school_admin: APP_ROLES.ADMIN,
  university_bursar: APP_ROLES.BURSAR,
};
export const ROLE_IMPLICATIONS = {
  [APP_ROLES.CLASS_TEACHER]: [APP_ROLES.TEACHER],
};
const NON_STAFF_ROLES: ReadonlySet<string> = new Set([
  APP_ROLES.PLATFORM_ADMIN,
  APP_ROLES.OWNER,
  APP_ROLES.PARENT,
]);
export function getAllRoles() { return Object.values(APP_ROLES); }
export function getStaffRoles() {
  return getAllRoles().filter((role) => !NON_STAFF_ROLES.has(role));
}
`;

const FIXTURE_CAPS = `
import { APP_ROLES, type AppRole } from '../auth/app-roles';
const ADMINISTRATORS: readonly AppRole[] = [APP_ROLES.ADMIN];
export const CAPABILITY_GRANTS = {
  'school.read': ADMINISTRATORS,
  'school.write': [APP_ROLES.ADMIN, APP_ROLES.BURSAR],
};
export function rolesFor(capability: string): AppRole[] {
  return [...(CAPABILITY_GRANTS as Record<string, AppRole[]>)[capability]];
}
`;

const selftestFiles = {
  'backend/src/auth/app-roles.ts': FIXTURE_ROLES,
  'backend/src/auth/roles.decorator.ts': `
import { APP_ROLES } from './app-roles';
export const UserRole = APP_ROLES;
export const Roles = (..._roles: string[]): MethodDecorator => () => undefined;
`,
  'backend/src/caps/grants.ts': FIXTURE_CAPS,
  'backend/src/a/a.controller.ts': `
import { Roles, UserRole } from '../auth/roles.decorator';
export class AController {
  @Roles(UserRole.TEACHER, UserRole.INSTRUCTOR, 'bursar')
  read() {}
}
`,
  'backend/src/b/b.controller.ts': `
import { Roles } from '../auth/roles.decorator';
import { rolesFor } from '../caps/grants';
export class BController {
  @Roles(...rolesFor('school.write'))
  read() {}
}
`,
  'supabase/functions/unsafe/index.ts': `
const FINANCE_ROLES = ["admin", "bursar"];
export function gate(rows: { role: string }[]) {
  return rows.some((row) => FINANCE_ROLES.includes(row.role));
}
`,
  'supabase/functions/safe/index.ts': `
import { normalizeRole } from "../_shared/invitation-roles.ts";
const FINANCE_ROLES = new Set(["admin", "bursar"].map((role) => normalizeRole(role)));
export function gate(rows: { role: string }[]) {
  return rows.some((row) => FINANCE_ROLES.has(normalizeRole(row.role)));
}
`,
};

export function selftest() {
  const problems = [];
  const root = mkdtempSync(join(process.env.TMPDIR ?? '/tmp', 'role-reachability-'));
  try {
    writeFixture(root, selftestFiles);
    const backendDir = join(root, 'backend/src');
    const functionsDir = join(root, 'supabase/functions');
    const floors = { backendFiles: 1, controllers: 1, edgeFiles: 1 };
    const roots = [backendDir];
    const universe = readRoleUniverse(join(backendDir, 'auth/app-roles.ts'), roots);

    if (universe.all.length !== 11) problems.push(`selftest: read ${universe.all.length} roles, expected 11`);
    if (universe.aliases.get('university_bursar') !== 'bursar') problems.push('selftest: alias table not resolved');
    if (staffRoles(universe).includes('parent')) problems.push('selftest: non-staff role counted as assignable');

    const backend = backendGrants(backendDir, universe, roots, floors, root);
    if (backend.unresolved.length !== 0) {
      problems.push(`selftest: resolver failed on a readable fixture: ${JSON.stringify(backend.unresolved)}`);
    }
    const unreachable = unreachableRoles(backend.grants, universe);
    if (unreachable.join(',') !== 'matron') {
      problems.push(`selftest: unreachable set ${JSON.stringify(unreachable)}, expected ["matron"]`);
    }

    // `...getStaffRoles()` is a blanket list, not a role's own workflow: it is
    // recorded, and it must NOT make an otherwise unreachable role reachable.
    mkdirSync(join(backendDir, 'c'), { recursive: true });
    writeFileSync(
      join(backendDir, 'c/c.controller.ts'),
      `
import { Roles } from '../auth/roles.decorator';
import { getStaffRoles } from '../auth/app-roles';
export class CController {
  @Roles(...getStaffRoles())
  read() {}
}
`,
    );
    sourceCache.clear();
    const widened = backendGrants(backendDir, universe, roots, floors, root);
    if (widened.universal.length !== 1) {
      problems.push(`selftest: getStaffRoles() not recorded as a blanket grant (${widened.universal.length})`);
    }
    if (unreachableRoles(widened.grants, universe).join(',') !== 'matron') {
      problems.push('selftest: a blanket staff list was counted as a role grant');
    }
    rmSync(join(backendDir, 'c'), { recursive: true, force: true });
    sourceCache.clear();

    const edge = edgeAliasGates(functionsDir, universe, floors, root);
    if (edge.gates.length !== 2) problems.push(`selftest: found ${edge.gates.length} Edge gates, expected 2`);
    if (edge.findings.length !== 1 || edge.findings[0].file !== 'supabase/functions/unsafe/index.ts') {
      problems.push(`selftest: findings ${JSON.stringify(edge.findings)}, expected the unsafe finance gate only`);
    }
    const missing = edge.findings[0]?.missing ?? [];
    if (missing.join(',') !== 'school_admin,university_bursar') {
      problems.push(`selftest: missing aliases ${JSON.stringify(missing)}`);
    }

    // A baseline that has not recorded the finding must fail; one that has,
    // must pass; a stale entry must fail.
    if (baselineProblems(edge.findings, { edge: [], ceiling: 1 }).length === 0) {
      problems.push('selftest: an unrecorded finding was accepted');
    }
    const recorded = { edge: edge.findings, ceiling: 1 };
    if (baselineProblems(edge.findings, recorded).length !== 0) {
      problems.push('selftest: a recorded finding was rejected');
    }
    if (baselineProblems([], recorded).length === 0) {
      problems.push('selftest: a stale baseline entry was accepted');
    }
    if (baselineProblems(edge.findings, { edge: edge.findings, ceiling: 0 }).length === 0) {
      problems.push('selftest: the pinned ceiling did not bind');
    }

    // Floors: the same fixture under the production floors must FAIL closed.
    let floored = false;
    try {
      backendGrants(backendDir, universe, roots, FLOORS);
    } catch (error) {
      floored = /floor/.test(error.message);
    }
    if (!floored) problems.push('selftest: the controller floor did not fail a tiny tree');

    // A decorator the resolver cannot read must be reported, never skipped.
    writeFileSync(
      join(backendDir, 'b/b.controller.ts'),
      `
import { Roles } from '../auth/roles.decorator';
import { rolesFor } from '../caps/grants';
export class BController {
  @Roles(...rolesFor(dynamicCapability()))
  read() {}
}
`,
    );
    sourceCache.clear();
    const broken = backendGrants(backendDir, universe, roots, floors, root);
    if (broken.unresolved.length !== 1) {
      problems.push(`selftest: unreadable argument not reported (${broken.unresolved.length})`);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
    sourceCache.clear();
  }
  return problems;
}

function flag(argv, name) {
  const index = argv.indexOf(name);
  return index === -1 ? null : argv[index + 1];
}

function main(argv) {
  if (argv.includes('--selftest')) {
    const problems = selftest();
    if (problems.length > 0) {
      console.error('FAIL: role-reachability classifier selftest failed —');
      for (const problem of problems) console.error(`  - ${problem}`);
      process.exitCode = 1;
      return;
    }
    console.log('PASS: role-reachability classifier selftest — 11 shapes classified correctly');
    return;
  }
  const root = flag(argv, '--root') ? resolve(flag(argv, '--root')) : undefined;
  const report = run({
    repoRoot: root,
    backendDir: flag(argv, '--backend-dir') ? resolve(flag(argv, '--backend-dir')) : undefined,
    functionsDir: flag(argv, '--functions-dir') ? resolve(flag(argv, '--functions-dir')) : undefined,
  });
  if (report.problems.length > 0) {
    console.error('FAIL: INV-AUTHZ-002 — every assignable role must be reachable');
    for (const problem of report.problems) console.error(`  - ${problem}`);
    process.exitCode = 1;
    return;
  }
  const assignable = report.universe.all.length - report.universe.nonStaff.size;
  console.log(
    `PASS: ${report.backend.decorators} @Roles(...) arguments across ${report.backend.files} controllers grant ` +
      `${report.backend.grants.length} canonical roles; all ${assignable} assignable staff roles are reachable ` +
      `(${report.backend.universal.length} blanket staff-list grant not counted); ` +
      `${report.edge.gates.length} Edge role gates across ${report.edge.files} sources resolve canonical aliases ` +
      `(${report.edge.findings.length} baselined)`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
