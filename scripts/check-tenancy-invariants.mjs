#!/usr/bin/env node
// INV-VERIFY-038-SHRINK-ONLY: baseline maintenance goes through
// updateShrinkOnlyRatchet and is registered in
// scripts/check-ratchet-maintenance-policy.mjs.
/**
 * INV-TENANCY-001 / INV-TENANCY-002 / INV-TENANCY-003 — tenant-scope probes.
 *
 * The backend Prisma client connects as `service_role` and bypasses RLS, so a
 * missing predicate is the whole isolation failure, not a defence-in-depth
 * gap. This checker reads backend query code (and the client scope-argument
 * surfaces) and reports the three shapes the clauses name:
 *
 *   TENANCY-001  a Prisma call on a tenant-scoped model whose filter cannot
 *                carry a tenant predicate: the `where` (or, for create/
 *                createMany, the `data`) is an object literal with no spread,
 *                no `tenant_id` key, no `tenant`/`tenants` relation filter and
 *                no value that names the tenant. Scope is decided on the AST,
 *                never on words in the call text, so a comment can never exempt
 *                a call (R141). A `where`/`data` supplied as a variable or a
 *                builder call is NOT reportable by this probe — it cannot be
 *                read — and is deliberately left alone rather than guessed.
 *
 *   TENANCY-002  a `user_roles` read that SELECTS `role` without selecting
 *                `organization_id`, in a call that never names an
 *                organization. The capability and the organization it applies
 *                to must come from the same role row; a projection that
 *                cannot see the organization cannot compare it.
 *
 *   TENANCY-003  a function, method or Dart top-level function that accepts a
 *                school/organization scope argument and never references it:
 *                a scope argument accepted and silently dropped (R121).
 *
 * Every probe reports identities, not positions, so a reviewed entry survives
 * unrelated line movement. `scripts/tenancy-invariants-baseline.json` records
 * the accepted occurrences; a new identity fails, and an entry that no longer
 * occurs fails until it is tightened with `--update` (shrink-only).
 *
 * ONE closed class of cross-tenant READ is sanctioned rather than baselined:
 * the identity-lifecycle decision. Deprovision, staff offboarding and GDPR
 * erasure must decide whether a GLOBAL identity keeps a live login, and the
 * only safe way to avoid an orphaned login is to count every grant the
 * identity holds. Provider-derived provisioning collision reads are a fourth,
 * deny-only flow: only generic refusal/pending may differ from creation, never
 * disclose the existing identity's scope or authorize destructive cleanup.
 * Those reads are named one identity at a time in
 * `scripts/tenancy-identity-lifecycle-allowlist.json`, pinned by
 * ALLOWLIST_SIZE and ALLOWLIST_SHA256 exactly like the migration control-plane
 * catalogue, and each entry must cite the test that proves the result never
 * reaches the tenant actor. A shape in any other file stays debt; a catalogue
 * entry whose identity no longer occurs is stale and fails; editing the
 * catalogue without re-pinning fails.
 *
 * Why this is a gate and not a `.claude/semgrep/brightpath-invariants.yml` rule:
 * the semgrep ratchet compares against a hard-zero fingerprint baseline
 * (`.semgrep-baseline` = 0, gate `[8]`). A rule that reproduces the shapes below
 * on today's tree reports 243 live occurrences, so landing it there would mean
 * raising that baseline from zero — which the ratchet forbids — instead of
 * recording the debt against the invariant that owns it. The Semgrep canaries
 * for the narrower ID-lookup shapes stay where they are.
 *
 * Floors per root: a tree that moved, an unreadable schema or a parser
 * regression must report FAIL, never "0 findings" (INV-VERIFY-002).
 *
 * Usage:
 *   node scripts/check-tenancy-invariants.mjs
 *   node scripts/check-tenancy-invariants.mjs --selftest
 *   node scripts/check-tenancy-invariants.mjs --update
 *   node scripts/check-tenancy-invariants.mjs --root <checkout>
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { compareIdentityDebt, updateShrinkOnlyRatchet } from './shrink-only-ratchet.mjs';

const SCRIPT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SCHEMA_FILE = 'backend/prisma/schema.prisma';
const BASELINE_FILE = 'scripts/tenancy-invariants-baseline.json';

/**
 * Roots and their floors. Each root is measured on its own: a healthy sibling
 * must never make a missing tree read as covered (INV-VERIFY-002).
 */
const TS_ROOTS = Object.freeze([
  { root: 'backend/src', minFiles: 6000, minCalls: 7000 },
  { root: 'apps/portal/src', minFiles: 500, minCalls: 0 },
  { root: 'packages/shared/src', minFiles: 10, minCalls: 0 },
]);
const DART_ROOT = Object.freeze({ root: 'apps/flutter/lib', minFiles: 600, minDeclarations: 8 });
const MIN_TENANT_SCOPED_MODELS = 1100;

const WHERE_METHODS = new Set([
  'findFirst',
  'findUnique',
  'findMany',
  'findFirstOrThrow',
  'findUniqueOrThrow',
  'update',
  'updateMany',
  'upsert',
  'delete',
  'deleteMany',
  'count',
  'aggregate',
  'groupBy',
]);
const CREATE_METHODS = new Set(['create', 'createMany']);
const ROLE_READ_METHODS = new Set([
  'findMany',
  'findFirst',
  'findUnique',
  'findFirstOrThrow',
  'findUniqueOrThrow',
]);
const SCOPE_PARAMETER = /^(?:school|organization)(?:Id|_id|Ids|_ids)$/;

// ------------------------------------------------------------------ helpers

/** Model → tenant-scoped when the model declares `tenant_id String...`. */
export function tenantScopedModels(schemaText) {
  const models = new Set();
  let current = null;
  for (const rawLine of schemaText.split('\n')) {
    const line = rawLine.trim();
    const declaration = /^(?:model|view)\s+(\w+)\s*\{/.exec(line);
    if (declaration) {
      current = declaration[1];
      continue;
    }
    if (current && line === '}') {
      current = null;
      continue;
    }
    if (current && /^tenant_id\s+String/.test(line)) models.add(current);
  }
  return models;
}

function isSkippedSource(name) {
  return (
    /\.(?:spec|test)(?:-helper)?\.ts$/.test(name) ||
    name.endsWith('.d.ts') ||
    name.endsWith('.generated.ts')
  );
}

export function walkTypeScript(root, dir) {
  const files = [];
  const visit = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === 'build' || entry.name === 'dist')
        continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (entry.isFile() && entry.name.endsWith('.ts') && !isSkippedSource(entry.name)) {
        files.push(relative(root, path).split('\\').join('/'));
      }
    }
  };
  visit(resolve(root, dir));
  return files.sort();
}

export function walkDart(root, dir) {
  const files = [];
  const visit = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (entry.name === '.dart_tool' || entry.name === 'build') continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (entry.isFile() && entry.name.endsWith('.dart') && !entry.name.endsWith('.g.dart')) {
        files.push(relative(root, path).split('\\').join('/'));
      }
    }
  };
  visit(resolve(root, dir));
  return files.sort();
}

function parseSource(path, text) {
  return ts.createSourceFile(
    path,
    text,
    ts.ScriptTarget.Latest,
    true,
    path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
}

function propertyNamed(objectLiteral, name, source) {
  return objectLiteral.properties.find(
    (property) =>
      ts.isPropertyAssignment(property) && property.name && property.name.getText(source) === name,
  );
}

function objectKeys(objectLiteral, source) {
  return objectLiteral.properties.map((property) =>
    property.name ? property.name.getText(source) : 'SPREAD',
  );
}

// ------------------------------------------- AST tenant-scope decision (R141)

const TENANT_ID_KEY = /(?:^|_)tenant_id(?:_|$)/;
const TENANT_RELATION_KEY = /^tenants?$/;

/** A property key's own name. A spread has no key; a computed key is not a name. */
function propertyKeyText(property) {
  const name = property.name;
  if (!name) return null;
  if (ts.isIdentifier(name) || ts.isStringLiteralLike(name) || ts.isNumericLiteral(name)) {
    return name.text;
  }
  return null;
}

const LITERAL_KINDS = new Set([
  ts.SyntaxKind.TrueKeyword,
  ts.SyntaxKind.FalseKeyword,
  ts.SyntaxKind.NullKeyword,
  ts.SyntaxKind.NumericLiteral,
  ts.SyntaxKind.BigIntLiteral,
  ts.SyntaxKind.RegularExpressionLiteral,
]);

/** A literal can never be a filter, so it can never carry a tenant predicate. */
function isLiteral(node) {
  return ts.isStringLiteralLike(node) || LITERAL_KINDS.has(node.kind);
}

/**
 * True when the expression ITSELF is a tenant-naming value — `tenantScope`,
 * `scope.tenantId`, `tenantId` — and not merely an expression that happens to
 * mention the word somewhere inside. `role: { in: [...TENANT_OWNING_ROLES] }`
 * filters by role names, not by a tenant, so it must stay reportable.
 * Identifiers are AST nodes: a comment can never match.
 */
function expressionIsTenantValue(node) {
  if (!node) return false;
  if (ts.isIdentifier(node)) return /tenant/i.test(node.text);
  if (ts.isPropertyAccessExpression(node)) return /tenant/i.test(node.name.text);
  return false;
}

/**
 * INV-TENANCY-001 scope decision, decided on the AST rather than on words in
 * the call text. A `where` (or create `data`) carries tenant scope only when it
 * has
 *   - a property key naming `tenant_id` (including a compound unique such as
 *     `tenant_id_id`, or `user_id_tenant_id_organization_id_role`),
 *   - a `tenant`/`tenants` relation filter,
 *   - a spread, or a filter supplied by a call/variable (unreadable, so it is
 *     not proven absent — the same treatment the probe gives an unreadable
 *     top-level `where`), or
 *   - a key whose value itself names the tenant, recursing into `AND`/`OR`
 *     arrays and nested relation filters (`school: { tenant_id }`).
 *
 * A comment is never a predicate. The previous shortcut — "skip the call when
 * the word tenant appears anywhere in its call text" — exempted an unscoped
 * `where: { user_id }` merely because the block around it was commented
 * "uncapped tenant-role deletion" (R141, `users-deprovision.helper.ts`).
 *
 * `OR` is decided conjunctively: every branch must carry the tenant, because one
 * unscoped branch re-admits every other tenant's rows. `AND` only needs one,
 * since its conjuncts all apply.
 */
export function filterCarriesTenantScope(node) {
  if (!node || !ts.isObjectLiteralExpression(node)) return false;
  for (const property of node.properties) {
    if (ts.isSpreadAssignment(property)) return true;
    const key = propertyKeyText(property);
    if (key !== null && TENANT_ID_KEY.test(key)) return true;
    if (key !== null && TENANT_RELATION_KEY.test(key)) return true;
    if (!ts.isPropertyAssignment(property)) continue;
    const value = property.initializer;
    if (expressionIsTenantValue(value)) return true;
    if (ts.isObjectLiteralExpression(value) && filterCarriesTenantScope(value)) return true;
    if (key === 'AND' || key === 'OR') {
      // A combinator supplied as a variable or builder call is exactly as
      // unreadable as a whole `where` supplied that way, and the probe leaves
      // that alone rather than guessing.
      if (!ts.isArrayLiteralExpression(value)) return true;
      // Only the filter combinators are arrays of filters. `status: { in: [...] }`
      // is a list of VALUES: a literal `'completed'` is no more a tenant predicate
      // than the word tenant inside a comment is.
      if (value.elements.length === 0) continue;
      const branches = value.elements.map((element) =>
        ts.isObjectLiteralExpression(element) ? filterCarriesTenantScope(element) : !isLiteral(element),
      );
      if (key === 'OR' ? branches.every(Boolean) : branches.some(Boolean)) return true;
    }
  }
  return false;
}

// ------------------------------------------------------------------- probes

/**
 * TENANCY-001. Only the shapes that can be read are judged; a variable or
 * builder-supplied filter is unreadable, not proven safe, so it is not
 * reported and the clause says so.
 */
export function prismaTenantFilterFindings({ path, text, models, stats = {} }) {
  const source = parseSource(path, text);
  const findings = [];
  const record = (model, method, shape) => {
    findings.push({
      probe: 'TENANCY-001',
      path,
      identity: `TENANCY-001|${path}|${model}.${method}|${shape}`,
    });
  };
  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const method = node.expression.name.text;
      const delegate = node.expression.expression;
      if (
        ts.isPropertyAccessExpression(delegate) &&
        models.has(delegate.name.text) &&
        (WHERE_METHODS.has(method) || CREATE_METHODS.has(method))
      ) {
        stats.calls = (stats.calls ?? 0) + 1;
        const model = delegate.name.text;
        const argument = node.arguments[0];
        if (argument && ts.isObjectLiteralExpression(argument)) {
          if (WHERE_METHODS.has(method)) {
            const where = propertyNamed(argument, 'where', source);
            if (where && ts.isObjectLiteralExpression(where.initializer)) {
              if (!filterCarriesTenantScope(where.initializer)) {
                record(model, method, `where:${objectKeys(where.initializer, source).join(',')}`);
              }
            }
          } else {
            const data = propertyNamed(argument, 'data', source);
            const literal =
              data && ts.isArrayLiteralExpression(data.initializer)
                ? data.initializer.elements
                : data
                  ? [data.initializer]
                  : [];
            if (literal.length > 0 && literal.every((element) => ts.isObjectLiteralExpression(element))) {
              const carriesTenant = literal.every((element) => filterCarriesTenantScope(element));
              if (!carriesTenant) {
                const keys = literal.flatMap((element) => objectKeys(element, source));
                record(model, method, `data:${keys.sort().join(',')}`);
              }
            }
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return findings;
}

/** TENANCY-002. */
export function roleRowOrganizationFindings({ path, text }) {
  const source = parseSource(path, text);
  const findings = [];
  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const method = node.expression.name.text;
      const delegate = node.expression.expression;
      if (
        ts.isPropertyAccessExpression(delegate) &&
        delegate.name.text === 'user_roles' &&
        ROLE_READ_METHODS.has(method)
      ) {
        const argument = node.arguments[0];
        if (argument && ts.isObjectLiteralExpression(argument)) {
          const select = propertyNamed(argument, 'select', source);
          if (select && ts.isObjectLiteralExpression(select.initializer)) {
            const keys = objectKeys(select.initializer, source);
            const callText = node.getText(source);
            if (
              keys.includes('role') &&
              !keys.includes('organization_id') &&
              !keys.includes('organizationId') &&
              !/organization/i.test(callText)
            ) {
              findings.push({
                probe: 'TENANCY-002',
                path,
                identity: `TENANCY-002|${path}|user_roles.${method}|select:${keys.join(',')}`,
              });
            }
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return findings;
}

function boundNames(binding) {
  if (ts.isIdentifier(binding)) return [binding.text];
  if (ts.isObjectBindingPattern(binding) || ts.isArrayBindingPattern(binding)) {
    return binding.elements.flatMap((element) =>
      ts.isBindingElement(element) ? boundNames(element.name) : [],
    );
  }
  return [];
}

/** TENANCY-003, TypeScript surfaces. */
export function deadScopeParameterFindings({ path, text }) {
  const source = parseSource(path, text);
  const findings = [];
  const inspect = (node) => {
    if (!node.body || !node.parameters) return;
    const bodyText = node.body.getText(source);
    const label =
      node.name && ts.isIdentifier(node.name) ? node.name.text : '<anonymous>';
    for (const parameter of node.parameters) {
      // A parameter property (`constructor(readonly schoolId?: string)`) is
      // assigned to `this.schoolId` by the compiler; it is stored, not dropped.
      if (parameter.modifiers && parameter.modifiers.length > 0) continue;
      for (const name of boundNames(parameter.name)) {
        if (!SCOPE_PARAMETER.test(name)) continue;
        if (new RegExp(`\\b${name}\\b`).test(bodyText)) continue;
        findings.push({
          probe: 'TENANCY-003',
          path,
          identity: `TENANCY-003|${path}|${label}|param:${name}`,
        });
      }
    }
  };
  const visit = (node) => {
    if (
      ts.isFunctionDeclaration(node) ||
      ts.isMethodDeclaration(node) ||
      ts.isArrowFunction(node) ||
      ts.isFunctionExpression(node) ||
      ts.isConstructorDeclaration(node)
    ) {
      inspect(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return findings;
}

/**
 * TENANCY-003, Dart surfaces. Flutter is a Dart tree and has no TypeScript
 * AST, so the detector matches DECLARATIONS only (a type-or-modifier followed
 * by a name and a parameter list, then a body brace) — call sites named-argument
 * `organizationId: x` never match. The selftest pins both directions.
 */
const DART_DECLARATION =
  /^[ \t]*(?:Future<[^\n]*?>|Stream<[^\n]*?>|void|String|bool|int|double|Widget|List<[^>\n]*>|Map<[^>\n]*>|[A-Z][A-Za-z0-9_]*\??)[ \t]+([A-Za-z_]\w*)[ \t]*\(([^()]*)\)[ \t]*(?:async[ \t]*)?\{/gm;

export function scopeParameterNames(parameterList) {
  return [
    ...new Set(
      [...parameterList.matchAll(/\b(?:this\.)?([A-Za-z_]\w*)\b/g)]
        .map((parameter) => parameter[1])
        .filter((name) => SCOPE_PARAMETER.test(name)),
    ),
  ];
}

export function dartDeadScopeParameterFindings({ path, text }) {
  const findings = [];
  for (const match of text.matchAll(DART_DECLARATION)) {
    const parameters = match[2];
    const names = scopeParameterNames(parameters);
    if (names.length === 0) continue;
    let depth = 0;
    let index = match.index + match[0].length - 1;
    while (index < text.length) {
      const character = text[index];
      if (character === '{') depth += 1;
      else if (character === '}') {
        depth -= 1;
        if (depth === 0) break;
      }
      index += 1;
    }
    const body = text.slice(match.index + match[0].length, index);
    for (const name of names) {
      if (new RegExp(`\\b${name}\\b`).test(body)) continue;
      findings.push({
        probe: 'TENANCY-003',
        path,
        identity: `TENANCY-003|${path}|${match[1]}|param:${name}`,
      });
    }
  }
  return findings;
}

// ------------------------------------------------------------------ ratchet

export function parseBaseline(contents) {
  const parsed = JSON.parse(contents);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('baseline must be a JSON object');
  }
  if (parsed.version !== 1) throw new Error(`unsupported baseline version ${parsed.version}`);
  if (typeof parsed.provenance !== 'string' || parsed.provenance.length === 0) {
    throw new Error('baseline needs a provenance statement');
  }
  if (!Array.isArray(parsed.entries) || parsed.entries.length === 0) {
    throw new Error('baseline entries must be a non-empty array');
  }
  const sorted = [...parsed.entries].sort();
  if (parsed.entries.some((entry, index) => entry !== sorted[index])) {
    throw new Error('baseline entries must be sorted');
  }
  for (const entry of parsed.entries) {
    if (typeof entry !== 'string' || !/^TENANCY-00[123]\|[^|]+\|...*$/.test(entry)) {
      throw new Error(`malformed baseline entry: ${String(entry)}`);
    }
  }
  return parsed.entries;
}

function serializeBaseline(entries) {
  const sorted = [...entries].sort();
  return `${JSON.stringify(
    {
      version: 1,
      provenance: BASELINE_PROVENANCE,
      entries: sorted,
    },
    null,
    2,
  )}\n`;
}

const BASELINE_PROVENANCE =
  'R140: INV-TENANCY-001/002/003 probes. Identities are probe|path|subject|shape, never positions. Reviewed debt may only shrink: a new identity fails, and an identity that no longer occurs fails until --update tightens this file.';

export function compare(currentEntries, baselineEntries) {
  return compareIdentityDebt(currentEntries, baselineEntries);
}

// ---------------------------------------- identity-lifecycle allowance ([91])

/**
 * The one closed class of sanctioned cross-tenant read: the identity-lifecycle
 * decision. The catalogue is content-addressed from both sides, so adding,
 * changing or removing an entry means changing ALLOWLIST_SIZE and
 * ALLOWLIST_SHA256 in the same reviewed diff.
 */
const IDENTITY_LIFECYCLE_FILE = 'scripts/tenancy-identity-lifecycle-allowlist.json';
export const IDENTITY_LIFECYCLE_CLASS = 'IDENTITY_LIFECYCLE';
export const IDENTITY_LIFECYCLE_CLAUSE = 'INV-TENANCY-001';
// 2026-11-21 identity-lifecycle: 10 reviewed entries — deprovision (2), staff
// offboarding in both its helpers (4) and GDPR identity erasure (4). Each one
// was moved out of the shrink-only baseline by --update.
// W2-01a: two provider-derived, deny-only provisioning collision reads reviewed
// under INV-TENANCY-027; neither foreign row is returned or logged.
export const ALLOWLIST_SIZE = 12;
// Integration 63506d33a7: two unchanged uniform-response proofs move 653 -> 649 only.
export const ALLOWLIST_SHA256 = 'd8eae16589cb42e2d2f2820feff8785947f57f345d5a319f4cf3eda04f413c91';
const MIN_ALLOWLIST_REASON = 60;
const IDENTITY_SHAPE = /^TENANCY-00[123]\|[^|]+\|...*$/;

/** Sorted, closed catalogue of sanctioned identity-lifecycle decisions. */
export function parseIdentityLifecycleAllowlist(contents) {
  const parsed = JSON.parse(contents);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('identity-lifecycle allowlist must be a JSON object');
  }
  if (parsed.version !== 1) throw new Error(`unsupported allowlist version ${parsed.version}`);
  if (parsed.class !== IDENTITY_LIFECYCLE_CLASS) {
    throw new Error(`allowlist class must be ${IDENTITY_LIFECYCLE_CLASS}`);
  }
  if (parsed.clause !== IDENTITY_LIFECYCLE_CLAUSE) {
    throw new Error(`allowlist clause must be ${IDENTITY_LIFECYCLE_CLAUSE}`);
  }
  if (!Array.isArray(parsed.entries) || parsed.entries.length === 0) {
    throw new Error('allowlist entries must be a non-empty array');
  }
  for (const entry of parsed.entries) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error(`malformed allowlist entry: ${JSON.stringify(entry)}`);
    }
    if (typeof entry.identity !== 'string' || !IDENTITY_SHAPE.test(entry.identity)) {
      throw new Error(`malformed allowlist identity: ${String(entry.identity)}`);
    }
    if (entry.class !== IDENTITY_LIFECYCLE_CLASS) {
      throw new Error(`allowlist entry ${entry.identity}: class must be ${IDENTITY_LIFECYCLE_CLASS}`);
    }
    if (entry.clause !== IDENTITY_LIFECYCLE_CLAUSE) {
      throw new Error(`allowlist entry ${entry.identity}: clause must be ${IDENTITY_LIFECYCLE_CLAUSE}`);
    }
    if (typeof entry.reason !== 'string' || entry.reason.trim().length < MIN_ALLOWLIST_REASON) {
      throw new Error(
        `allowlist entry ${entry.identity}: reason must name the flow and why the read is global (>= ${MIN_ALLOWLIST_REASON} chars)`,
      );
    }
    if (typeof entry.uniformResponseTest !== 'string' || !entry.uniformResponseTest.includes('::')) {
      throw new Error(
        `allowlist entry ${entry.identity}: uniformResponseTest must be "<file>::<test name>"`,
      );
    }
    if (typeof entry.proof !== 'string' || !/^.+\.ts:\d+$/.test(entry.proof)) {
      throw new Error(`allowlist entry ${entry.identity}: proof must be "<file>.ts:<line>"`);
    }
  }
  const identities = parsed.entries.map((entry) => entry.identity);
  if (new Set(identities).size !== identities.length) {
    throw new Error('allowlist identities must be unique');
  }
  const sorted = [...identities].sort();
  if (identities.some((identity, index) => identity !== sorted[index])) {
    throw new Error('allowlist entries must be sorted by identity');
  }
  return parsed.entries;
}

/** Pinned from both sides: the catalogue can neither grow nor lag a deletion. */
export function identityLifecyclePinProblems(
  entries,
  size = ALLOWLIST_SIZE,
  hash = ALLOWLIST_SHA256,
) {
  const problems = [];
  if (entries.length !== size) {
    problems.push(
      `identity-lifecycle allowlist has ${entries.length} entries, pinned size is ${size} (ALLOWLIST_SIZE)`,
    );
  }
  const digest = createHash('sha256').update(JSON.stringify(entries)).digest('hex');
  if (digest !== hash) {
    problems.push(
      'identity-lifecycle allowlist content does not match ALLOWLIST_SHA256: a new, changed or removed allowance needs a reviewed pin update',
    );
  }
  return problems;
}

/**
 * Each entry must point at a real line of a real file that names the uniform
 * response test. `readSource` returns the file text, or null when it is gone.
 */
export function identityLifecycleCatalogueProblems(entries, readSource) {
  const problems = [];
  for (const entry of entries) {
    const where = `allowlist entry ${entry.identity}`;
    const [proofFile, proofLine] = entry.proof.split(':');
    if (!entry.uniformResponseTest.startsWith(`${proofFile}::`)) {
      problems.push(`${where}: uniformResponseTest must name a test in ${proofFile}`);
    }
    const source = readSource(proofFile);
    if (source === null) {
      problems.push(`${where}: proof file ${proofFile} does not exist`);
      continue;
    }
    const lines = source.split('\n');
    const line = Number(proofLine);
    if (!Number.isSafeInteger(line) || line < 1 || line > lines.length) {
      problems.push(`${where}: proof line ${proofLine} is outside ${proofFile}`);
      continue;
    }
    const testName = entry.uniformResponseTest.slice(entry.uniformResponseTest.indexOf('::') + 2);
    if (!lines[line - 1].includes(testName)) {
      problems.push(
        `${where}: ${proofFile}:${proofLine} does not name ${testName}`,
      );
    }
  }
  return problems;
}

/**
 * Split measured identities into sanctioned decisions and debt. A sanctioned
 * identity is removed from the ratchet entirely (it is not debt any more); an
 * entry with no matching identity is stale.
 */
export function partitionIdentityLifecycle(identities, entries) {
  const sanctioned = new Map();
  for (const entry of entries) sanctioned.set(entry.identity, entry);
  const debt = [];
  const allowed = [];
  const seen = new Set();
  for (const identity of identities) {
    if (!sanctioned.has(identity)) {
      debt.push(identity);
      continue;
    }
    seen.add(identity);
    allowed.push(identity);
  }
  const stale = entries
    .filter((entry) => !seen.has(entry.identity))
    .map((entry) => entry.identity);
  return { debt, sanctioned: allowed, stale };
}

// -------------------------------------- blind-spot triage ([91], R141)

/**
 * R141 replaced the "the call text mentions tenant" shortcut with an AST scope
 * decision. That surfaced 304 shapes the shortcut had hidden. This gate is new
 * on `dev`, so its baseline is being established here: every surfaced shape is
 * triaged ONCE in `scripts/tenancy-blindspot-triage.md`, one row per identity,
 * with the reason and a `file:line` citation. The file is content-addressed
 * from both sides like the identity-lifecycle catalogue, so the accepted set
 * cannot grow or drift without a reviewed pin update, and a row whose shape no
 * longer occurs fails until it is removed.
 *
 * Classes:
 *   BASELINE           provably safe without a tenant predicate (the row was
 *                      just read scoped in the same function, the model is keyed
 *                      by an identity/tenant-unique id, or the read IS the
 *                      cross-tenant decision of a worker or platform operator).
 *   FIX                a real missing predicate, fixed in backend code. The
 *                      identity must NOT occur any more, so deleting the added
 *                      predicate again fails the gate.
 *   IDENTITY_LIFECYCLE the closed catalogue above; the identity must also be a
 *                      sanctioned allowlist entry.
 */
const TRIAGE_FILE = 'scripts/tenancy-blindspot-triage.md';
export const TRIAGE_BASELINE = 'BASELINE';
export const TRIAGE_FIX = 'FIX';
export const TRIAGE_CLASSES = Object.freeze([
  TRIAGE_BASELINE,
  TRIAGE_FIX,
  IDENTITY_LIFECYCLE_CLASS,
]);
// 2026-11-21 R141: 304 surfaced shapes, every one reviewed against its call
// site. 1 FIX (the proven deprovision leak, so deleting its predicate again is a
// gate failure), 0 IDENTITY_LIFECYCLE (those were already catalogued), 303
// BASELINE with a reason and a citation each.
// 2026-11-27: 306 rows, 305 BASELINE. Two rows added for the invitation
// account-setup ceremony (pre-membership token lookup and tenant-less profile
// create), reviewed independently before merge; see the triage file preamble.
// 2026-11-27: still 306 rows. 20 BASELINE citations re-pointed (line number
// only) to where their query now is; triageCitationProblems keeps them there.
// SEC-014: storage reads no longer look up profiles; remove that stale identity.
// 2026-12-04: 305 -> 304. TENANCY-001 misc-batch-operations profiles.findUnique removed: SEC-011/012
// (83dd88cb63) deleted resolveTenant(), so the triaged query no longer exists (shrink only).
// SEC-014 removal: restore dev's storage profile-lookup triage row (303 -> 304).
// 2026-12-06: finance-refusal imports move eight rows' citations
// only. Identities, classifications and rationale are unchanged.
// W2-01a R5: remove only the two eliminated staff upsert allowances. Corpus
// floors and all remaining debt identities are unchanged.
// R10: remove the two eliminated imported-staff upsert allowances as well.
// Batch 67: SEC-014 row removal merged with the W2-01a/R10 removals; size and
// hash re-measured from the merged triage file.
// SEC-089: the erasure consent write now carries tenant and consent category, so its by-id
// allowance row is removed (298 rows); every other identity, class and rationale is unchanged.
export const TRIAGE_SIZE = 299;
// AUTH-004 (SEC-003): two invitation-acceptance citations move line numbers only; identities unchanged.
// SEC-059: snapshot provider-liveness precheck moves one query citation only;
// the combined 299 identities, classifications and scope rationales remain pinned.
// SEC-045/046: two finance import additions move citations only; all 298 rows retain their identity, class and rationale.
// P4 scheduler R3 expiry fix: lifecycle citations move and distinguish the legacy
// path from admitted bounded expiry; the same 298 identities/classes remain.
// OWNER-INVITE-002: shared setup lookup/profile initialization moves two citations;
// the same 298 debt identities and classes remain, with no new allowance.
// Statement grants (rows 41/43, integration round 4): one finance-students citation moves from line 30 to 35
// when the statement-grant helper imports join; the same 298 identities, classes and rationales remain.
// BM-148 learner routes: six institution citations move line numbers only (same
// 298 identities, classes and rationales). Review: merge-receipts/
// verifier-learner-routes-a5358cfff1.json; supervisor ruling 2026-12-23, owner confirms before main.
// Ledger BM-217: four citations move to the line that holds the same query now
// (same rows, classes and rationales; no predicate changed). Review:
// merge-receipts/verifier-dev-ci-reds-d892096b43.json; supervisor ruling 2026-12-23,
// owner confirms before main.
// Integration 6: the digest of the joined rows (pull request 983's citation moves with BM-217's);
// same rows, classes and size. Computed with parseBlindspotTriage.
// Ledger BM-248: one BASELINE row added (local-operator-profile profiles.createMany), 298 to 299 rows.
// Review: merge-receipts/verifier-own-profile-read-66ff927618.json; supervisor ruling 2026-12-23,
// owner confirms before main.
// Wave a1 join: on top of those, wave a1's principal-approvals citation (:32 -> :49);
// same 298 identities, classes and rationales.
// Integration 6 second join: three citations follow their calls (invitation-setup :273 -> :283,
// organization-init-authz :82 -> :86 and :46 -> :50); same identities, classes and rationales.
// Ledger BM-239: three citations move to the line that holds the same query now
// (invitation-setup profiles.upsert, organization-init-authz profiles.findUnique and
// user_roles.findFirst; line numbers only, moved by pull request 1092; the upsert
// moved again when this repair removed the profile read above it).
// Review: docs/evidence/cloud-verify-b1229-devred-checkers-report.json (on branch
// feature/cloud-verify-b1229-devred-checkers);
// supervisor ruling 2026-12-23, owner confirms before main.
// Integration 8c join: the invitation-setup upsert citation follows its call (:278); digest from
// parseBlindspotTriage.
export const TRIAGE_SHA256 = 'f09f41de10be377ad43a3b164c83888cc6a37a70aaf11d04e0ddfa7644257276';
const MIN_TRIAGE_REASON = 60;
const TRIAGE_ROW = /^(TENANCY-00[123]\|[^|\n]+\|[^|\n]+\|[^|\n]+) \| ([A-Z_]+) \| (.+)$/;
const TRIAGE_CITATION = /\b[\w./-]+\.(?:ts|tsx|dart|mjs):\d+\b/;

export function parseBlindspotTriage(contents) {
  const entries = [];
  for (const rawLine of contents.split('\n')) {
    const line = rawLine.trim();
    if (!line.startsWith('TENANCY-')) continue;
    const match = TRIAGE_ROW.exec(line);
    if (!match) throw new Error(`malformed triage row: ${line.slice(0, 140)}`);
    const [, identity, klass, reason] = match;
    if (!IDENTITY_SHAPE.test(identity)) {
      throw new Error(`malformed triage identity: ${identity}`);
    }
    if (!TRIAGE_CLASSES.includes(klass)) {
      throw new Error(
        `triage row ${identity}: class ${klass} is not one of ${TRIAGE_CLASSES.join('/')}`,
      );
    }
    if (reason.trim().length < MIN_TRIAGE_REASON) {
      throw new Error(`triage row ${identity}: reason must be >= ${MIN_TRIAGE_REASON} chars`);
    }
    if (!TRIAGE_CITATION.test(reason)) {
      throw new Error(`triage row ${identity}: reason must cite <file>:<line>`);
    }
    entries.push({ identity, class: klass, reason: reason.trim() });
  }
  if (entries.length === 0) throw new Error('triage file has no rows');
  const identities = entries.map((entry) => entry.identity);
  if (new Set(identities).size !== identities.length) {
    throw new Error('triage identities must be unique');
  }
  const sorted = [...identities].sort();
  if (identities.some((identity, index) => identity !== sorted[index])) {
    throw new Error('triage rows must be sorted by identity');
  }
  return entries;
}

/** Pinned from both sides: the reviewed set can neither grow nor lag a fix. */
export function blindspotTriagePinProblems(entries, size = TRIAGE_SIZE, hash = TRIAGE_SHA256) {
  const problems = [];
  if (entries.length !== size) {
    problems.push(`blind-spot triage has ${entries.length} rows, pinned size is ${size} (TRIAGE_SIZE)`);
  }
  const digest = createHash('sha256').update(JSON.stringify(entries)).digest('hex');
  if (digest !== hash) {
    problems.push(
      'blind-spot triage content does not match TRIAGE_SHA256: a new, changed or removed row needs a reviewed pin update',
    );
  }
  return problems;
}

/** A triage row may not disagree with the closed identity-lifecycle catalogue. */
export function blindspotTriageCatalogueProblems(entries, allowlist) {
  const sanctioned = new Set(allowlist.map((entry) => entry.identity));
  const problems = [];
  for (const entry of entries) {
    if (entry.class === IDENTITY_LIFECYCLE_CLASS && !sanctioned.has(entry.identity)) {
      problems.push(
        `triage row ${entry.identity}: class ${IDENTITY_LIFECYCLE_CLASS} must also be a sanctioned allowlist entry`,
      );
    }
    if (entry.class !== IDENTITY_LIFECYCLE_CLASS && sanctioned.has(entry.identity)) {
      problems.push(
        `triage row ${entry.identity}: already sanctioned by the identity-lifecycle catalogue; drop the triage row`,
      );
    }
  }
  return problems;
}

/**
 * A row's first `<file>:<line>` citation must point at the query the row
 * accepts, so a reviewer who follows it reads the right code. The citation
 * must be in the identity's own file, and:
 *   TENANCY-001/002  a `<delegate>.<model>.<method>(` call (decided on the AST,
 *                    so a comment naming the query never matches) whose method
 *                    token is on the cited line or up to CITATION_SPAN lines
 *                    after it (a call split by formatting). A FIX row names
 *                    the predicate it added, so its citation may instead lie
 *                    inside such a call whose filter now carries tenant scope.
 *   TENANCY-003      the declaration: the function label (or, for an
 *                    anonymous function, the dropped parameter) on the cited
 *                    line or up to CITATION_SPAN lines after it.
 * `readSource` returns the file text, or null when it is gone.
 */
const CITATION_SPAN = 3;
const TRIAGE_CITATION_PARTS = /\b([\w./-]+\.(?:ts|tsx|dart|mjs)):(\d+)\b/;

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function queryCallsIn(path, text, model, method) {
  const source = parseSource(path, text);
  const lineOf = (position) => source.getLineAndCharacterOfPosition(position).line + 1;
  const calls = [];
  const visit = (node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === method &&
      ts.isPropertyAccessExpression(node.expression.expression) &&
      node.expression.expression.name.text === model
    ) {
      const argument = node.arguments[0];
      const filter =
        argument && ts.isObjectLiteralExpression(argument)
          ? propertyNamed(argument, CREATE_METHODS.has(method) ? 'data' : 'where', source)
          : undefined;
      calls.push({
        nameLine: lineOf(node.expression.name.getStart(source)),
        startLine: lineOf(node.getStart(source)),
        endLine: lineOf(node.getEnd()),
        scoped: Boolean(filter && filterCarriesTenantScope(filter.initializer)),
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return calls;
}

export function triageCitationProblems(entries, readSource) {
  const problems = [];
  for (const entry of entries) {
    const where = `triage row ${entry.identity}`;
    const [probe, path, subject, shape] = entry.identity.split('|');
    const match = TRIAGE_CITATION_PARTS.exec(entry.reason);
    if (!match) {
      problems.push(`${where}: triage citation does not name the query (no <file>:<line>)`);
      continue;
    }
    const [citation, file, lineText] = match;
    if (file !== path) {
      problems.push(
        `${where}: triage citation does not name the query: ${citation} is not in ${path}`,
      );
      continue;
    }
    const text = readSource(file);
    if (text === null) {
      problems.push(`${where}: triage citation does not name the query: ${file} does not exist`);
      continue;
    }
    const line = Number(lineText);
    const lines = text.split('\n');
    if (!Number.isSafeInteger(line) || line < 1 || line > lines.length) {
      problems.push(`${where}: triage citation does not name the query: ${citation} is outside ${file}`);
      continue;
    }
    let named = false;
    if (probe === 'TENANCY-003') {
      const label = subject === '<anonymous>' ? shape.replace(/^param:/, '') : subject;
      const window = lines.slice(line - 1, line + CITATION_SPAN).join('\n');
      named = new RegExp(`(?<![\\w$])${escapeRegExp(label)}(?![\\w$])`).test(window);
    } else if (/\.(?:ts|tsx)$/.test(file)) {
      const [model, method] = subject.split('.');
      named = queryCallsIn(file, text, model, method).some(
        (call) =>
          (call.nameLine >= line && call.nameLine <= line + CITATION_SPAN) ||
          (entry.class === TRIAGE_FIX &&
            call.scoped &&
            line >= call.startLine &&
            line <= call.endLine),
      );
    }
    if (!named) {
      problems.push(`${where}: triage citation does not name the query: ${citation} does not hold ${subject}`);
    }
  }
  return problems;
}

/**
 * Split measured identities into triaged (BASELINE/IDENTITY_LIFECYCLE), fixed
 * (must be absent) and debt. A triaged identity that stopped occurring and a
 * fixed identity that came back are both failures — that is what keeps this
 * file a reviewed record instead of a wildcard.
 */
export function partitionBlindspotTriage(identities, entries) {
  const accepted = new Map();
  const fixed = new Set();
  for (const entry of entries) {
    if (entry.class === TRIAGE_FIX) fixed.add(entry.identity);
    else accepted.set(entry.identity, entry.class);
  }
  const measured = new Set(identities);
  const debt = [];
  const sanctioned = [];
  for (const identity of identities) {
    if (accepted.has(identity)) sanctioned.push(identity);
    else debt.push(identity);
  }
  const stale = [...accepted.keys()].filter((identity) => !measured.has(identity));
  const reappeared = [...fixed].filter((identity) => measured.has(identity));
  return { debt, sanctioned, stale, reappeared };
}

// ----------------------------------------------------------------- selftest

const FIXTURE_SCHEMA = `
model students {
  id String @id
  tenant_id String
}
model user_roles {
  id String @id
  tenant_id String
  user_id String
  role String
}
model plans {
  id String @id
}
`;

const SELFTEST = [
  {
    name: 'a comment that mentions tenant does NOT exempt an unscoped where',
    run: () =>
      expectIdentities(
        prismaTenantFilterFindings({
          path: 'x.ts',
          models: tenantScopedModels(FIXTURE_SCHEMA),
          text: `async function f(prisma, id) {
  return prisma.students.findFirst({
    // tenant-scoped by construction, see the tenant guard above
    /* tenant_id is applied by the caller */
    where: { id },
    select: { id: true },
  });
}`,
        }),
        ['TENANCY-001|x.ts|students.findFirst|where:id'],
      ),
  },
  {
    name: 'R141 regression: the deprovision shape with its "tenant-role deletion" comment IS caught',
    run: () =>
      expectIdentities(
        prismaTenantFilterFindings({
          path: 'backend/src/users/users-deprovision.helper.ts',
          models: tenantScopedModels(FIXTURE_SCHEMA),
          text: `async function assertActorCanDeprovision(prisma, tenantId, actorUserId, targetUserId) {
  return prisma.user_roles.findMany({
    // prisma-scan-allow-unbounded: this distinct authorization catalogue must
    // include every role before the uncapped tenant-role deletion below.
    where: { user_id: targetUserId },
    select: { role: true },
    distinct: ['role'],
  });
}`,
        }),
        [
          'TENANCY-001|backend/src/users/users-deprovision.helper.ts|user_roles.findMany|where:user_id',
        ],
      ),
  },
  {
    name: 'R141 regression: restoring tenant_id in that same call clears the finding',
    run: () =>
      expectIdentities(
        prismaTenantFilterFindings({
          path: 'backend/src/users/users-deprovision.helper.ts',
          models: tenantScopedModels(FIXTURE_SCHEMA),
          text: `async function assertActorCanDeprovision(prisma, tenantId, actorUserId, targetUserId) {
  return prisma.user_roles.findMany({
    // prisma-scan-allow-unbounded: this distinct authorization catalogue must
    // include every role before the uncapped tenant-role deletion below.
    where: { user_id: targetUserId, tenant_id: tenantId },
    select: { role: true },
    distinct: ['role'],
  });
}`,
        }),
        [],
      ),
  },
  {
    name: 'AND: [{ tenant_id }] is a tenant scope',
    run: () =>
      expectIdentities(
        prismaTenantFilterFindings({
          path: 'x.ts',
          models: tenantScopedModels(FIXTURE_SCHEMA),
          text: 'async function f(prisma, tenantId){ return prisma.students.findMany({ where: { AND: [{ tenant_id: tenantId }, { id }] } }); }',
        }),
        [],
      ),
  },
  {
    name: 'a nested relation filter carrying tenant_id is a tenant scope',
    run: () =>
      expectIdentities(
        prismaTenantFilterFindings({
          path: 'x.ts',
          models: tenantScopedModels(FIXTURE_SCHEMA),
          text: 'async function f(prisma, tenantId){ return prisma.students.findFirst({ where: { id, school: { tenant_id: tenantId } } }); }',
        }),
        [],
      ),
  },
  {
    name: 'OR with one unscoped branch is NOT a tenant scope',
    run: () =>
      expectIdentities(
        prismaTenantFilterFindings({
          path: 'x.ts',
          models: tenantScopedModels(FIXTURE_SCHEMA),
          text: 'async function f(prisma, tenantId){ return prisma.students.findMany({ where: { OR: [{ tenant_id: tenantId }, { id }] } }); }',
        }),
        ['TENANCY-001|x.ts|students.findMany|where:OR'],
      ),
  },
  {
    name: 'a literal value list is not a tenant predicate',
    run: () =>
      expectIdentities(
        prismaTenantFilterFindings({
          path: 'x.ts',
          models: tenantScopedModels(FIXTURE_SCHEMA),
          text: "async function f(prisma){ return prisma.students.findMany({ where: { status: { in: ['active', 'archived'] } } }); }",
        }),
        ['TENANCY-001|x.ts|students.findMany|where:status'],
      ),
  },
  {
    name: 'a role constant that merely contains the word tenant does not exempt',
    run: () =>
      expectIdentities(
        prismaTenantFilterFindings({
          path: 'x.ts',
          models: tenantScopedModels(FIXTURE_SCHEMA),
          text: 'async function f(prisma, userId){ return prisma.user_roles.findFirst({ where: { user_id: userId, role: { in: [...TENANT_OWNING_ROLES] } } }); }',
        }),
        ['TENANCY-001|x.ts|user_roles.findFirst|where:user_id,role'],
      ),
  },
  {
    name: 'a tenant-scoped ID-only filter is reported',
    run: () =>
      expectIdentities(
        prismaTenantFilterFindings({
          path: 'x.ts',
          models: tenantScopedModels(FIXTURE_SCHEMA),
          text: 'async function f(prisma){ return prisma.students.findFirst({ where: { id } }); }',
        }),
        ['TENANCY-001|x.ts|students.findFirst|where:id'],
      ),
  },
  {
    name: 'a tenant_id predicate is not reported',
    run: () =>
      expectIdentities(
        prismaTenantFilterFindings({
          path: 'x.ts',
          models: tenantScopedModels(FIXTURE_SCHEMA),
          text: 'async function f(prisma, tenant_id){ return prisma.students.findFirst({ where: { id, tenant_id } }); }',
        }),
        [],
      ),
  },
  {
    name: 'a compound unique that begins with tenant_id is not reported',
    run: () =>
      expectIdentities(
        prismaTenantFilterFindings({
          path: 'x.ts',
          models: tenantScopedModels(FIXTURE_SCHEMA),
          text: 'async function f(prisma){ return prisma.students.update({ where: { tenant_id_id: { tenant_id: a, id: b } }, data: { name } }); }',
        }),
        [],
      ),
  },
  {
    name: 'a spread scope object is left alone (unreadable, not proven safe)',
    run: () =>
      expectIdentities(
        prismaTenantFilterFindings({
          path: 'x.ts',
          models: tenantScopedModels(FIXTURE_SCHEMA),
          text: 'async function f(prisma){ return prisma.students.findMany({ where: { ...scope(actor), id } }); }',
        }),
        [],
      ),
  },
  {
    name: 'a model with no tenant_id column is not reported',
    run: () =>
      expectIdentities(
        prismaTenantFilterFindings({
          path: 'x.ts',
          models: tenantScopedModels(FIXTURE_SCHEMA),
          text: 'async function f(prisma){ return prisma.plans.findFirst({ where: { id } }); }',
        }),
        [],
      ),
  },
  {
    name: 'a tenant-scoped create with a literal data object is reported',
    run: () =>
      expectIdentities(
        prismaTenantFilterFindings({
          path: 'x.ts',
          models: tenantScopedModels(FIXTURE_SCHEMA),
          text: 'async function f(prisma){ return prisma.students.create({ data: { name, school_id } }); }',
        }),
        ['TENANCY-001|x.ts|students.create|data:name,school_id'],
      ),
  },
  {
    name: 'a create whose data is built by a helper call is left alone',
    run: () =>
      expectIdentities(
        prismaTenantFilterFindings({
          path: 'x.ts',
          models: tenantScopedModels(FIXTURE_SCHEMA),
          text: 'async function f(prisma){ return prisma.students.create({ data: rowFor(scope) }); }',
        }),
        [],
      ),
  },
  {
    name: 'the same call twice is two identities, so a baseline cannot absorb a copy',
    run: () => {
      const findings = prismaTenantFilterFindings({
        path: 'x.ts',
        models: tenantScopedModels(FIXTURE_SCHEMA),
        text: 'async function f(prisma){ await prisma.students.delete({ where: { id: a } }); await prisma.students.delete({ where: { id: b } }); }',
      });
      const identities = findings.map((finding) => finding.identity);
      return identities.length === 2 && new Set(identities).size === 1;
    },
  },
  {
    name: 'a role read that cannot see organization_id is reported',
    run: () =>
      expectIdentities(
        roleRowOrganizationFindings({
          path: 'y.ts',
          text: 'async function f(prisma, userId){ return prisma.user_roles.findMany({ where: { user_id: userId }, select: { role: true } }); }',
        }),
        ['TENANCY-002|y.ts|user_roles.findMany|select:role'],
      ),
  },
  {
    name: 'a role read that selects organization_id is not reported',
    run: () =>
      expectIdentities(
        roleRowOrganizationFindings({
          path: 'y.ts',
          text: 'async function f(prisma, userId){ return prisma.user_roles.findMany({ where: { user_id: userId }, select: { role: true, organization_id: true } }); }',
        }),
        [],
      ),
  },
  {
    name: 'a role read filtered by organization is not reported',
    run: () =>
      expectIdentities(
        roleRowOrganizationFindings({
          path: 'y.ts',
          text: 'async function f(prisma, organizationId){ return prisma.user_roles.findMany({ where: { organization_id: organizationId }, select: { role: true } }); }',
        }),
        [],
      ),
  },
  {
    name: 'a dead scope parameter is reported, a used one is not',
    run: () => {
      const dead = deadScopeParameterFindings({
        path: 'z.ts',
        text: 'export function load(schoolId: string) { return client.get("/x"); }',
      });
      const used = deadScopeParameterFindings({
        path: 'z.ts',
        text: 'export function load(schoolId: string) { return client.get("/x", { params: { schoolId } }); }',
      });
      return dead.length === 1 && used.length === 0;
    },
  },
  {
    name: 'a destructured dead scope parameter is reported',
    run: () => {
      const findings = deadScopeParameterFindings({
        path: 'z.ts',
        text: 'export const load = async ({ schoolId }: { schoolId: string }) => client.get("/x");',
      });
      return findings.length === 1;
    },
  },
  {
    name: 'a stored parameter property is not a dropped scope argument',
    run: () => {
      const findings = deadScopeParameterFindings({
        path: 'z.ts',
        text: 'export class E extends Error { constructor(message: string, readonly schoolId?: string) { super(message); } }',
      });
      return findings.length === 0;
    },
  },
  {
    name: 'a Dart declaration that drops the scope argument is reported',
    run: () =>
      expectIdentities(
        dartDeadScopeParameterFindings({
          path: 'a.dart',
          text: 'Future<void> load({\n  required String organizationId,\n}) async {\n  await client.get("/x");\n}\n',
        }),
        ['TENANCY-003|a.dart|load|param:organizationId'],
      ),
  },
  {
    name: 'a Dart declaration that sends the scope argument is not reported',
    run: () =>
      expectIdentities(
        dartDeadScopeParameterFindings({
          path: 'a.dart',
          text: 'Future<void> load({\n  required String organizationId,\n}) async {\n  await client.get("/x", queryParameters: {"organization_id": organizationId});\n}\n',
        }),
        [],
      ),
  },
  {
    name: 'a Dart call site is not a declaration',
    run: () =>
      expectIdentities(
        dartDeadScopeParameterFindings({
          path: 'a.dart',
          text: 'final result = await load(\n  organizationId: organizationId,\n);\n',
        }),
        [],
      ),
  },
  {
    name: 'the shrink-only ratchet rejects an unrecorded identity',
    run: () => {
      const comparison = compare(['TENANCY-001|x.ts|students.findFirst|where:id'], []);
      return comparison.regressions.length === 1 && comparison.improvements.length === 0;
    },
  },
  {
    name: 'the shrink-only ratchet rejects a stale entry',
    run: () => {
      const comparison = compare(
        [],
        ['TENANCY-001|x.ts|students.findFirst|where:id'],
      );
      return comparison.improvements.length === 1 && comparison.regressions.length === 0;
    },
  },
  {
    name: 'a recorded identity is accepted',
    run: () => {
      const comparison = compare(
        ['TENANCY-002|y.ts|user_roles.findMany|select:role'],
        ['TENANCY-002|y.ts|user_roles.findMany|select:role'],
      );
      return comparison.regressions.length === 0 && comparison.improvements.length === 0;
    },
  },
  {
    name: 'a malformed baseline is refused',
    run: () => {
      const refused = (text) => {
        try {
          parseBaseline(text);
          return false;
        } catch {
          return true;
        }
      };
      return (
        refused('{"version":1,"entries":[]}') &&
        refused('{"version":1,"provenance":"p","entries":["nope"]}') &&
        refused('{"version":1,"provenance":"p","entries":["TENANCY-002|b|user_roles.findMany|select:role","TENANCY-001|a|students.create|data:x"]}')
      );
    },
  },
  {
    name: 'a sanctioned identity-lifecycle decision is not debt',
    run: () => {
      const decision = 'TENANCY-001|x.ts|user_roles.count|where:user_id';
      const { debt, sanctioned } = partitionIdentityLifecycle([decision], [
        { identity: decision },
      ]);
      return (
        debt.length === 0 &&
        sanctioned.length === 1 &&
        compare(debt, []).regressions.length === 0
      );
    },
  },
  {
    name: 'the same shape in a file the catalogue does not name is still debt',
    run: () => {
      const listed = 'TENANCY-001|listed.ts|user_roles.count|where:user_id';
      const unlisted = 'TENANCY-001|other.ts|user_roles.count|where:user_id';
      const partition = partitionIdentityLifecycle([unlisted], [
        { identity: listed },
      ]);
      return (
        partition.debt.length === 1 &&
        partition.debt[0] === unlisted &&
        partition.stale.length === 1 &&
        compare(partition.debt, []).regressions.length === 1
      );
    },
  },
  {
    name: 'a catalogue edit without re-pinning is refused',
    run: () => {
      const entries = parseIdentityLifecycleAllowlist(
        readFileSync(resolve(SCRIPT_ROOT, IDENTITY_LIFECYCLE_FILE), 'utf8'),
      );
      if (identityLifecyclePinProblems(entries).length !== 0) return false;
      const edited = entries.map((entry, index) =>
        index === 0 ? { ...entry, reason: `${entry.reason} Edited.` } : entry,
      );
      return identityLifecyclePinProblems(edited).length > 0;
    },
  },
  {
    name: 'an open catalogue entry is refused: class and clause are closed',
    run: () => {
      const refused = (entry) => {
        try {
          parseIdentityLifecycleAllowlist(
            JSON.stringify({
              version: 1,
              class: IDENTITY_LIFECYCLE_CLASS,
              clause: IDENTITY_LIFECYCLE_CLAUSE,
              entries: [entry],
            }),
          );
          return false;
        } catch {
          return true;
        }
      };
      const base = {
        identity: 'TENANCY-001|x.ts|user_roles.count|where:user_id',
        class: IDENTITY_LIFECYCLE_CLASS,
        clause: IDENTITY_LIFECYCLE_CLAUSE,
        reason: 'Deprovision decides the global identity lifecycle; long enough reasoning text.',
        uniformResponseTest: 'x.spec.ts::a test',
        proof: 'x.spec.ts:1',
      };
      return (
        refused({ ...base, class: 'PLATFORM_CONTROL_PLANE' }) &&
        refused({ ...base, clause: 'INV-TENANCY-002' }) &&
        refused({ ...base, reason: 'too short' }) &&
        refused({ ...base, proof: 'x.spec.ts' }) &&
        refused({ ...base, uniformResponseTest: 'no-test-name' })
      );
    },
  },
  {
    name: 'a triaged BASELINE row is not debt, and a stale one fails',
    run: () => {
      const identity = 'TENANCY-001|x.ts|students.findFirst|where:id';
      const entry = {
        identity,
        class: TRIAGE_BASELINE,
        reason:
          'x.ts:12 the row was just read by a tenant-scoped query in this same function.',
      };
      const live = partitionBlindspotTriage([identity], [entry]);
      const gone = partitionBlindspotTriage([], [entry]);
      return (
        live.debt.length === 0 &&
        live.sanctioned.length === 1 &&
        live.stale.length === 0 &&
        gone.stale.length === 1 &&
        compare(live.debt, []).regressions.length === 0
      );
    },
  },
  {
    name: 'a FIX row must be absent, so a deleted predicate fails the gate',
    run: () => {
      const entry = {
        identity: 'TENANCY-001|backend/src/users/users-deprovision.helper.ts|user_roles.findMany|where:user_id',
        class: TRIAGE_FIX,
        reason:
          'backend/src/users/users-deprovision.helper.ts:54 the tenant predicate is asserted before the write.',
      };
      const reappeared = partitionBlindspotTriage([entry.identity], [entry]);
      const fixed = partitionBlindspotTriage([], [entry]);
      return (
        reappeared.reappeared.length === 1 &&
        reappeared.debt.length === 1 &&
        fixed.reappeared.length === 0
      );
    },
  },
  {
    name: 'an open or uncited triage row is refused',
    run: () => {
      const refused = (row) => {
        try {
          parseBlindspotTriage(row);
          return false;
        } catch {
          return true;
        }
      };
      const identity = 'TENANCY-001|x.ts|students.findFirst|where:id';
      return (
        refused(`${identity} | ACCEPTED | x.ts:12 a reason that is comfortably long enough to pass the floor.`) &&
        refused(`${identity} | BASELINE | x.ts:12 too short`) &&
        refused(`${identity} | BASELINE | a reason with no file and line citation at all, quite long though`)
      );
    },
  },
  {
    name: 'a triage row may not disagree with the identity-lifecycle catalogue',
    run: () => {
      const listed = 'TENANCY-001|x.ts|user_roles.count|where:user_id';
      const allowlist = [{ identity: listed }];
      const missing = blindspotTriageCatalogueProblems(
        [{ identity: listed, class: IDENTITY_LIFECYCLE_CLASS, reason: 'x.ts:1 long enough reason text.' }],
        [],
      );
      const agreed = blindspotTriageCatalogueProblems(
        [{ identity: listed, class: IDENTITY_LIFECYCLE_CLASS, reason: 'x.ts:1 long enough reason text.' }],
        allowlist,
      );
      const duplicated = blindspotTriageCatalogueProblems(
        [{ identity: listed, class: TRIAGE_BASELINE, reason: 'x.ts:1 long enough reason text.' }],
        allowlist,
      );
      return (
        missing.length === 1 && agreed.length === 0 && duplicated.length === 1
      );
    },
  },
  {
    name: 'a triage citation must name the query it justifies',
    run: () => {
      const files = {
        'x.ts': [
          'async function resolveTenant(prisma, userId) {',
          '  // profiles.findUnique is named in this comment only',
          '  const profile = await prisma.profiles',
          '    .findUnique({',
          '      where: { id: userId },',
          '    });',
          '  return profile;',
          '}',
          'async function fixed(prisma, tenantId, id) {',
          '  return prisma.user_roles.findMany({',
          '    where: { user_id: id, tenant_id: tenantId },',
          '  });',
          '}',
        ].join('\n'),
        'y.ts': 'async function g(prisma, id) { return prisma.profiles.findUnique({ where: { id } }); }',
        'c.ts': '// prisma.profiles.findUnique({ where: { id } })\nexport const unrelated = 1;\n',
      };
      const readSource = (path) => files[path] ?? null;
      const row = (reason, klass = TRIAGE_BASELINE, identity = 'TENANCY-001|x.ts|profiles.findUnique|where:id') => ({
        identity,
        class: klass,
        reason,
      });
      const problems = (entry) => triageCitationProblems([entry], readSource);
      const fix = 'TENANCY-001|x.ts|user_roles.findMany|where:user_id';
      return (
        // The call starts on the cited line and its method is split onto the next.
        problems(row('x.ts:3 resolveTenant() reads the caller profile by its global id key.')).length === 0 &&
        // A line without the query, a query only named in a comment, or a line
        // past the file end fails.
        problems(row('x.ts:7 resolveTenant() reads the caller profile by its global id key.')).length === 1 &&
        problems(
          row('c.ts:1 resolveTenant() reads the caller profile by its global id key.', TRIAGE_BASELINE, 'TENANCY-001|c.ts|profiles.findUnique|where:id'),
        ).length === 1 &&
        problems(row('x.ts:99 resolveTenant() reads the caller profile by its global id key.')).length === 1 &&
        // The same query in a different file is not this row's query.
        problems(row('y.ts:1 g() reads the caller profile by its global id key, same shape.')).length === 1 &&
        problems(row('z.ts:1 a citation into a file that does not exist at all, long enough.')).length === 1 &&
        // A FIX row may cite the predicate it added, inside the now-scoped call.
        problems(row('x.ts:11 the role catalogue now carries tenant_id: tenantId here.', TRIAGE_FIX, fix)).length === 0 &&
        problems(row('x.ts:11 the role catalogue now carries tenant_id: tenantId here.', TRIAGE_BASELINE, fix)).length === 1 &&
        problems(row('x.ts:5 the role catalogue now carries tenant_id: tenantId here.', TRIAGE_FIX, fix)).length === 1 &&
        // TENANCY-003 names the declaration.
        problems(row('x.ts:1 the declaration drops it.', TRIAGE_BASELINE, 'TENANCY-003|x.ts|resolveTenant|param:schoolId')).length === 0 &&
        problems(row('x.ts:9 the declaration drops it.', TRIAGE_BASELINE, 'TENANCY-003|x.ts|resolveTenant|param:schoolId')).length === 1
      );
    },
  },
];

function expectIdentities(findings, expected) {
  const actual = findings.map((finding) => finding.identity).sort();
  const wanted = [...expected].sort();
  return actual.length === wanted.length && actual.every((entry, index) => entry === wanted[index]);
}

export function selftest() {
  const failures = [];
  for (const test of SELFTEST) {
    let ok = false;
    try {
      ok = test.run() === true;
    } catch (error) {
      failures.push(`${test.name}: threw ${error.message}`);
      continue;
    }
    if (!ok) failures.push(test.name);
  }
  if (failures.length > 0) {
    for (const failure of failures) console.error(`selftest FAIL: ${failure}`);
    return 1;
  }
  console.log(`selftest OK: ${SELFTEST.length} probe and ratchet cases hold`);
  return 0;
}

// --------------------------------------------------------------------- main

function main(argv) {
  if (argv.includes('--selftest')) return selftest();
  const rootFlag = argv.indexOf('--root');
  const root = rootFlag === -1 ? SCRIPT_ROOT : resolve(argv[rootFlag + 1]);

  const schemaPath = resolve(root, SCHEMA_FILE);
  if (!existsSync(schemaPath)) {
    console.error(`FAIL: ${SCHEMA_FILE} is missing — no tenant-scoped model can be identified`);
    return 1;
  }
  const models = tenantScopedModels(readFileSync(schemaPath, 'utf8'));
  if (models.size < MIN_TENANT_SCOPED_MODELS) {
    console.error(
      `FAIL: only ${models.size} tenant-scoped models parsed (< ${MIN_TENANT_SCOPED_MODELS}) — schema parser broken?`,
    );
    return 1;
  }

  const findings = [];
  const stats = { calls: 0 };
  for (const { root: directory, minFiles, minCalls } of TS_ROOTS) {
    const directoryPath = resolve(root, directory);
    if (!existsSync(directoryPath)) {
      console.error(`FAIL: ${directory} is missing — the probe would certify a tree it never read`);
      return 1;
    }
    const files = walkTypeScript(root, directory);
    if (files.length < minFiles) {
      console.error(`FAIL: ${directory} contributed ${files.length} files (< ${minFiles})`);
      return 1;
    }
    const before = stats.calls;
    for (const path of files) {
      const text = readFileSync(resolve(root, path), 'utf8');
      findings.push(...prismaTenantFilterFindings({ path, text, models, stats }));
      findings.push(...roleRowOrganizationFindings({ path, text }));
      findings.push(...deadScopeParameterFindings({ path, text }));
    }
    const calls = stats.calls - before;
    if (calls < minCalls) {
      console.error(
        `FAIL: ${directory} contributed ${calls} calls on tenant-scoped models (< ${minCalls})`,
      );
      return 1;
    }
    console.log(`scanned ${directory}: ${files.length} files, ${calls} tenant-scoped calls`);
  }

  const dartPath = resolve(root, DART_ROOT.root);
  if (!existsSync(dartPath)) {
    console.error(`FAIL: ${DART_ROOT.root} is missing — the Dart probe would certify nothing`);
    return 1;
  }
  const dartFiles = walkDart(root, DART_ROOT.root);
  if (dartFiles.length < DART_ROOT.minFiles) {
    console.error(`FAIL: ${DART_ROOT.root} contributed ${dartFiles.length} files (< ${DART_ROOT.minFiles})`);
    return 1;
  }
  let dartDeclarations = 0;
  for (const path of dartFiles) {
    const text = readFileSync(resolve(root, path), 'utf8');
    dartDeclarations += [...text.matchAll(DART_DECLARATION)].filter(
      (match) => scopeParameterNames(match[2]).length > 0,
    ).length;
    findings.push(...dartDeadScopeParameterFindings({ path, text }));
  }
  if (dartDeclarations < DART_ROOT.minDeclarations) {
    console.error(
      `FAIL: ${DART_ROOT.root} exposed ${dartDeclarations} scope-taking declarations (< ${DART_ROOT.minDeclarations}) — the Dart detector stopped matching`,
    );
    return 1;
  }
  console.log(`scanned ${DART_ROOT.root}: ${dartFiles.length} files`);

  const identities = findings.map((finding) => finding.identity);
  const allowlistPath = resolve(root, IDENTITY_LIFECYCLE_FILE);
  if (!existsSync(allowlistPath)) {
    console.error(
      `FAIL: ${IDENTITY_LIFECYCLE_FILE} is missing — the closed IDENTITY_LIFECYCLE catalogue is part of this gate`,
    );
    return 1;
  }
  let allowlist;
  try {
    allowlist = parseIdentityLifecycleAllowlist(readFileSync(allowlistPath, 'utf8'));
  } catch (error) {
    console.error(`FAIL: ${IDENTITY_LIFECYCLE_FILE}: ${error.message}`);
    return 1;
  }
  const catalogueProblems = [
    ...identityLifecyclePinProblems(allowlist),
    ...identityLifecycleCatalogueProblems(allowlist, (path) => {
      const absolute = resolve(root, path);
      return existsSync(absolute) ? readFileSync(absolute, 'utf8') : null;
    }),
  ];
  if (catalogueProblems.length > 0) {
    console.error('FAIL: identity-lifecycle catalogue');
    for (const problem of catalogueProblems) console.error(`  ${problem}`);
    return 1;
  }
  const triagePath = resolve(root, TRIAGE_FILE);
  if (!existsSync(triagePath)) {
    console.error(
      `FAIL: ${TRIAGE_FILE} is missing — the reviewed triage of this gate's surfaced shapes is part of it`,
    );
    return 1;
  }
  let triage;
  try {
    triage = parseBlindspotTriage(readFileSync(triagePath, 'utf8'));
  } catch (error) {
    console.error(`FAIL: ${TRIAGE_FILE}: ${error.message}`);
    return 1;
  }
  const triageProblems = [
    ...blindspotTriagePinProblems(triage),
    ...blindspotTriageCatalogueProblems(triage, allowlist),
    ...triageCitationProblems(triage, (path) => {
      const absolute = resolve(root, path);
      return existsSync(absolute) ? readFileSync(absolute, 'utf8') : null;
    }),
  ];
  if (triageProblems.length > 0) {
    console.error('FAIL: blind-spot triage');
    for (const problem of triageProblems) console.error(`  ${problem}`);
    return 1;
  }
  const triaged = partitionBlindspotTriage(identities, triage);
  if (triaged.stale.length > 0 || triaged.reappeared.length > 0) {
    console.error('FAIL: blind-spot triage no longer matches the tree');
    for (const identity of triaged.stale) {
      console.error(
        `STALE triage row ${identity} - no longer occurs; remove the row and re-pin TRIAGE_SIZE/TRIAGE_SHA256`,
      );
    }
    for (const identity of triaged.reappeared) {
      console.error(
        `REAPPEARED ${identity} - a triaged FIX shape came back; restore the predicate it names`,
      );
    }
    return 1;
  }

  const { debt, sanctioned, stale } = partitionIdentityLifecycle(
    triaged.debt,
    allowlist,
  );

  const baselinePath = resolve(root, BASELINE_FILE);
  if (!existsSync(baselinePath)) {
    console.error(`FAIL: ${BASELINE_FILE} is missing — an absent reviewed baseline is not zero debt`);
    return 1;
  }
  const baseline = parseBaseline(readFileSync(baselinePath, 'utf8'));

  if (argv.includes('--update')) {
    const decision = updateShrinkOnlyRatchet({
      baselinePath,
      current: debt,
      parseBaseline,
      compare,
      serialize: (current) => serializeBaseline(current),
      label: BASELINE_FILE,
    });
    console.log(
      decision.changed
        ? `baseline tightened: ${decision.baseline.length} -> ${debt.length} recorded entries`
        : `baseline unchanged: ${decision.baseline.length} recorded entries`,
    );
    return 0;
  }

  const comparison = compare(debt, baseline);
  const counts = findings.reduce((totals, finding) => {
    totals[finding.probe] = (totals[finding.probe] ?? 0) + 1;
    return totals;
  }, {});
  console.log(
    `tenancy invariants: ${identities.length} findings (` +
      `${Object.entries(counts).map(([probe, total]) => `${probe}=${total}`).join(', ') || 'none'}); ` +
      `${debt.length} current / ${baseline.length} recorded identities; ` +
      `${sanctioned.length} sanctioned IDENTITY_LIFECYCLE decisions; ` +
      `${triaged.sanctioned.length} triaged BASELINE; ` +
      `${stats.calls} tenant-scoped calls scanned`,
  );
  for (const regression of comparison.regressions) console.error(`NEW   ${regression}`);
  for (const improvement of comparison.improvements) {
    console.error(`STALE ${improvement} - no longer occurs; tighten with --update (shrink-only)`);
  }
  for (const identity of stale) {
    console.error(
      `STALE ${identity} - sanctioned identity no longer occurs; remove the entry and re-pin ALLOWLIST_SIZE/ALLOWLIST_SHA256`,
    );
  }
  return comparison.regressions.length === 0 &&
    comparison.improvements.length === 0 &&
    stale.length === 0
    ? 0
    : 1;
}

process.exitCode = main(process.argv.slice(2));
