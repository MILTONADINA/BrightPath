#!/usr/bin/env node
/**
 * INV-AUTHZ-003 — a GRANT outranks an RLS policy.
 *
 * A tenant predicate is not a role gate. With `INSERT`/`UPDATE`/`DELETE`
 * granted to `authenticated`, any signed-in user writes any row of their own
 * tenant through PostgREST and bypasses every controller, DTO and RBAC check;
 * `tenant_id = get_user_tenant_id()` only confines the damage to one tenant.
 * A revocation that covered three tables and only `anon` once left the
 * identical grant open for `authenticated` across ~178 tables, because the
 * ACL was never read as a whole.
 *
 * So the migration chain is replayed statement by statement in filename
 * order, from empty, and the FINAL state is judged:
 *
 *   GRANT / REVOKE   table privileges for `authenticated` (and PUBLIC, which
 *                    authenticated inherits), including `ON ALL TABLES IN
 *                    SCHEMA public` and `ALTER DEFAULT PRIVILEGES`, which is
 *                    what a later `CREATE TABLE` inherits.
 *   CREATE / DROP / ALTER POLICY
 *                    command, roles, USING and WITH CHECK per table.
 *
 * A table is IN VIOLATION when `authenticated` ends the chain with INSERT,
 * UPDATE or DELETE and every policy that applies to that command is either a
 * bare tenant predicate or unconditional — i.e. the write is gated by tenant
 * identity alone, or by nothing. A table with no applicable policy is DENIED
 * by RLS and is not a violation; a policy naming a role, an owner column, a
 * participant relation or `auth.uid()` is a real gate.
 *
 * Dynamic SQL that could GRANT table privileges is refused: a `DO` block can
 * build a grant this replay cannot read, so it is a violation unless the file
 * is pinned in DYNAMIC_GRANT_LEGACY (frozen, empty today). A dynamic REVOKE is
 * allowed — it can only reduce privilege.
 *
 * Existing violations live in scripts/grant-before-rls-baseline.json. The gate
 * has no write mode: entries can only be deleted by hand once fixed, a stale
 * entry fails, and BASELINE_CEILING pins the count from above.
 *
 * Usage:
 *   node scripts/check-grant-before-rls.mjs
 *   node scripts/check-grant-before-rls.mjs --selftest
 *   node scripts/check-grant-before-rls.mjs --migrations-dir <scratch copy>
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, rmSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIGRATIONS_DIR = 'supabase/migrations';
const BASELINE_FILE = 'scripts/grant-before-rls-baseline.json';
const MIN_MIGRATIONS = 150;
const MIN_TABLES = 300;
const BASELINE_CEILING = 0;

/** Write privileges whose presence needs a real (non-tenant) policy. */
const WRITE = ['INSERT', 'UPDATE', 'DELETE'];

/**
 * Functions that answer "which tenant is this?" and nothing else. A predicate
 * built only from these and `tenant_id` is a tenant predicate, not a role gate.
 */
export const TENANT_HELPERS = Object.freeze([
  'get_user_tenant_id',
  'get_current_tenant_id',
  'current_tenant_id',
  'user_tenant_id',
  'auth_tenant_id',
  'tenant_id',
]);

/** Frozen: a new dynamic grant cannot be exempted by editing this list alone. */
export const DYNAMIC_GRANT_LEGACY = Object.freeze({});
export const DYNAMIC_GRANT_LEGACY_SIZE = 0;

// -------------------------------------------------------------------- lexing

const TAG_AT = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/;
const IDENT_CHAR = /[A-Za-z0-9_$\u0080-\uFFFF]/;

/**
 * Split SQL into top-level statements and the dollar-quoted bodies they carry.
 * Comments become spaces; strings and dollar quotes are preserved so a
 * semicolon inside one cannot split a statement.
 */
export function splitSql(sql) {
  const statements = [];
  const bodies = [];
  // A statement carries the dollar-quoted bodies it contains. Only `DO` blocks
  // execute at migration time; a function body is deferred code and its SQL is
  // never run by the push, so its grants are not part of this replay.
  const items = [];
  let current = '';
  let statementBodies = [];
  let index = 0;
  const closeStatement = () => {
    const text = current.trim();
    if (text.length > 0) {
      statements.push(text);
      items.push({ kind: 'statement', text, bodies: statementBodies });
    }
    current = '';
    statementBodies = [];
  };
  while (index < sql.length) {
    const char = sql[index];
    if (char === '-' && sql[index + 1] === '-') {
      while (index < sql.length && sql[index] !== '\n') index += 1;
      current += ' ';
      continue;
    }
    if (char === '/' && sql[index + 1] === '*') {
      let depth = 1;
      index += 2;
      while (index < sql.length && depth > 0) {
        if (sql[index] === '/' && sql[index + 1] === '*') {
          depth += 1;
          index += 2;
        } else if (sql[index] === '*' && sql[index + 1] === '/') {
          depth -= 1;
          index += 2;
        } else {
          index += 1;
        }
      }
      current += ' ';
      continue;
    }
    if (char === "'") {
      let end = index + 1;
      while (end < sql.length) {
        if (sql[end] === "'" && sql[end + 1] === "'") end += 2;
        else if (sql[end] === "'") break;
        else end += 1;
      }
      current += sql.slice(index, end + 1);
      index = end + 1;
      continue;
    }
    if (char === '"') {
      let end = index + 1;
      while (end < sql.length && sql[end] !== '"') end += 1;
      current += sql.slice(index, end + 1);
      index = end + 1;
      continue;
    }
    if (char === '$' && !(index > 0 && IDENT_CHAR.test(sql[index - 1]))) {
      const match = TAG_AT.exec(sql.slice(index));
      if (match) {
        const tag = match[0];
        const bodyStart = index + tag.length;
        const close = sql.indexOf(tag, bodyStart);
        const bodyEnd = close === -1 ? sql.length : close;
        const body = sql.slice(bodyStart, bodyEnd);
        bodies.push({ start: index, body });
        statementBodies.push(body);
        current += `${tag}${body}${tag}`;
        index = close === -1 ? sql.length : close + tag.length;
        continue;
      }
    }
    if (char === ';') {
      closeStatement();
      index += 1;
      continue;
    }
    current += char;
    index += 1;
  }
  closeStatement();
  return { statements, bodies, items };
}

/** Single-quoted literal contents of a fragment ('' unescaped). */
function stringLiterals(fragment) {
  const values = [];
  for (let index = 0; index < fragment.length; index += 1) {
    if (fragment[index] !== "'") continue;
    let end = index + 1;
    let value = '';
    while (end < fragment.length) {
      if (fragment[end] === "'" && fragment[end + 1] === "'") {
        value += "'";
        end += 2;
      } else if (fragment[end] === "'") {
        break;
      } else {
        value += fragment[end];
        end += 1;
      }
    }
    values.push(value);
    index = end;
  }
  return values;
}

// ------------------------------------------------------------------- replay

const TABLE_NAME = String.raw`(?:"?[A-Za-z_][A-Za-z0-9_$]*"?\.)?"?([A-Za-z_][A-Za-z0-9_$]*)"?`;
const PRIVILEGE_WORD =
  '(?:SELECT|INSERT|UPDATE|DELETE|TRUNCATE|REFERENCES|TRIGGER|ALL(?:\\s+PRIVILEGES)?)';

function unquote(name) {
  return name.replace(/"/g, '').split('.').pop();
}

function splitList(text) {
  return text
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function blank() {
  return { grants: new Map(), policies: new Map(), rls: false, dynamicGrants: [], defaultWrite: new Set() };
}

function tableState(state, name) {
  if (!state.grants.has(name)) {
    state.grants.set(name, { authenticated: new Set(), public: new Set(), policies: new Map(), rls: false });
  }
  return state.grants.get(name);
}

function applyPrivileges(target, privileges, direction) {
  for (const privilege of privileges) {
    if (direction === 'GRANT') target.add(privilege);
    else target.delete(privilege);
  }
}

const TABLE_PRIVILEGES = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'];

function privilegesOf(text) {
  const words = text
    .toUpperCase()
    .split(/\s*,\s*|\s+/)
    .filter((word) => word.length > 0);
  const expanded = new Set();
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    if (word === 'ALL') {
      // `ALL` must expand to the concrete privileges: a later
      // `REVOKE ALL` has to remove the individual grants, not a token no
      // grant ever stored.
      for (const privilege of TABLE_PRIVILEGES) expanded.add(privilege);
      if (words[index + 1] === 'PRIVILEGES') index += 1;
    } else if (TABLE_PRIVILEGES.includes(word)) {
      expanded.add(word);
    }
  }
  return expanded;
}

/** Roles a GRANT/REVOKE names, normalised to `authenticated` / `public` / other. */
function granteesOf(text) {
  const roles = new Set();
  for (const role of splitList(text)) {
    const clean = unquote(role.split(/\s+/)[0]).toLowerCase();
    if (!clean) continue;
    roles.add(clean);
  }
  return roles;
}

/**
 * Apply one GRANT/REVOKE statement to the replay state.
 * Returns false when the statement is not a table privilege statement.
 */
function applyPrivilegeStatement(statement, state) {
  const match = new RegExp(
    String.raw`^(GRANT|REVOKE)\s+(.+?)\s+ON\s+(.+?)\s+(TO|FROM)\s+(.+)$`,
    'i',
  ).exec(statement);
  if (!match) return false;
  const [, direction, privilegeText, objectText, , granteeText] = match;
  // Non-table objects are out of scope, but `ON ALL TABLES IN SCHEMA public`
  // names a schema and IS a table statement — match the object kind, not the
  // presence of the word.
  if (
    /^(?:ALL\s+)?(?:SCHEMAS?|FUNCTIONS?|ROUTINES?|SEQUENCES?|TYPES?|DATABASES?|LANGUAGES?|FOREIGN\s+DATA\s+WRAPPER|TABLESPACE)\b/i.test(
      objectText.trim(),
    )
  ) {
    return true;
  }
  const privileges = privilegesOf(privilegeText);
  if (privileges.size === 0) return true;
  const roles = granteesOf(granteeText);
  const applies = roles.has('authenticated') || roles.has('public');
  if (!applies) return true;

  const allTables = /^ALL\s+TABLES\s+IN\s+SCHEMA\s+(?:"?public"?|public)$/i.test(objectText.trim());
  if (allTables) {
    const existing = state.grants.size === 0 ? [] : [...state.grants.keys()];
    for (const table of existing) {
      const entry = tableState(state, table);
      if (roles.has('authenticated')) applyPrivileges(entry.authenticated, privileges, direction);
      if (roles.has('public')) applyPrivileges(entry.public, privileges, direction);
    }
    for (const privilege of privileges) {
      if (direction === 'GRANT') state.wildcard.add(privilege);
      else state.wildcard.delete(privilege);
    }
    return true;
  }

  const names = (/^(?:TABLE\s+)?(.+)$/i.exec(objectText.trim()) ?? [null, objectText])[1];
  for (const name of splitList(names)) {
    const clean = unquote(name.split(/\s+/)[0]);
    if (/^(?:ONLY|TABLES?)$/i.test(clean)) continue;
    const entry = tableState(state, clean);
    if (roles.has('authenticated')) applyPrivileges(entry.authenticated, privileges, direction);
    if (roles.has('public')) applyPrivileges(entry.public, privileges, direction);
  }
  return true;
}

/** Whether a predicate is satisfied by tenant identity alone. */
export function isTenantOnly(expression) {
  if (expression === null || expression === undefined) return false;
  let text = expression.trim();
  while (text.startsWith('(') && text.endsWith(')')) {
    const inner = text.slice(1, -1).trim();
    if (balanced(inner)) text = inner;
    else break;
  }
  if (text.length === 0) return false;
  const conjuncts = splitTopLevel(text, /\s+AND\s+/i);
  if (conjuncts.length === 0) return false;
  return conjuncts.every((conjunct) => tenantConjunct(conjunct.trim()));
}

function balanced(text) {
  let depth = 0;
  for (const char of text) {
    if (char === '(') depth += 1;
    else if (char === ')') depth -= 1;
    if (depth < 0) return false;
  }
  return depth === 0;
}

function splitTopLevel(text, separator) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (depth === 0) {
      const rest = text.slice(index);
      const match = rest.match(separator);
      if (match && match.index === 0) {
        parts.push(current);
        current = '';
        index += match[0].length - 1;
        continue;
      }
    }
    current += char;
  }
  parts.push(current);
  return parts.filter((part) => part.trim().length > 0);
}

function tenantConjunct(conjunct) {
  let text = conjunct.trim();
  while (text.startsWith('(') && text.endsWith(')')) {
    const inner = text.slice(1, -1).trim();
    if (balanced(inner)) text = inner;
    else break;
  }
  const equality = /^(?:(?:"?public"?\.)?(?:\w+\.)?)?tenant_id\s*=\s*(.+)$/i.exec(text);
  if (equality) return tenantIdentity(equality[1]);
  const membership = /^(?:(?:"?public"?\.)?(?:\w+\.)?)?tenant_id\s+IN\s*\((.+)\)$/i.exec(text);
  if (membership) {
    const inner = membership[1];
    if (/^\s*SELECT\b/i.test(inner)) {
      return /tenant_id/i.test(inner) && innerTokensAreTenant(inner);
    }
    return tenantList(inner);
  }
  const reverse = /^(.+?)\s*=\s*(?:(?:"?public"?\.)?(?:\w+\.)?)?tenant_id$/i.exec(text);
  if (reverse) return tenantIdentity(reverse[1]);
  return false;
}

function tenantIdentity(fragment) {
  let text = fragment.trim().replace(/::\s*[A-Za-z_][A-Za-z0-9_]*(\[\])?/g, '').trim();
  while (text.startsWith('(') && text.endsWith(')')) {
    const inner = text.slice(1, -1).trim();
    if (balanced(inner)) text = inner;
    else break;
  }
  const call = new RegExp(
    `^(?:(?:"?public"?\\.)?(?:auth\\.)?)(${TENANT_HELPERS.join('|')})\\s*\\(\\s*\\)$`,
    'i',
  ).exec(text);
  if (call) return true;
  // The tenant claim read straight from the token is the same answer as a
  // helper: `auth.jwt() ->> 'tenant_id'`, `auth.jwt() -> 'app_metadata' ->>
  // 'tenant_id'`, or the `request.jwt.claims` setting. None of them names a role.
  const claim =
    /^(?:auth\.)?jwt\s*\(\s*\)(?:\s*->\s*'[A-Za-z_]+')*\s*->>\s*'tenant_id'$/i.test(text) ||
    /^\(?\s*current_setting\s*\(\s*'request\.jwt\.claims?'\s*(?:,\s*true\s*)?\)(?:\s*::\s*jsonb?)?\s*\)?\s*->>\s*'tenant_id'$/i.test(text);
  if (claim) return true;
  // `(SELECT get_user_tenant_id())` is the same answer spelled as a subquery.
  const scalar = /^SELECT\s+(.+)$/i.exec(text);
  if (scalar) return tenantIdentity(scalar[1]);
  return false;
}

function tenantList(inner) {
  const items = splitList(inner);
  if (items.length === 0) return false;
  return items.every(
    (item) =>
      /^\s*(?:(?:"?public"?\.)?(?:\w+\.)?)?tenant_id\s*$/i.test(item) ||
      tenantIdentity(item),
  );
}

function innerTokensAreTenant(sql) {
  const identifiers = sql.match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? [];
  const allowed = new Set([
    'select',
    'from',
    'where',
    'and',
    'or',
    'in',
    'tenant_id',
    'public',
    ...TENANT_HELPERS,
  ]);
  return identifiers.every((identifier) => allowed.has(identifier.toLowerCase()));
}

function isUnconditional(expression) {
  if (typeof expression !== 'string') return false;
  return /^\s*\(*\s*true\s*\)*\s*$/i.test(expression);
}

/** Parse a CREATE/ALTER POLICY statement into a policy record. */
export function parsePolicy(statement) {
  const create = /^(?:CREATE|ALTER)\s+POLICY\s+(?:"([^"]+)"|([A-Za-z_][A-Za-z0-9_]*))\s+ON\s+(.+)$/is.exec(
    statement,
  );
  if (!create) return null;
  const name = create[1] ?? create[2];
  const rest = create[3];
  const tableMatch = new RegExp(String.raw`^${TABLE_NAME}`, 'i').exec(rest.trim());
  if (!tableMatch) return null;
  const table = tableMatch[1];
  const tail = rest.trim().slice(tableMatch[0].length);
  const command = (/\bFOR\s+(ALL|SELECT|INSERT|UPDATE|DELETE)\b/i.exec(tail)?.[1] ?? 'ALL').toUpperCase();
  const rolesText = /\bTO\s+(.+?)(?=\s+(?:USING|WITH\s+CHECK)\b|$)/is.exec(tail)?.[1];
  const roles = rolesText
    ? splitList(rolesText).map((role) => unquote(role).toLowerCase())
    : ['public'];
  const using = extractClause(tail, 'USING');
  const check = extractClause(tail, 'WITH CHECK');
  return { name, table, command, roles, using, check, permissive: !/\bAS\s+RESTRICTIVE\b/i.test(tail) };
}

/** The parenthesised expression following a clause keyword, or null. */
function extractClause(text, keyword) {
  const pattern = new RegExp(`\\b${keyword.replace(' ', '\\s+')}\\s*\\(`, 'i');
  const match = pattern.exec(text);
  if (!match) return null;
  let depth = 0;
  const start = match.index + match[0].length - 1;
  for (let index = start; index < text.length; index += 1) {
    if (text[index] === '(') depth += 1;
    else if (text[index] === ')') {
      depth -= 1;
      if (depth === 0) return text.slice(start + 1, index).trim();
    }
  }
  return null;
}

/** Replay the migration chain into the final privilege + policy state. */
export function replay(files) {
  const state = blank();
  state.wildcard = new Set();
  state.defaultPrivileges = new Set();
  const order = [...files].sort((left, right) => left.name.localeCompare(right.name));
  for (const file of order) {
    const { items } = splitSql(file.sql);
    for (const item of items) {
      if (item.kind === 'statement') {
        applyStatement(item.text, item.bodies ?? [], file.name, state);
      }
    }
  }
  return state;
}

/**
 * Apply one statement. Dollar-quoted bodies are reached only from a `DO`
 * statement: a function body is deferred code the migration push never runs.
 */
function applyStatement(statement, bodies, fileName, state) {
  const normalized = statement.replace(/\s+/g, ' ');
  const created = new RegExp(
    String.raw`^CREATE\s+(?:UNLOGGED\s+|TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?${TABLE_NAME}`,
    'i',
  ).exec(normalized);
  if (created) {
    const entry = tableState(state, created[1]);
    applyPrivileges(entry.authenticated, state.defaultPrivileges, 'GRANT');
    applyPrivileges(entry.public, state.defaultPrivileges, 'GRANT');
    return;
  }
  const dropped = new RegExp(String.raw`^DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?(.+)$`, 'i').exec(normalized);
  if (dropped) {
    for (const name of splitList(dropped[1])) {
      const clean = unquote(name.split(/\s+/)[0]);
      state.grants.delete(clean);
      state.policies.delete(clean);
    }
    return;
  }
  const rls = new RegExp(
    String.raw`^ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?${TABLE_NAME}\s+(ENABLE|DISABLE)\s+ROW\s+LEVEL\s+SECURITY\b`,
    'i',
  ).exec(normalized);
  if (rls) {
    const entry = tableState(state, rls[1]);
    entry.rls = rls[2].toUpperCase() === 'ENABLE';
    return;
  }
  const defaultPrivileges = new RegExp(
    String.raw`^ALTER\s+DEFAULT\s+PRIVILEGES\b.*\b(GRANT|REVOKE)\s+(${PRIVILEGE_WORD}[^;]*?)\s+ON\s+(TABLES|ALL\s+TABLES\s+IN\s+SCHEMA\s+public)\s+(TO|FROM)\s+(.+)$`,
    'i',
  ).exec(normalized);
  if (defaultPrivileges) {
    const [, direction, privilegeText, object, , granteeText] = defaultPrivileges;
    if (!/\bIN\s+SCHEMA\s+public\b/i.test(normalized) && !/\bTABLES\b/i.test(object)) return;
    const roles = granteesOf(granteeText);
    if (!roles.has('authenticated') && !roles.has('public')) return;
    applyPrivileges(state.defaultPrivileges, privilegesOf(privilegeText), direction);
    return;
  }
  const policy = /^DROP\s+POLICY\s+(?:IF\s+EXISTS\s+)?(?:"([^"]+)"|([A-Za-z_][A-Za-z0-9_]*))\s+ON\s+(.+)$/is.exec(
    normalized,
  );
  if (policy) {
    const name = policy[1] ?? policy[2];
    const tableMatch = new RegExp(String.raw`^${TABLE_NAME}`, 'i').exec(policy[3].trim());
    if (tableMatch) {
      const entry = tableState(state, tableMatch[1]);
      entry.policies.delete(name);
    }
    return;
  }
  const parsedPolicy = parsePolicy(statement);
  if (parsedPolicy) {
    const entry = tableState(state, parsedPolicy.table);
    entry.policies.set(parsedPolicy.name, parsedPolicy);
    return;
  }
  if (applyPrivilegeStatement(normalized, state)) return;
  // A DO block that builds a table GRANT at run time cannot be replayed; a
  // dynamic REVOKE can only reduce privilege, so it is applied instead.
  if (/^DO\b/i.test(normalized)) {
    for (const body of bodies) {
      for (const literal of stringLiterals(body)) {
        if (!/\b(GRANT|REVOKE)\b/i.test(literal)) continue;
        // `IN SCHEMA public` is part of a TABLE statement; only the object
        // being granted on decides whether this is a table privilege.
        if (
          /\bON\s+(?:ALL\s+)?(?:FUNCTIONS?|ROUTINES?|SEQUENCES?|SCHEMAS?|TYPES?|DATABASES?|FOREIGN\s+DATA\s+WRAPPER)\b/i.test(
            literal,
          )
        ) {
          continue;
        }
        if (!/\b(?:TABLE|TABLES)\b/i.test(literal)) continue;
        if (!/\b(authenticated|public)\b/i.test(literal)) continue;
        const isRevoke =
          /^\s*REVOKE\b/i.test(literal.trim()) ||
          /^\s*ALTER\s+DEFAULT\s+PRIVILEGES\b[\s\S]*\bREVOKE\b/i.test(literal);
        if (isRevoke) {
          // A dynamic default-privilege revoke removes the inherited grant
          // from every table created afterwards, so the replay must not keep
          // granting what the database has already taken away.
          if (
            /\bDEFAULT\s+PRIVILEGES\b/i.test(literal) &&
            /\bREVOKE\b[^;]*\bON\s+TABLES\b/i.test(literal) &&
            /\bFROM\b[^;]*\b(?:authenticated|public)\b/i.test(literal)
          ) {
            state.defaultPrivileges.clear();
          }
          continue;
        }
        state.dynamicGrants.push({ file: fileName, sql: literal.replace(/\s+/g, ' ').trim() });
      }
    }
  }
}

/** Final effective privileges, including those inherited through PUBLIC. */
export function effectiveWrites(state, table) {
  const entry = state.grants.get(table);
  if (!entry) return new Set();
  const all = new Set([...entry.authenticated, ...entry.public]);
  return new Set(WRITE.filter((privilege) => all.has('ALL') || all.has(privilege)));
}

/** Findings: write privileges whose only applicable gate is tenant identity. */
export function findViolations(state) {
  const violations = [];
  for (const table of [...state.grants.keys()].sort()) {
    const writes = effectiveWrites(state, table);
    if (writes.size === 0) continue;
    const entry = state.grants.get(table);
    if (!entry.rls) {
      violations.push({
        table,
        problem: 'write-grant-without-rls',
        detail: [...writes].sort().join(','),
      });
      continue;
    }
    for (const command of [...writes].sort()) {
      const applicable = [...entry.policies.values()].filter(
        (policy) =>
          (policy.command === command || policy.command === 'ALL') &&
          (policy.roles.includes('authenticated') || policy.roles.includes('public')),
      );
      if (applicable.length === 0) continue; // RLS denies: no policy, no access.
      // Permissive policies OR together and restrictive ones narrow them; with
      // no applicable permissive policy PostgreSQL denies, and a restrictive
      // policy alone grants nothing.
      const permissive = applicable.filter((policy) => policy.permissive);
      if (permissive.length === 0) continue;
      const predicates = permissive
        .flatMap((policy) => [policy.using, policy.check])
        .filter(Boolean);
      // Permissive policies are alternative paths: access is the OR of them, so
      // the command is gated only when EVERY permissive policy is gated. One
      // tenant-only or unconditional permissive policy opens the whole command.
      const policyGated = (policy) =>
        [policy.using, policy.check]
          .filter(Boolean)
          .some((predicate) => !isTenantOnly(predicate) && !isUnconditional(predicate));
      if (permissive.every(policyGated)) continue;
      violations.push({
        table,
        problem: predicates.length === 0 ? `open-write:${command}` : `tenant-only-write:${command}`,
        detail:
          predicates.length === 0
            ? '(no predicate)'
            : predicates.map((expression) => expression.replace(/\s+/g, ' ')).join(' | '),
      });
    }
  }
  return violations;
}

// ----------------------------------------------------------------- baseline

/**
 * `codeCeiling` is the reviewed in-code BASELINE_CEILING: the JSON ceiling may
 * shrink below it but never exceed it, so accepting a new violation needs a
 * reviewed change to this checker, not only an edit to the baseline file.
 */
export function baselineProblems(violations, baseline, dynamicGrants, codeCeiling = BASELINE_CEILING) {
  if (!baseline || typeof baseline !== 'object') {
    return [`${BASELINE_FILE} is missing or not an object`];
  }
  const problems = [];
  const id = (entry) => `${entry.table}:${entry.problem}`;
  const known = new Map((baseline.violations ?? []).map((entry) => [id(entry), entry]));
  const current = new Map(violations.map((entry) => [id(entry), entry]));
  for (const [key, entry] of current) {
    if (!known.has(key)) {
      problems.push(
        `new authenticated write with only a tenant gate: ${entry.table} (${entry.problem}, ${entry.detail}) — add a role/ownership predicate or record it in ${BASELINE_FILE}`,
      );
    }
  }
  for (const [key, entry] of known) {
    if (!current.has(key)) {
      problems.push(
        `${BASELINE_FILE} still lists ${entry.table} (${entry.problem}) but the replay no longer finds it — delete the stale entry`,
      );
    }
  }
  const ceiling = baseline.ceiling;
  if (typeof ceiling !== 'number' || Number.isNaN(ceiling)) {
    problems.push(`${BASELINE_FILE} must pin a numeric ceiling`);
  } else {
    if (ceiling > codeCeiling) {
      problems.push(`${BASELINE_FILE} ceiling ${ceiling} exceeds BASELINE_CEILING ${codeCeiling} in scripts/check-grant-before-rls.mjs`);
    }
    if (violations.length > ceiling) {
      problems.push(`${violations.length} violations exceed the pinned ceiling ${ceiling}`);
    }
  }
  for (const grant of dynamicGrants) {
    if (!(grant.file in DYNAMIC_GRANT_LEGACY)) {
      problems.push(
        `${grant.file} builds a table GRANT to a browser role dynamically (\`${grant.sql}\`) — the replay cannot read it, so pin the file or make the grant static`,
      );
    }
  }
  if (Object.keys(DYNAMIC_GRANT_LEGACY).length !== DYNAMIC_GRANT_LEGACY_SIZE) {
    problems.push('DYNAMIC_GRANT_LEGACY and its pinned size disagree');
  }
  return problems;
}

// -------------------------------------------------------------------- driver

export function readMigrations(dir) {
  return readdirSync(dir)
    .filter((name) => name.endsWith('.sql'))
    .sort()
    .map((name) => ({ name, sql: readFileSync(join(dir, name), 'utf8') }));
}

export function run(options = {}) {
  const dir = options.migrationsDir ?? join(REPO_ROOT, MIGRATIONS_DIR);
  const files = readMigrations(dir);
  if (files.length < MIN_MIGRATIONS) {
    throw new Error(`scanned only ${files.length} migrations (floor ${MIN_MIGRATIONS})`);
  }
  const state = replay(files);
  if (state.grants.size < MIN_TABLES) {
    throw new Error(`replayed only ${state.grants.size} public tables (floor ${MIN_TABLES})`);
  }
  const violations = findViolations(state);
  const violationsWithDigest = violations.map((entry) => ({
    ...entry,
    detailHash: createHash('sha256').update(entry.detail).digest('hex').slice(0, 12),
  }));
  const baselinePath = join(options.repoRoot ?? REPO_ROOT, BASELINE_FILE);
  const baseline = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, 'utf8')) : null;
  const problems = baselineProblems(violationsWithDigest, baseline, state.dynamicGrants);
  const writes = [...state.grants.keys()].filter((table) => effectiveWrites(state, table).size > 0);
  return {
    migrations: files.length,
    tables: state.grants.size,
    writeTables: writes,
    policies: [...state.grants.values()].reduce((total, entry) => total + (entry.policies?.size ?? 0), 0),
    dynamicGrants: state.dynamicGrants,
    violations: violationsWithDigest,
    problems,
  };
}

// ---------------------------------------------------------------- selftest

const FIXTURE = {
  '20260101000000_base.sql': `
    CREATE TABLE public.students (id uuid primary key, tenant_id uuid not null);
    ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
    CREATE POLICY students_tenant ON public.students FOR ALL TO authenticated
      USING (tenant_id = get_user_tenant_id());
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
  `,
  '20260102000000_close.sql': `
    REVOKE INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public FROM authenticated;
    CREATE TABLE public.invoices (id uuid primary key, tenant_id uuid not null, owner_id uuid);
    ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
    CREATE POLICY invoices_owner ON public.invoices FOR ALL TO authenticated
      USING (tenant_id = get_user_tenant_id() AND owner_id = auth.uid());
  `,
};

export function selftest() {
  const problems = [];
  const check = (condition, message) => {
    if (!condition) problems.push(message);
  };

  // 1. A tenant predicate is recognised; anything else is not.
  check(isTenantOnly('tenant_id = get_user_tenant_id()'), 'tenant equality not recognised');
  check(isTenantOnly('((tenant_id = get_user_tenant_id()))'), 'parenthesised tenant equality not recognised');
  check(isTenantOnly('tenant_id = (SELECT get_user_tenant_id())'), 'scalar tenant subquery not recognised');
  check(
    isTenantOnly('tenant_id = get_user_tenant_id() AND tenant_id = (auth_tenant_id())'),
    'tenant AND-chain not recognised',
  );
  check(!isTenantOnly('tenant_id = get_user_tenant_id() OR true'), 'OR true accepted as tenant-only');
  check(!isTenantOnly('tenant_id = get_user_tenant_id() AND owner_id = auth.uid()'), 'owner predicate accepted as tenant-only');
  check(!isTenantOnly('true'), 'unconditional predicate accepted as tenant-only');
  check(isTenantOnly("tenant_id = (auth.jwt() ->> 'tenant_id')::uuid"), 'JWT tenant claim not recognised');
  check(isTenantOnly("tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid"), 'nested JWT tenant claim not recognised');
  check(isTenantOnly("tenant_id = (current_setting('request.jwt.claims', true)::jsonb ->> 'tenant_id')::uuid"), 'claims-setting tenant not recognised');
  check(!isTenantOnly("tenant_id = (auth.jwt() ->> 'tenant_id')::uuid AND (auth.jwt() ->> 'role') = 'admin'"), 'JWT role predicate accepted as tenant-only');
  check(!isTenantOnly('tenant_id IS NOT NULL'), 'IS NOT NULL accepted as tenant-only');
  check(isUnconditional('(true)'), 'unconditional predicate not recognised');

  // 2. GRANT-then-REVOKE leaves nothing behind; the surviving write is judged.
  const base = replay(Object.entries(FIXTURE).map(([name, sql]) => ({ name, sql })));
  check(effectiveWrites(base, 'students').size === 0, 'the pre-close tenant-only write was not revoked');
  check(effectiveWrites(base, 'invoices').size === 0, 'an un-granted table reported a write privilege');
  check(findViolations(base).length === 0, `closed chain reported ${JSON.stringify(findViolations(base))}`);

  // 3. The clause's own falsifier: a write grant whose only policy is tenant.
  const reopen = replay([
    ...Object.entries(FIXTURE).map(([name, sql]) => ({ name, sql })),
    {
      name: '20260103000000_reopen.sql',
      sql: 'GRANT UPDATE ON TABLE public.students TO authenticated;',
    },
  ]);
  const reopened = findViolations(reopen);
  check(
    reopened.length === 1 && reopened[0].table === 'students' && reopened[0].problem === 'tenant-only-write:UPDATE',
    `falsifier not detected: ${JSON.stringify(reopened)}`,
  );

  // 4. A write grant with no applicable policy is denied by RLS, not flagged;
  //    a write grant with RLS disabled is flagged.
  const noPolicy = replay([
    { name: '20260101000000_a.sql', sql: 'CREATE TABLE public.t (tenant_id uuid); GRANT INSERT ON public.t TO authenticated; ALTER TABLE public.t ENABLE ROW LEVEL SECURITY;' },
  ]);
  check(findViolations(noPolicy).length === 0, 'a deny-by-default table was flagged');
  const noRls = replay([
    { name: '20260101000000_a.sql', sql: 'CREATE TABLE public.t (tenant_id uuid); GRANT INSERT ON public.t TO authenticated;' },
  ]);
  check(
    findViolations(noRls).some((entry) => entry.problem === 'write-grant-without-rls'),
    'a write grant without RLS was not flagged',
  );

  // 5. PUBLIC is inherited by authenticated, and default privileges carry into
  //    tables created later.
  const viaPublic = replay([
    { name: '20260101000000_a.sql', sql: 'CREATE TABLE public.t (tenant_id uuid); ALTER TABLE public.t ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.t FOR ALL TO authenticated USING (tenant_id = get_user_tenant_id()); GRANT ALL ON public.t TO PUBLIC;' },
  ]);
  check(
    findViolations(viaPublic).some((entry) => entry.table === 't'),
    'a GRANT to PUBLIC was not treated as authenticated write',
  );
  const viaDefault = replay([
    { name: '20260101000000_a.sql', sql: 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT INSERT ON TABLES TO authenticated; CREATE TABLE public.later (tenant_id uuid); ALTER TABLE public.later ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.later FOR ALL TO authenticated USING (tenant_id = get_user_tenant_id());' },
  ]);
  check(
    findViolations(viaDefault).some((entry) => entry.table === 'later'),
    'a default privilege was not inherited by a later table',
  );

  // 6. Dynamic SQL that could grant is refused; a dynamic REVOKE is not.
  const dynamicGrant = replay([
    {
      name: '20260104000000_dynamic.sql',
      sql: "DO $$ BEGIN EXECUTE format('GRANT INSERT ON TABLE %I TO authenticated', 'x'); END $$;",
    },
  ]);
  check(dynamicGrant.dynamicGrants.length === 1, 'a dynamic GRANT was not reported');
  const dynamicRevoke = replay([
    {
      name: '20260105000000_dynamic.sql',
      sql: "DO $$ BEGIN EXECUTE format('REVOKE ALL ON TABLE %I FROM authenticated', 'x'); END $$;",
    },
  ]);
  check(dynamicRevoke.dynamicGrants.length === 0, 'a dynamic REVOKE was reported as a grant');

  // 7. Baseline: unrecorded fails, recorded passes, stale fails, ceiling binds.
  const finding = [{ table: 'students', problem: 'tenant-only-write:UPDATE', detail: 'x', detailHash: 'abc' }];
  check(baselineProblems(finding, { violations: [], ceiling: 1 }, [], 1).length > 0, 'unrecorded violation accepted');
  check(baselineProblems(finding, { violations: finding, ceiling: 1 }, [], 1).length === 0, 'recorded violation rejected');
  check(baselineProblems([], { violations: finding, ceiling: 1 }, [], 1).length > 0, 'stale violation accepted');
  check(baselineProblems(finding, { violations: finding, ceiling: 0 }, [], 1).length > 0, 'pinned ceiling did not bind');
  // The baseline file alone cannot raise its ceiling past the reviewed in-code BASELINE_CEILING.
  check(
    baselineProblems(finding, { violations: finding, ceiling: 1 }, []).some((p) => p.includes('exceeds BASELINE_CEILING')),
    'baseline file raised its ceiling past BASELINE_CEILING',
  );

  // 8. The replay floor fails a shrunken corpus instead of certifying nothing.
  const empty = mkdtempSync(join(process.env.TMPDIR ?? '/tmp', 'grant-before-rls-'));
  try {
    mkdirSync(join(empty, 'supabase/migrations'), { recursive: true });
    writeFileSync(join(empty, 'supabase/migrations/20260101000000_a.sql'), 'SELECT 1;');
    let floored = false;
    try {
      run({ migrationsDir: join(empty, 'supabase/migrations'), repoRoot: empty });
    } catch (error) {
      floored = /floor/.test(error.message);
    }
    check(floored, 'the migration floor did not fail a shrunken corpus');
  } finally {
    rmSync(empty, { recursive: true, force: true });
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
      console.error('FAIL: grant-before-RLS classifier selftest failed —');
      for (const problem of problems) console.error(`  - ${problem}`);
      process.exitCode = 1;
      return;
    }
    console.log('PASS: grant-before-RLS classifier selftest — 25 shapes classified correctly');
    return;
  }
  const report = run({
    migrationsDir: flag(argv, '--migrations-dir') ? resolve(flag(argv, '--migrations-dir')) : undefined,
  });
  if (report.problems.length > 0) {
    console.error('FAIL: INV-AUTHZ-003 — a GRANT outranks an RLS policy');
    for (const problem of report.problems) console.error(`  - ${problem}`);
    process.exitCode = 1;
    return;
  }
  console.log(
    `PASS: ${report.migrations} migrations replayed; ${report.tables} public tables, ${report.policies} policies, ` +
      `${report.writeTables.length} tables end with an authenticated write privilege, ` +
      `0 gated by tenant identity alone (${report.violations.length} baselined, ceiling pinned)`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
