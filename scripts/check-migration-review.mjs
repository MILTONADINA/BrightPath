#!/usr/bin/env node
/**
 * Feature 14 migration review (FR-007 / BP-BLUEPRINT-0037-AC-001, FR-015).
 *
 * Replays supabase/migrations in filename order with the statement splitter of
 * scripts/check-migration-rls.mjs and reviews every table created by a
 * migration that is not in the pinned pre-existing population. A reviewed
 * table fails with a named reason when it lacks:
 *
 *   RLS_DISABLED            ALTER TABLE ... ENABLE ROW LEVEL SECURITY (static)
 *   POLICY_MISSING          any CREATE POLICY
 *   USING_POLICY_MISSING    a read/row policy with a USING clause
 *   WITH_CHECK_MISSING      a WITH CHECK clause on a write policy (ALL/INSERT/UPDATE)
 *   INDEX_MISSING           an index leading with its tenant/school access path
 *   RESTORE_PATH_MISSING    a "-- Restore path:" / "-- Forward recovery:" note
 *   SCOPE_INVALID:<why>     tenant_id or an owned closed catalogue class (FR-014)
 *   HISTORY_NOT_APPEND_ONLY a history table (financial, academic, provider,
 *                           audit, issued-document, feature-14 transition/exit/
 *                           end-event/release-label) without enabled BEFORE UPDATE,
 *                           BEFORE DELETE and BEFORE TRUNCATE triggers whose
 *                           function raises, and without a superseding-version
 *                           column (FR-015)
 *   DYNAMIC_DDL             a DO block or top-level EXECUTE in a reviewed file whose
 *                           body contains what INV-TENANCY-030 forbids to be dynamic
 *                           (DYNAMIC_FORBIDDEN: EXECUTE, CREATE TABLE, RLS changes,
 *                           policies, GRANT/REVOKE, roles, DROP TABLE, ALTER TABLE
 *                           ... RENAME, triggers, functions, SET ROLE, SECURITY
 *                           DEFINER); assertions, RAISE, PERFORM, SELECT ... INTO and
 *                           guarded ADD CONSTRAINT / ADD COLUMN are not
 *   RLS_WEAKENED            a reviewed migration after which ANY table (pre-existing
 *                           ones too) is less closed to a client role: RLS left
 *                           off, NO FORCE, or a restrictive / deny-only policy
 *                           dropped or altered while a client role keeps a
 *                           privilege and a permissive policy admitting rows with
 *                           no equally strict replacement (judged on the end
 *                           state after the whole file); or, on a table that
 *                           existed before the file, a new client GRANT or a new
 *                           or wider permissive policy for a client role holding
 *                           a privilege, unless the file carries
 *                           `-- exposure change: <table>: <why>; reviewer: <x>`
 *   IDENTITY_CLASS_EXPOSED  an IDENTITY_CONTROL_PLANE table without RLS, with a
 *                           policy admitting rows to anon/authenticated/public,
 *                           or with a table privilege for them (FR-014)
 *
 * A function, procedure or DO body in a reviewed file is never a hiding place: its
 * CREATE TABLE, ALTER TABLE ... ROW LEVEL SECURITY, CREATE/ALTER/DROP POLICY and
 * GRANT/REVOKE statements are replayed as if they were top-level in that file, and a
 * routine body that EXECUTEs a string holding one of them is DYNAMIC_DDL.
 *
 * Replay applies CREATE/DROP TABLE, ALTER TABLE (RLS, ADD COLUMN, ADD key
 * constraints, RENAME [COLUMN] a TO b, DROP [COLUMN] a, RENAME TO), CREATE
 * INDEX, CREATE/DROP POLICY, CREATE FUNCTION and CREATE/DROP TRIGGER in file
 * order, so a later rename of a column to or away from tenant_id changes the
 * scope facts the review sees.
 *
 * Pre-existing migrations are identified by name AND content, never by
 * timestamp: scripts/migration-review-baseline.json lists them as
 * {name, sha256} pairs (sha256 of the file bytes), pinned by count and by a
 * population digest (sha256 over the sorted `<sha256>  <name>\n` lines). A
 * migration is reviewed unless its name and content both match a pair, so a
 * new migration with any timestamp (including one dated before every existing
 * file) and a renamed pre-existing file are reviewed. A pre-existing file whose
 * bytes change, or that disappears, also fails the pin. Pre-existing history
 * tables without an append-only guard are reported as named FR-015 debt; the
 * debt is ratcheted by `historyDebtCeiling` once that is pinned.
 *
 * Baseline `entries` accept a specific {table, reason} finding with a written
 * justification; the list is shrink-only (ceiling) and stale entries fail.
 *
 * History is decided by the kinds INV-TENANCY-030 lists. A table whose name
 * merely matches a history pattern may be classified mutable STATE only by an
 * entry {table, class: "STATE", spec, why} in the `entries` of
 * scripts/migration-review-registry.json (formerly
 * scripts/migration-history-classification.json), and only while
 * baseline.historyClassification pins that list by count and sha256. A
 * malformed or unpinned registry classifies nothing. A `-- history:` header can
 * only add history; no declaration says a table is not history. Stale entries
 * (table absent, no pattern match, history by declaration, not reviewed, or
 * already append-only/superseding) fail.
 *
 * A DYNAMIC_DDL finding that needs a human decision is accepted only by a
 * `dynamicBlocks` entry {kind: "REVIEWED_DYNAMIC_BLOCK", file, sha256, why,
 * reviewer} of the same registry whose file name AND sha256 of the file bytes
 * match, while baseline.reviewedDynamicBlocks pins that list by count and
 * sha256. Any edit to the file reopens the finding; a malformed or unpinned
 * list accepts nothing; an entry without its finding fails as stale.
 *
 * Usage:
 *   node scripts/check-migration-review.mjs
 *   node scripts/check-migration-review.mjs --selftest
 *   node scripts/check-migration-review.mjs --migrations-dir <dir> [--review-all]
 *   node scripts/check-migration-review.mjs --print-history-debt
 *   node scripts/check-migration-review.mjs --print-history-classification-pin
 *   node scripts/check-migration-review.mjs --print-reviewed-dynamic-blocks-pin
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseQName, splitStatements, stripComments } from './check-migration-rls.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIGRATIONS_DIR = 'supabase/migrations';
const BASELINE_FILE = 'scripts/migration-review-baseline.json';
const FIXTURES_DIR = 'scripts/fixtures/migration-review';
const REVIEW_REGISTRY_FILE = 'scripts/migration-review-registry.json';
const FIXTURE_REGISTRY_FILE = 'history-classification.json';
const CONTROL_PLANE_ALLOWLIST_FILE = 'scripts/migration-rls-control-plane-allowlist.json';
const FIXTURE_ALLOWLIST_FILE = 'control-plane-allowlist.json';
const MIGRATION_NAME = /^\d{14}_[A-Za-z0-9_]+\.sql$/;
const SHA256_HEX = /^[0-9a-f]{64}$/;

export const REASONS = Object.freeze([
  'RLS_DISABLED',
  'POLICY_MISSING',
  'USING_POLICY_MISSING',
  'WITH_CHECK_MISSING',
  'INDEX_MISSING',
  'RESTORE_PATH_MISSING',
  'SCOPE_INVALID',
  'HISTORY_NOT_APPEND_ONLY',
  'DYNAMIC_DDL',
  'IDENTITY_CLASS_EXPOSED',
  'RLS_WEAKENED',
]);

// ------------------------------------------------------------ scope classes

export const SCOPE_CLASSES = Object.freeze([
  'TENANT', 'SCHOOL', 'RESOURCE', 'PLATFORM_CATALOGUE', 'PROVISIONING', 'CONTROL_PLANE',
  'SYSTEM_IDENTITY_EMAIL', 'IDENTITY_CONTROL_PLANE',
]);
export const CLOSED_CATALOGUE_CLASSES = Object.freeze([
  'PLATFORM_CATALOGUE', 'PROVISIONING', 'CONTROL_PLANE', 'SYSTEM_IDENTITY_EMAIL', 'IDENTITY_CONTROL_PLANE',
]);
/** Closed classes that may never carry tenant_id (global reference data; pre-tenant identity state). */
const TENANTLESS_CLASSES = Object.freeze(['PLATFORM_CATALOGUE', 'IDENTITY_CONTROL_PLANE']);

export const SYSTEM_IDENTITY_EMAIL_TABLES = Object.freeze([
  'system_email_issuances', 'system_email_effects', 'system_email_audit', 'system_email_budgets',
]);

/**
 * Mirror of classifyTableScope in backend/src/common/graph-domain-persistence-policy-helper.ts, plus the
 * gate-73 class IDENTITY_CONTROL_PLANE (feature 14 FR-014, CTO decision 2026-11-27), which is tenant-less like
 * PLATFORM_CATALOGUE and additionally checked against the replayed schema by identityExposure().
 */
export function classifyTableScope({ table, hasTenantId, hasOrganizationId, declaredClass, owner }) {
  const declared = declaredClass ?? null;
  if (declared === 'SYSTEM_IDENTITY_EMAIL') {
    if (!SYSTEM_IDENTITY_EMAIL_TABLES.includes(table)) return { ok: false, reason: 'UNKNOWN_SCOPE_CLASS' };
    if (hasTenantId) return { ok: false, reason: 'CLOSED_CLASS_WITH_TENANT_ID' };
    if (!owner) return { ok: false, reason: 'CLOSED_CLASS_WITHOUT_OWNER' };
    return { ok: true, scopeClass: declared };
  }
  if (declared !== null && !SCOPE_CLASSES.includes(declared)) return { ok: false, reason: 'UNKNOWN_SCOPE_CLASS' };
  if (!hasTenantId) {
    if (declared === null || !CLOSED_CATALOGUE_CLASSES.includes(declared)) {
      return { ok: false, reason: 'MISSING_TENANT_WITHOUT_CLOSED_CLASS' };
    }
    if (!owner) return { ok: false, reason: 'CLOSED_CLASS_WITHOUT_OWNER' };
    return { ok: true, scopeClass: declared };
  }
  if (TENANTLESS_CLASSES.includes(declared)) return { ok: false, reason: 'CLOSED_CLASS_WITH_TENANT_ID' };
  if (CLOSED_CATALOGUE_CLASSES.includes(declared)) {
    if (!owner) return { ok: false, reason: 'CLOSED_CLASS_WITHOUT_OWNER' };
    return { ok: true, scopeClass: declared };
  }
  if (declared === 'RESOURCE') return { ok: true, scopeClass: 'RESOURCE' };
  if (declared === 'SCHOOL' && !hasOrganizationId) return { ok: false, reason: 'SCHOOL_CLASS_WITHOUT_ORGANIZATION_ID' };
  return { ok: true, scopeClass: hasOrganizationId ? 'SCHOOL' : 'TENANT' };
}

// ---------------------------------------------------------- history classes

/** FR-015: feature-14 tables that are history by declaration. */
export const FEATURE_14_HISTORY_TABLES = Object.freeze({
  tenant_lifecycle_transitions: 'transition',
  enrolment_exits: 'exit',
  membership_end_events: 'end-event',
  release_labels: 'release-label',
});

const HISTORY_TOKENS = Object.freeze({
  financial: ['invoice', 'payment', 'receipt', 'ledger', 'settlement', 'refund', 'journal', 'transaction',
    'payout', 'reversal', 'remittance', 'disbursement'],
  academic: ['grade', 'mark', 'result', 'transcript', 'score', 'gradebook'],
  provider: ['webhook', 'callback'],
  audit: ['audit'],
  'issued-document': ['certificate'],
});
const HISTORY_BIGRAMS = Object.freeze({
  financial: ['credit_note', 'debit_note'],
  academic: ['report_card'],
  provider: ['provider_event', 'provider_receipt', 'provider_callback'],
  'issued-document': ['issued_document'],
});

function singular(token) {
  if (token.endsWith('ies')) return `${token.slice(0, -3)}y`;
  if (token.endsWith('ses')) return token.slice(0, -2);
  if (token.endsWith('s') && !token.endsWith('ss')) return token.slice(0, -1);
  return token;
}

/** FR-015: the history class of a table name, or null. Declared names win over name patterns. */
export function historyClassOf(table, declared = {}) {
  if (Object.hasOwn(declared, table)) return declared[table];
  if (Object.hasOwn(FEATURE_14_HISTORY_TABLES, table)) return FEATURE_14_HISTORY_TABLES[table];
  const tokens = table.split('_').filter(Boolean).map(singular);
  for (const [cls, bigrams] of Object.entries(HISTORY_BIGRAMS)) {
    for (const bigram of bigrams) {
      const [a, b] = bigram.split('_');
      for (let i = 0; i + 1 < tokens.length; i += 1) {
        if (tokens[i] === a && tokens[i + 1] === b) return cls;
      }
    }
  }
  for (const [cls, words] of Object.entries(HISTORY_TOKENS)) {
    if (tokens.some((t) => words.includes(t))) return cls;
  }
  return null;
}

/** Columns that mark a superseding-version history (old rows are never rewritten). */
export const SUPERSEDING_COLUMN = /^(?:superseded_by(?:_id)?|supersedes(?:_id)?|superseded_at|superseding_[a-z0-9_]+)$/;

// --------------------------------------------------------------- parsing

const IDENT = String.raw`(?:"(?:[^"]|"")+"|[A-Za-z_][A-Za-z0-9_$]*)`;
const QNAME = `${IDENT}(?:\\s*\\.\\s*${IDENT})?`;

function unquote(identifier) {
  return identifier.startsWith('"') ? identifier.slice(1, -1).replace(/""/g, '"') : identifier.toLowerCase();
}

function balanced(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    const c = text[i];
    if (c === "'" || c === '"') {
      const q = c;
      i += 1;
      while (i < text.length && !(text[i] === q && text[i + 1] !== q)) i += text[i] === q ? 2 : 1;
    } else if (c === '(') depth += 1;
    else if (c === ')') {
      depth -= 1;
      if (depth === 0) return text.slice(open + 1, i);
    }
  }
  return text.slice(open + 1);
}

function splitTopLevel(body) {
  const items = [];
  let depth = 0;
  let buf = '';
  for (let i = 0; i < body.length; i += 1) {
    const c = body[i];
    if (c === "'" || c === '"') {
      const q = c;
      let j = i + 1;
      while (j < body.length && !(body[j] === q && body[j + 1] !== q)) j += body[j] === q ? 2 : 1;
      buf += body.slice(i, j + 1);
      i = j;
    } else if (c === '(') { depth += 1; buf += c; }
    else if (c === ')') { depth -= 1; buf += c; }
    else if (c === ',' && depth === 0) { items.push(buf.trim()); buf = ''; }
    else buf += c;
  }
  if (buf.trim()) items.push(buf.trim());
  return items;
}

function columnList(text) {
  return splitTopLevel(text).map((item) => {
    const m = item.match(new RegExp(`^${IDENT}`));
    return m && !item.trim().startsWith('(') ? unquote(m[0]) : `(${item})`;
  });
}

const TABLE_CONSTRAINT = /^(?:constraint\s|primary\s+key|unique\b|foreign\s+key|check\b|exclude\b|like\b)/i;

function qualified(text) {
  const { schema, name } = parseQName(text);
  return { schema, name };
}

/** Header declarations: `--   table  CLASS  owner: x` and `-- history: table[=class], ...`. */
export function parseHeader(raw) {
  const classes = {};
  const history = {};
  const classLine = /^--[ \t]+([a-z_][a-z0-9_]*)[ \t]+(TENANT|SCHOOL|RESOURCE|PLATFORM_CATALOGUE|PROVISIONING|CONTROL_PLANE|SYSTEM_IDENTITY_EMAIL|IDENTITY_CONTROL_PLANE)\b(.*)$/gm;
  for (const m of raw.matchAll(classLine)) {
    const owner = m[3].match(/owner:\s*([^;\n]+)/i);
    classes[m[1]] = { declaredClass: m[2], owner: owner ? owner[1].trim() : null };
  }
  for (const m of raw.matchAll(/^--[ \t]*history:[ \t]*(.+)$/gim)) {
    for (const part of m[1].split(',')) {
      const [table, cls] = part.trim().split('=').map((s) => s?.trim());
      if (table) history[table.toLowerCase()] = cls || 'declared';
    }
  }
  const restore = /^--[ \t]*(?:restore(?:[ \t]+path)?|forward[- ]recovery|recovery(?:[ \t]+plan)?|down(?:[ \t]+path)?)[ \t]*:[ \t]*\S/im.test(raw);
  // CTO decision (b): `-- exposure change: <table>: <why>; reviewer: <name>` declares an intended wider client
  // exposure of a table that existed before this file (only this file, only that table).
  const exposure = {};
  for (const m of raw.matchAll(/^--[ \t]*exposure[ \t]+change[ \t]*:[ \t]*([a-z_][a-z0-9_]*)[ \t]*:[ \t]*(.*)$/gim)) {
    const r = m[2].match(/^(.*?);[ \t]*reviewer:[ \t]*(\S.*?)[ \t]*$/i);
    exposure[m[1].toLowerCase()] = { why: (r ? r[1] : m[2]).trim(), reviewer: r ? r[2] : null };
  }
  return { classes, history, restore, exposure };
}

/**
 * INV-TENANCY-030: what may not be created dynamically. A DO block or top-level EXECUTE whose body (comments
 * and string literals removed) contains one of these cannot be replayed and is DYNAMIC_DDL. A body with none
 * (assertions, RAISE, PERFORM, SELECT ... INTO, IF around ALTER TABLE ... ADD CONSTRAINT / ADD COLUMN) is not.
 */
export const DYNAMIC_FORBIDDEN = Object.freeze([
  ['EXECUTE', /\bexecute\b/],
  ['CREATE TABLE', /\bcreate\s+(?:(?:global|local)\s+)?(?:(?:temp|temporary|unlogged)\s+)?table\b/],
  ['ALTER TABLE ... ROW LEVEL SECURITY', /\balter\s+table\b[^;]*?\b(?:enable|disable|force|no\s+force)\s+row\s+level\s+security\b/],
  ['CREATE/ALTER/DROP POLICY', /\b(?:create|alter|drop)\s+policy\b/],
  ['GRANT', /\bgrant\b/],
  ['REVOKE', /\brevoke\b/],
  ['CREATE/ALTER/DROP ROLE', /\b(?:create|alter|drop)\s+(?:role|user|group)\b/],
  ['DROP TABLE', /\bdrop\s+table\b/],
  ['ALTER TABLE ... RENAME', /\balter\s+table\b[^;]*?\brename\b/],
  ['CREATE/DROP TRIGGER', /\b(?:create|drop)\s+(?:or\s+replace\s+)?(?:constraint\s+)?trigger\b/],
  ['CREATE/REPLACE FUNCTION', /\b(?:create|replace)\s+(?:or\s+replace\s+)?(?:function|procedure)\b/],
  ['SET ROLE', /\b(?:set|reset)\s+(?:(?:local|session)\s+)?role\b|\bset\s+(?:(?:local|session)\s+)?session\s+authorization\b/],
  ['SECURITY DEFINER', /\bsecurity\s+definer\b/],
]);

/** Text of a PL/pgSQL body with comments, string literals and dollar-quoted strings blanked, lower-cased. */
export function blankLiterals(body) {
  let out = '';
  let i = 0;
  const n = body.length;
  while (i < n) {
    const two = body.slice(i, i + 2);
    if (two === '--') { while (i < n && body[i] !== '\n') i += 1; out += ' '; continue; }
    if (two === '/*') {
      let depth = 1;
      i += 2;
      while (i < n && depth > 0) {
        if (body.slice(i, i + 2) === '/*') { depth += 1; i += 2; } else if (body.slice(i, i + 2) === '*/') { depth -= 1; i += 2; } else i += 1;
      }
      out += ' ';
      continue;
    }
    const c = body[i];
    if (c === "'") {
      const escapes = /[eE]/.test(body[i - 1] ?? '') && !/[\w$]/.test(body[i - 2] ?? ' ');
      let j = i + 1;
      while (j < n) {
        if (escapes && body[j] === '\\') j += 2;
        else if (body[j] === "'" && body[j + 1] === "'") j += 2;
        else if (body[j] === "'") { j += 1; break; } else j += 1;
      }
      out += "''";
      i = j;
      continue;
    }
    if (c === '$' && !/[A-Za-z0-9_$]/.test(body[i - 1] ?? ' ')) {
      const tag = /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/.exec(body.slice(i));
      if (tag) {
        const end = body.indexOf(tag[0], i + tag[0].length);
        i = end === -1 ? n : end + tag[0].length;
        out += "''";
        continue;
      }
    }
    out += c;
    i += 1;
  }
  return out.replace(/\s+/g, ' ').toLowerCase();
}

/** The body of a DO statement ($tag$...$tag$ or '...'), or null when none can be read. */
export function doBody(stmt) {
  const rest = stmt.replace(/^do\s+(?:language\s+\S+\s+)?/i, '');
  const tag = /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/.exec(rest);
  if (tag) {
    const end = rest.indexOf(tag[0], tag[0].length);
    return end === -1 ? null : rest.slice(tag[0].length, end);
  }
  const quoted = /^'((?:[^']|'')*)'/.exec(rest);
  return quoted ? quoted[1].replace(/''/g, "'") : null;
}

const ABSENCE_GUARD = /\bif\s+not\s+exists\s*\(\s*select\b[\s\S]*?\b(?:pg_constraint|pg_attribute|pg_index(?:es)?|pg_class|information_schema\s*\.\s*\w+)\b/;

/**
 * DYNAMIC_DDL verdict for a DO block or top-level EXECUTE: { forbidden: [labels], alters: [ALTER TABLE ...],
 * absenceGuarded }. A clean body's ALTER TABLE statements are replayed as if unconditional; their ADD facts
 * count only behind an absence guard (IF NOT EXISTS over the catalogue), while DROP COLUMN always applies.
 */
export function dynamicVerdict(stmt) {
  if (/^execute\b/i.test(stmt)) return { forbidden: ['EXECUTE'], alters: [], absenceGuarded: false };
  const body = doBody(stmt);
  if (body === null) return { forbidden: ['unreadable DO body'], alters: [], absenceGuarded: false };
  const text = blankLiterals(body);
  const forbidden = DYNAMIC_FORBIDDEN.filter(([, re]) => re.test(text)).map(([label]) => label);
  const alters = text.split(';').map((part) => part.slice(part.search(/\balter\s+table\b/))).filter((part) => /^alter\s+table\b/.test(part))
    .map((part) => part.trim());
  return { forbidden, alters, absenceGuarded: ABSENCE_GUARD.test(text) };
}

/** Roles a browser or anonymous caller acts as; `public` is every role. */
export const CLIENT_ROLES = Object.freeze(['anon', 'authenticated', 'public']);

/**
 * Supabase's platform default privileges give anon and authenticated every privilege on a new public
 * table (scripts/lib/pglite-whole-chain-replay.mjs SUPABASE_STUB). Replay starts each table with them,
 * so only a static REVOKE clears them; this errs strict where a migration revoked them dynamically.
 */
const supabaseDefaultGrants = () => new Map([['anon', new Set(['all'])], ['authenticated', new Set(['all'])]]);

function newTable(name, file) {
  return {
    name, file, columns: new Set(), rls: false, policies: new Map(), indexes: [],
    triggers: new Map(), declaredClass: null, owner: null, grants: supabaseDefaultGrants(),
  };
}

const roleList = (text) => splitTopLevel(text).map((r) => unquote(r.trim().replace(/^group\s+/i, ''))).filter(Boolean);

/** Normalised policy expression, outer parentheses removed: `((false))` -> `false`. */
function normaliseExpr(text) {
  let e = text.replace(/\s+/g, ' ').trim().toLowerCase();
  while (e.startsWith('(') && balanced(e, 0).length === e.length - 2) e = e.slice(1, -1).trim();
  return e;
}

/** USING / WITH CHECK expressions and roles of a CREATE or ALTER POLICY tail; absent parts are undefined. */
export function policyParts(rest) {
  const parts = {};
  const using = rest.match(/\busing\s*\(/i);
  const check = rest.match(/\bwith\s+check\s*\(/i);
  if (using) parts.usingExpr = normaliseExpr(balanced(rest, using.index + using[0].length - 1));
  if (check) parts.checkExpr = normaliseExpr(balanced(rest, check.index + check[0].length - 1));
  const head = rest.slice(0, Math.min(using?.index ?? rest.length, check?.index ?? rest.length));
  const to = head.match(/\bto\s+([\s\S]+)$/i);
  if (to) parts.roles = roleList(to[1]);
  const as = head.match(/\bas\s+(permissive|restrictive)\b/i);
  if (as) parts.permissive = as[1].toLowerCase() === 'permissive';
  return parts;
}

/** A policy that admits no row: every expression it has is the literal `false`. */
export function isDenyOnly(p) {
  const exprs = [p.usingExpr, p.checkExpr].filter((e) => e !== undefined && e !== null);
  return exprs.length > 0 && exprs.every((e) => e === 'false');
}

const NON_TABLE_OBJECT = /^(?:function|procedure|routine|schema|sequence|database|domain|foreign|language|large|tablespace|type|parameter|all\s+(?:functions|procedures|routines|sequences))\b/i;

/** Tables named by the ON clause of a GRANT/REVOKE, or null when it names no table. */
function grantTargets(objects, tables) {
  const o = objects.trim();
  const all = o.match(/^all\s+tables\s+in\s+schema\s+([\s\S]+)$/i);
  if (all) return roleList(all[1]).includes('public') ? [...tables.values()] : [];
  if (NON_TABLE_OBJECT.test(o)) return null;
  return splitTopLevel(o.replace(/^table\s+/i, '')).map((part) => {
    const q = qualified(part);
    return q.schema === 'public' ? tables.get(q.name) : undefined;
  }).filter(Boolean);
}

/** Privileges of a GRANT/REVOKE list: [{priv, column}] with priv 'all' for ALL [PRIVILEGES]. */
function privilegeList(text) {
  return splitTopLevel(text).map((item) => {
    const column = /\(/.test(item);
    const word = item.replace(/\([\s\S]*\)/, '').trim().toLowerCase();
    return { priv: /^all\b/.test(word) ? 'all' : word.split(/\s+/)[0], column };
  });
}

/** Apply a static GRANT or REVOKE on tables; returns true when the statement was one. */
function applyGrant(s, tables, memberships, touch = () => {}) {
  let m = s.match(/^grant\s+([\s\S]+?)\s+on\s+([\s\S]+?)\s+to\s+([\s\S]+?)(?:\s+with\s+grant\s+option)?(?:\s+granted\s+by\s+\S+)?$/i);
  if (m) {
    const targets = grantTargets(m[2], tables);
    if (!targets) return true;
    targets.forEach(touch);
    const privs = privilegeList(m[1]);
    for (const t of targets) {
      for (const role of roleList(m[3])) {
        if (!t.grants.has(role)) t.grants.set(role, new Set());
        for (const p of privs) t.grants.get(role).add(p.priv);
      }
    }
    return true;
  }
  m = s.match(/^revoke\s+(grant\s+option\s+for\s+)?([\s\S]+?)\s+on\s+([\s\S]+?)\s+from\s+([\s\S]+?)(?:\s+granted\s+by\s+\S+)?(?:\s+(?:cascade|restrict))?$/i);
  if (m) {
    const targets = grantTargets(m[3], tables);
    // REVOKE GRANT OPTION FOR keeps the privilege; a column-level revoke keeps the table privilege (strict).
    if (!targets || m[1]) return true;
    targets.forEach(touch);
    const privs = privilegeList(m[2]).filter((p) => !p.column);
    for (const t of targets) {
      for (const role of roleList(m[4])) {
        const held = t.grants.get(role);
        if (!held) continue;
        if (privs.some((p) => p.priv === 'all')) { t.grants.delete(role); continue; }
        for (const p of privs) held.delete(p.priv);
        if (held.size === 0) t.grants.delete(role);
      }
    }
    return true;
  }
  // GRANT role TO role: a client role that becomes a member inherits that role's table privileges.
  m = s.match(/^grant\s+([\s\S]+?)\s+to\s+([\s\S]+?)(?:\s+with\s+(?:admin|inherit|set)\s+(?:option|true|false))?(?:\s+granted\s+by\s+\S+)?$/i);
  if (m && !/\bon\b/i.test(m[1])) {
    const grantees = roleList(m[2]);
    if (grantees.some((r) => CLIENT_ROLES.includes(r))) for (const role of roleList(m[1])) memberships.add(role);
    return true;
  }
  return false;
}

/**
 * IDENTITY_CONTROL_PLANE (feature 14 FR-014): row level security on, no policy that names a client role
 * (anon, authenticated, public, or a role granted to one of them) unless it admits no row, and no table
 * privilege for those roles. Returns the reasons the table is exposed (empty when it is not).
 */
export function identityExposure(t, memberships = new Set()) {
  const out = [];
  const client = new Set([...CLIENT_ROLES, ...memberships]);
  if (!t.rls) out.push('row level security is not enabled');
  for (const [name, p] of t.policies) {
    const named = (p.roles ?? ['public']).filter((r) => client.has(r));
    if (named.length && !isDenyOnly(p)) out.push(`policy ${name} admits rows to ${named.join(', ')}`);
  }
  for (const [role, privs] of t.grants ?? new Map()) {
    if (client.has(role) && privs.size) out.push(`${[...privs].join(', ').toUpperCase()} granted to ${role}`);
  }
  return out;
}

/**
 * Panel finding 9, judged on the end state after the whole file: is `t` at least as closed to client
 * roles as it was while the dropped (or altered) restrictive / deny-only policy `dropped` was in force?
 *   - row level security must be on at the end of the file;
 *   - sealed: no client role (anon, authenticated, public, or a role granted to one) keeps any table
 *     privilege, so no policy can admit a client row; or
 *   - for every client role the dropped policy applied to, either no permissive policy that admits rows
 *     remains for that role and command (RLS then denies by default), or a restrictive policy covering
 *     that role and command remains that admits no row or carries the same expressions.
 * Returns the reason the table is weaker (null when it is not).
 */
export function weakerEndState(t, dropped, memberships = new Set()) {
  if (!t.rls) return 'row level security is off at the end of the file';
  const client = [...new Set([...CLIENT_ROLES, ...memberships])];
  const real = client.filter((r) => r !== 'public');
  const droppedRoles = dropped.roles ?? ['public'];
  const affected = droppedRoles.includes('public') ? real : real.filter((r) => droppedRoles.includes(r));
  if (affected.length === 0) return null;
  const sealed = ![...(t.grants ?? new Map())].some(([role, privs]) => client.includes(role) && privs.size);
  if (sealed) return null;
  const applies = (p, r) => { const roles = p.roles ?? ['public']; return roles.includes('public') || roles.includes(r); };
  const overlaps = (cmd) => cmd === 'all' || dropped.cmd === 'all' || cmd === dropped.cmd;
  const covers = (cmd) => cmd === 'all' || cmd === dropped.cmd;
  const same = (p) => p.usingExpr === dropped.usingExpr && p.checkExpr === dropped.checkExpr;
  for (const r of affected) {
    const policies = [...t.policies.values()].filter((p) => applies(p, r));
    const open = policies.some((p) => p.permissive !== false && !isDenyOnly(p) && overlaps(p.cmd));
    const replaced = policies.some((p) => p.permissive === false && covers(p.cmd) && (isDenyOnly(p) || same(p)));
    if (open && !replaced) return `${r} keeps a privilege and a permissive policy admitting rows with no equally strict replacement`;
  }
  return null;
}

/**
 * CTO decision (a): the DDL classes a routine or DO body may not hide. A body holding one of them is replayed
 * statement by statement as if each were top-level in its file; a body that builds one in a string it
 * EXECUTEs is DYNAMIC_DDL.
 */
export const REVIEWED_BODY_DDL_LABEL = 'CREATE TABLE, ALTER TABLE ... ROW LEVEL SECURITY, CREATE/ALTER/DROP POLICY or GRANT/REVOKE';
const REVIEWED_BODY_DDL = /\b(?:create\s+(?:unlogged\s+)?table|alter\s+table\b[^;]*?\b(?:enable|disable|force|no\s+force)\s+row\s+level\s+security|(?:create|alter|drop)\s+policy|grant\b|revoke\b)/i;
const REVIEWED_BODY_START = /(?:^|\b(?:begin|then|else|loop|declare|atomic)\s+)((?:create\s+(?:or\s+replace\s+)?(?:unlogged\s+)?table|alter\s+table|create\s+policy|alter\s+policy|drop\s+policy|grant|revoke)\b[\s\S]*)$/i;

/** The body of CREATE FUNCTION / PROCEDURE ... AS $tag$...$tag$ (or AS '...'), or null when it has none. */
export function routineBody(stmt) {
  const as = stmt.match(/\bas\s+(\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$)/i);
  if (as) {
    const open = as.index + as[0].length;
    const end = stmt.indexOf(as[1], open);
    return end === -1 ? null : stmt.slice(open, end);
  }
  const quoted = stmt.match(/\bas\s+'((?:[^']|'')*)'/i);
  return quoted ? quoted[1].replace(/''/g, "'") : null;
}

/** A body that EXECUTEs a string holding reviewed-class DDL builds that DDL dynamically. */
export function bodyBuildsDdl(body) {
  const code = stripComments(body);
  return /\bexecute\b/.test(blankLiterals(code)) && REVIEWED_BODY_DDL.test(code.replace(/\s+/g, ' '))
    && !REVIEWED_BODY_DDL.test(blankLiterals(code));
}

/** The reviewed-class statements of a body (control words before them dropped), in order. */
export function reviewedBodyStatements(body) {
  const out = [];
  for (const piece of splitStatements(stripComments(body))) {
    const m = piece.trim().match(REVIEWED_BODY_START);
    if (m && REVIEWED_BODY_DDL.test(blankLiterals(m[1]))) out.push(m[1].trim());
  }
  return out;
}

/** CTO decision (b): what client roles could reach in a table before a file touched it. */
export function exposureSnapshot(t) {
  return {
    rls: t.rls,
    grants: new Map([...(t.grants ?? new Map())].map(([role, privs]) => [role, new Set(privs)])),
    policies: new Map([...t.policies].map(([name, p]) => [name, { ...p }])),
  };
}

/** Top-level AND operands of a normalised expression. */
function conjuncts(expr) {
  const out = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < expr.length; i += 1) {
    const c = expr[i];
    if (c === "'") { i += 1; while (i < expr.length && !(expr[i] === "'" && expr[i + 1] !== "'")) i += expr[i] === "'" ? 2 : 1; continue; }
    if (c === '(') depth += 1;
    else if (c === ')') depth -= 1;
    else if (depth === 0 && /\s/.test(c) && expr.slice(i, i + 5).toLowerCase() === ' and ' ) { out.push(expr.slice(from, i)); from = i + 5; i += 4; }
  }
  out.push(expr.slice(from));
  return out.map((e) => normaliseExpr(e)).filter(Boolean);
}

/** True when the new expression admits no more rows than the old one: equal, false, the old was true, or the old AND more. */
function noWider(next, prior) {
  if (next === prior) return true;
  if (next === undefined || prior === undefined) return false;
  if (next === 'false' || prior === 'true') return true;
  const have = new Set(conjuncts(next));
  return conjuncts(prior).every((c) => have.has(c));
}

/**
 * CTO decision (b): reasons a table is MORE exposed to a client role (anon, authenticated, public or a role
 * granted to one) after a file than before it. A new table privilege is one; so is a permissive policy that
 * admits rows for a role holding a privilege, unless a permissive policy before the file already admitted at
 * least those rows for that role and command. Narrowing (revokes, dropped or narrower policies) never is.
 */
export function widerExposure(snapshot, t, memberships = new Set()) {
  const out = [];
  const client = [...new Set([...CLIENT_ROLES, ...memberships])].filter((r) => r !== 'public');
  const privs = (grants, r) => new Set([...(grants.get(r) ?? []), ...(grants.get('public') ?? [])]);
  for (const r of client) {
    const was = privs(snapshot.grants, r);
    if (was.has('all')) continue;
    const gained = [...privs(t.grants ?? new Map(), r)].filter((p) => !was.has(p));
    if (gained.length) out.push(`GRANT ${gained.join(', ').toUpperCase()} to ${r} on a table that existed before the file widens client exposure`);
  }
  if (!t.rls || !snapshot.rls) return out; // with row level security off every privilege is already full exposure
  const applies = (p, r) => { const roles = p.roles ?? ['public']; return roles.includes('public') || roles.includes(r); };
  const admits = (p) => p.permissive !== false && !isDenyOnly(p);
  const effective = (p) => ({ using: p.usingExpr, check: p.checkExpr ?? p.usingExpr });
  for (const [name, p] of t.policies) {
    if (!admits(p)) continue;
    const e = effective(p);
    for (const r of client) {
      if (!applies(p, r) || privs(t.grants ?? new Map(), r).size === 0) continue;
      const covered = [...snapshot.policies.values()].some((q) => {
        if (!admits(q) || !applies(q, r) || !(q.cmd === 'all' || q.cmd === p.cmd)) return false;
        const f = effective(q);
        return noWider(e.using, f.using) && noWider(e.check, f.check);
      });
      if (!covered) out.push(`permissive policy ${name} (FOR ${p.cmd.toUpperCase()}) admits rows to ${r} that no policy admitted before the file`);
    }
  }
  return out;
}

/** Tables the RLS control-plane allowlist classifies IDENTITY_CONTROL_PLANE (empty unless the class is listed). */
export function identityAllowlisted(allowlist) {
  if (!allowlist || !Array.isArray(allowlist.classes) || !allowlist.classes.includes('IDENTITY_CONTROL_PLANE')) return new Set();
  return new Set((allowlist.entries ?? []).filter((e) => e?.class === 'IDENTITY_CONTROL_PLANE').map((e) => e.table));
}

/** ALTER TABLE ... RENAME [COLUMN] a TO b: the column, and its place in every index or key, take the new name. */
export function renameTableColumn(t, from, to) {
  if (!t.columns.has(from)) return;
  t.columns.delete(from);
  t.columns.add(to);
  t.indexes = t.indexes.map((idx) => idx.map((c) => (c === from ? to : c)));
}

/** ALTER TABLE ... DROP [COLUMN] a: PostgreSQL drops the column and every index or key that contains it. */
export function dropTableColumn(t, column) {
  if (!t.columns.delete(column)) return;
  t.indexes = t.indexes.filter((idx) => !idx.includes(column));
}

/**
 * Replay migration files ({name, sql}) in order into table facts.
 * Returns { tables: Map, functions: Map(name -> raises), dynamic: [{file}], headers: Map(file -> header),
 *   declaredHistory, memberships: Set(roles granted to a client role) }.
 */
export function replay(files, options = {}) {
  const tables = new Map();
  const functions = new Map();
  const dynamic = [];
  const headers = new Map();
  const declaredHistory = {};
  const memberships = new Set();
  const weakenings = [];
  let currentFile = null;
  // Per file: table object -> { guards: [{name, policy, how}], disabled }. Judged once the file has run.
  let pending = new Map();
  const pend = (t) => {
    if (!pending.has(t)) pending.set(t, { guards: [], disabled: false });
    return pending.get(t);
  };
  const get = (q) => (q.schema === 'public' ? tables.get(q.name) : undefined);
  const guards = (p) => p && (p.permissive === false || isDenyOnly(p));

  /**
   * ALTER TABLE facts. `adds: false` applies only what removes facts (DROP COLUMN), for a DO body whose
   * ADD is not behind an absence guard (erring strict: no fact is gained from a branch that may not run).
   */
  const applyAlterTable = (stmt, { adds = true } = {}) => {
    const m = stmt.match(new RegExp(`^alter\\s+table\\s+(?:if\\s+exists\\s+)?(?:only\\s+)?(${QNAME})\\s+([\\s\\S]*)$`, 'i'));
    if (!m) return false;
    const t = get(qualified(m[1]));
    const action = m[2];
    if (!t) return true;
    touch(t);
    if (/\benable\s+row\s+level\s+security\b/i.test(action)) t.rls = true;
    if (/\bdisable\s+row\s+level\s+security\b/i.test(action)) {
      t.rls = false;
      pend(t).disabled = true;
    }
    if (/\bno\s+force\s+row\s+level\s+security\b/i.test(action)) {
      weakenings.push({ file: currentFile, table: t.name, detail: 'ALTER TABLE ... NO FORCE ROW LEVEL SECURITY' });
    }
    // DISABLE TRIGGER (and ENABLE REPLICA, which fires only under session_replication_role = replica) leaves a
    // guard in the catalogue that no longer runs: it guards nothing. ENABLE [ALWAYS] TRIGGER restores it.
    for (const tg of action.matchAll(new RegExp(`\\b(disable|enable(?:\\s+(?:always|replica))?)\\s+trigger\\s+(${IDENT})`, 'gi'))) {
      const off = /^disable|replica$/i.test(tg[1].replace(/\s+/g, ' '));
      const which = unquote(tg[2]);
      for (const [name, trig] of t.triggers) {
        if (/^(?:all|user)$/i.test(tg[2]) || name === which) trig.disabled = off;
      }
    }
    if (adds) {
      for (const add of action.matchAll(new RegExp(`\\badd\\s+column\\s+(?:if\\s+not\\s+exists\\s+)?(${IDENT})`, 'gi'))) {
        t.columns.add(unquote(add[1]));
      }
      for (const key of action.matchAll(/\badd\s+(?:constraint\s+\S+\s+)?(?:primary\s+key|unique(?:\s+nulls\s+(?:not\s+)?distinct)?)\s*\(([^)]*)\)/gi)) {
        t.indexes.push(columnList(key[1]));
      }
    }
    // RENAME [COLUMN] a TO b: PostgreSQL carries the column's indexes and keys with it.
    const renameColumn = action.match(new RegExp(`^rename\\s+(?:column\\s+)?(?!to\\b|constraint\\b)(${IDENT})\\s+to\\s+(${IDENT})\\s*$`, 'i'));
    if (renameColumn) renameTableColumn(t, unquote(renameColumn[1]), unquote(renameColumn[2]));
    // DROP COLUMN a: the column and every index or key that contains it are gone.
    for (const drop of action.matchAll(new RegExp(`(?:^|,)\\s*drop\\s+(?:column\\s+)?(?!(?:constraint|default|not|identity|expression)\\b)(?:if\\s+exists\\s+)?(${IDENT})`, 'gi'))) {
      dropTableColumn(t, unquote(drop[1]));
    }
    const rename = action.match(new RegExp(`^rename\\s+to\\s+(${IDENT})`, 'i'));
    if (rename) {
      tables.delete(t.name);
      t.name = unquote(rename[1]);
      tables.set(t.name, t);
    }
    return true;
  };

  let header = null;
  let inBody = 0;
  // CTO decision (b): client exposure of each table that existed before the file, taken at its first touch.
  let before = new Map();
  const touch = (t) => { if (t.file !== currentFile && !before.has(t)) before.set(t, exposureSnapshot(t)); };
  const reviewsBodies = (name) => !options.reviewedFiles || options.reviewedFiles.has(name);
  /** The statements of a routine or DO body that are of the reviewed DDL classes, replayed as top-level. */
  const replayBody = (text) => {
    if (text === null) return;
    inBody += 1;
    try { for (const stmt of reviewedBodyStatements(text)) applyStatement(stmt); } finally { inBody -= 1; }
  };

  const applyStatement = (s) => {
    let m;
    if (/^do\b/i.test(s) || /^execute\b/i.test(s)) {
      const verdict = dynamicVerdict(s);
      if (verdict.forbidden.length) {
        dynamic.push({ file: currentFile, forbidden: verdict.forbidden });
        // CTO decision (a): reviewed-class DDL in the body is also replayed as if it were top-level.
        if (inBody === 0 && reviewsBodies(currentFile)) replayBody(doBody(s));
      } else for (const alter of verdict.alters) applyAlterTable(alter, { adds: verdict.absenceGuarded });
      return;
    }

    if ((m = s.match(new RegExp(`^create\\s+(?:or\\s+replace\\s+)?(function|procedure)\\s+(${QNAME})\\s*\\(`, 'i')))) {
      if (m[1].toLowerCase() === 'function') functions.set(qualified(m[2]).name, /\braise\s+exception\b/i.test(s));
      // CTO decision (a): wrapping DDL in a function or procedure never hides it.
      if (inBody === 0 && reviewsBodies(currentFile)) {
        const fnBody = routineBody(s);
        if (fnBody !== null && bodyBuildsDdl(fnBody)) {
          dynamic.push({ file: currentFile, forbidden: [`EXECUTE building ${REVIEWED_BODY_DDL_LABEL} in the body of ${qualified(m[2]).name}`] });
        }
        if (fnBody !== null) replayBody(fnBody);
      }
      return;
    }
    if ((m = s.match(new RegExp(`^create\\s+(?:(?:global\\s+|local\\s+)?(?:temp|temporary)\\s+|unlogged\\s+)?table\\s+(?:if\\s+not\\s+exists\\s+)?(${QNAME})\\s*\\(`, 'i')))) {
      if (/^create\s+(?:global\s+|local\s+)?(?:temp|temporary)\b/i.test(s)) return;
      const q = qualified(m[1]);
      if (q.schema !== 'public') return;
      if (tables.has(q.name) && /if\s+not\s+exists/i.test(s)) return;
      const t = newTable(q.name, currentFile);
      const decl = header.classes[q.name];
      if (decl) { t.declaredClass = decl.declaredClass; t.owner = decl.owner; }
      const body = balanced(s, s.indexOf('(', m.index + m[0].length - 1));
      for (const item of splitTopLevel(body)) {
        if (TABLE_CONSTRAINT.test(item)) {
          const key = item.match(/(?:primary\s+key|unique(?:\s+nulls\s+(?:not\s+)?distinct)?)\s*\(([^)]*)\)/i);
          if (key) t.indexes.push(columnList(key[1]));
          continue;
        }
        const col = item.match(new RegExp(`^${IDENT}`));
        if (!col) continue;
        const name = unquote(col[0]);
        t.columns.add(name);
        if (/\bprimary\s+key\b|\bunique\b/i.test(item.slice(col[0].length))) t.indexes.push([name]);
      }
      tables.set(q.name, t);
      return;
    }
    // Panel finding 8: CREATE TABLE ... AS, ... OF <type> and ... PARTITION OF <parent> have no column list.
    // A partition takes its parent's columns and keys; the other forms are reviewed with an unknown column set.
    // USING <method>, WITH (<storage parameters>), WITHOUT OIDS and TABLESPACE may precede AS.
    if ((m = s.match(new RegExp(`^create\\s+(?:unlogged\\s+)?table\\s+(?:if\\s+not\\s+exists\\s+)?(${QNAME})\\s+(?:using\\s+${IDENT}\\s+)?(?:with\\s*\\([^)]*\\)\\s*|without\\s+oids\\s+)?(?:tablespace\\s+${IDENT}\\s+)?(as|partition\\s+of|of)\\s+(${QNAME})?`, 'i')))) {
      const q = qualified(m[1]);
      if (q.schema !== 'public') return;
      if (tables.has(q.name) && /if\s+not\s+exists/i.test(s)) return;
      const t = newTable(q.name, currentFile);
      const decl = header.classes[q.name];
      if (decl) { t.declaredClass = decl.declaredClass; t.owner = decl.owner; }
      const form = m[2].toLowerCase().replace(/\s+/g, ' ');
      const parent = form === 'partition of' && m[3] ? get(qualified(m[3])) : undefined;
      if (parent) {
        for (const c of parent.columns) t.columns.add(c);
        t.indexes.push(...parent.indexes.map((idx) => [...idx]));
        if (parent.columnsUnknown) t.columnsUnknown = parent.columnsUnknown;
      } else t.columnsUnknown = `CREATE TABLE ... ${form.toUpperCase()}`;
      tables.set(q.name, t);
      return;
    }
    // A top-level SELECT ... INTO [UNLOGGED] [TABLE] <name> creates a table exactly like CREATE TABLE ... AS
    // (a WITH ... INSERT/MERGE INTO writes rows into an existing table and creates nothing).
    if (/^(?:with|select)\b/i.test(s)) {
      const text = blankLiterals(s);
      const into = /\b(?:insert|merge)\s+into\b/.test(text) ? null
        : text.match(new RegExp(`\\binto\\s+(temporary\\s+|temp\\s+)?(?:unlogged\\s+)?(?:table\\s+)?(${QNAME})`, 'i'));
      if (into && !into[1]) {
        const q = qualified(into[2]);
        if (q.schema === 'public' && !tables.has(q.name)) {
          const t = newTable(q.name, currentFile);
          const decl = header.classes[q.name];
          if (decl) { t.declaredClass = decl.declaredClass; t.owner = decl.owner; }
          t.columnsUnknown = 'SELECT ... INTO';
          tables.set(q.name, t);
        }
      }
      return;
    }
    if ((m = s.match(new RegExp(`^drop\\s+table\\s+(?:if\\s+exists\\s+)?([\\s\\S]+?)(?:\\s+(?:cascade|restrict))?$`, 'i')))) {
      for (const part of splitTopLevel(m[1])) tables.delete(qualified(part).name);
      return;
    }
    if (applyAlterTable(s)) return;
    if ((m = s.match(new RegExp(`^create\\s+(?:unique\\s+)?index\\s+(?:concurrently\\s+)?(?:if\\s+not\\s+exists\\s+)?(?:${IDENT}\\s+)?on\\s+(?:only\\s+)?(${QNAME})\\s*(?:using\\s+\\w+\\s*)?\\(`, 'i')))) {
      const t = get(qualified(m[1]));
      if (t) t.indexes.push(columnList(balanced(s, m.index + m[0].length - 1)));
      return;
    }
    if ((m = s.match(new RegExp(`^create\\s+policy\\s+(${IDENT})\\s+on\\s+(${QNAME})([\\s\\S]*)$`, 'i')))) {
      const t = get(qualified(m[2]));
      if (!t) return;
      touch(t);
      const rest = m[3];
      const cmd = (rest.match(/\bfor\s+(all|select|insert|update|delete)\b/i)?.[1] ?? 'all').toLowerCase();
      const parts = policyParts(rest);
      const policy = {
        cmd,
        using: /\busing\s*\(/i.test(rest),
        withCheck: /\bwith\s+check\s*\(/i.test(rest),
        roles: parts.roles ?? ['public'],
        permissive: parts.permissive ?? true,
        usingExpr: parts.usingExpr,
        checkExpr: parts.checkExpr,
      };
      t.policies.set(unquote(m[1]), policy);
      return;
    }
    if ((m = s.match(new RegExp(`^alter\\s+policy\\s+(${IDENT})\\s+on\\s+(${QNAME})\\s+([\\s\\S]*)$`, 'i')))) {
      const t = get(qualified(m[2]));
      const name = unquote(m[1]);
      const p = t?.policies.get(name);
      if (!p) return;
      touch(t);
      const renamed = m[3].match(new RegExp(`^rename\\s+to\\s+(${IDENT})`, 'i'));
      if (renamed) {
        t.policies.delete(name);
        t.policies.set(unquote(renamed[1]), p);
        return;
      }
      const parts = policyParts(m[3]);
      if (guards(p)) pend(t).guards.push({ name, policy: { ...p }, how: 'ALTER POLICY' });
      if (parts.roles) p.roles = parts.roles;
      if (parts.usingExpr !== undefined) { p.using = true; p.usingExpr = parts.usingExpr; }
      if (parts.checkExpr !== undefined) { p.withCheck = true; p.checkExpr = parts.checkExpr; }
      return;
    }
    if (/^(?:grant|revoke)\b/i.test(s) && applyGrant(s, tables, memberships, touch)) return;
    if ((m = s.match(new RegExp(`^drop\\s+policy\\s+(?:if\\s+exists\\s+)?(${IDENT})\\s+on\\s+(${QNAME})`, 'i')))) {
      const t = get(qualified(m[2]));
      const name = unquote(m[1]);
      if (t) touch(t);
      if (t && guards(t.policies.get(name))) pend(t).guards.push({ name, policy: { ...t.policies.get(name) }, how: 'DROP POLICY' });
      t?.policies.delete(name);
      return;
    }
    if ((m = s.match(new RegExp(`^create\\s+(?:or\\s+replace\\s+)?(?:constraint\\s+)?trigger\\s+(${IDENT})\\s+(before|after|instead\\s+of)\\s+([\\s\\S]+?)\\s+on\\s+(${QNAME})([\\s\\S]*)$`, 'i')))) {
      const t = get(qualified(m[4]));
      if (!t) return;
      const events = m[3].split(/\s+or\s+/i).map((e) => e.trim().split(/\s+/)[0].toLowerCase());
      const fn = m[5].match(new RegExp(`execute\\s+(?:function|procedure)\\s+(${QNAME})\\s*\\(`, 'i'));
      t.triggers.set(unquote(m[1]), {
        timing: m[2].toLowerCase().replace(/\s+/g, ' '),
        events,
        fn: fn ? qualified(fn[1]).name : null,
      });
      return;
    }
    if ((m = s.match(new RegExp(`^drop\\s+trigger\\s+(?:if\\s+exists\\s+)?(${IDENT})\\s+on\\s+(${QNAME})`, 'i')))) {
      get(qualified(m[2]))?.triggers.delete(unquote(m[1]));
    }
  };

  for (const file of files) {
    currentFile = file.name;
    pending = new Map();
    before = new Map();
    header = parseHeader(file.sql);
    headers.set(file.name, header);
    Object.assign(declaredHistory, header.history);
    for (const stmt of splitStatements(stripComments(file.sql))) applyStatement(stmt.trim());
    // End state after the whole file: a weakening only if the table ends up less closed to a client role.
    for (const [t, { guards: dropped, disabled }] of pending) {
      if (tables.get(t.name) !== t) continue; // dropped in this file: nothing left to read
      if (disabled && !t.rls) {
        weakenings.push({ file: file.name, table: t.name, detail: 'ALTER TABLE ... DISABLE ROW LEVEL SECURITY leaves row level security off' });
        continue;
      }
      for (const g of dropped) {
        const why = weakerEndState(t, g.policy, memberships);
        if (why) weakenings.push({ file: file.name, table: t.name, detail: `${g.how} ${g.name} removes a restrictive or deny-only policy: ${why}` });
      }
    }
    // CTO decision (b): a table that existed before the file must not end it more exposed to a client role.
    for (const [t, snapshot] of before) {
      if (tables.get(t.name) !== t) continue;
      for (const why of widerExposure(snapshot, t, memberships)) {
        weakenings.push({ file: file.name, table: t.name, detail: why, exposure: true });
      }
    }
  }
  return { tables, functions, dynamic, headers, declaredHistory, memberships, weakenings };
}

// ---------------------------------------------------------------- review

function hasIndexLeading(t, cols) {
  return t.indexes.some((idx) => {
    const lead = idx.slice(0, cols.length);
    return lead.length === cols.length && cols.every((c) => lead.includes(c));
  });
}

/**
 * FR-015: BEFORE UPDATE, BEFORE DELETE and BEFORE TRUNCATE are all refused by an enabled raising trigger
 * function. TRUNCATE fires no row trigger, so without its own statement-level guard an append-only table can
 * still lose every row at once (CTO decision, gate [73] verifier part 5).
 */
export function isAppendOnly(t, functions) {
  const covered = new Set();
  for (const trig of t.triggers.values()) {
    if (trig.timing !== 'before' || trig.disabled || !trig.fn || functions.get(trig.fn) !== true) continue;
    for (const e of trig.events) covered.add(e);
  }
  return covered.has('update') && covered.has('delete') && covered.has('truncate');
}

export function hasSupersedingColumn(t) {
  return [...t.columns].some((c) => SUPERSEDING_COLUMN.test(c));
}

// ------------------------------------------------- STATE classification

export const STATE_WHY_MIN = 40;
export const EXPOSURE_WHY_MIN = 40;
const TABLE_NAME = /^[a-z_][a-z0-9_]*$/;
const SPEC_CITATION = /^features\/feature-\d{2}-[a-z0-9-]+\.md(?::\d+|\s+FR-\d{3}\b)/;
const ENTRY_KEYS = ['class', 'spec', 'table', 'why'];

/** Order-independent digest of registry entries: sha256 over the table-sorted JSON [table, class, spec, why] lines. */
export function historyClassificationDigest(entries) {
  const lines = entries.map((e) => [e.table, `${JSON.stringify([e.table, e.class, e.spec, e.why])}\n`])
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return createHash('sha256').update(lines.map(([, line]) => line).join('')).digest('hex');
}

/** The {count, sha256} pin of a registry's entries. */
export function historyClassificationPin(registry) {
  const entries = Array.isArray(registry?.entries) ? registry.entries : [];
  return { count: entries.length, sha256: historyClassificationDigest(entries) };
}

/** True when the table is history by declaration (feature 14 or a `-- history:` header), not by name pattern. */
function historyByDeclaration(table, declared) {
  return Object.hasOwn(declared, table) || Object.hasOwn(FEATURE_14_HISTORY_TABLES, table);
}

/**
 * FR-015: pattern-matching tables a pinned registry classifies STATE.
 * `specExists(path)` optionally confirms that each cited specification file exists.
 * Returns { stateTables: Set<table>, problems: string[] }; a malformed or unpinned registry classifies nothing.
 */
export function classifyHistoryRegistry(registry, pin, { specExists } = {}) {
  const problems = [];
  const none = () => ({ stateTables: new Set(), problems });
  if (registry === undefined || registry === null) {
    if (pin) problems.push('baseline.historyClassification is pinned but the STATE registry is missing; every pattern match is history');
    return none();
  }
  if (!Array.isArray(registry.entries)) {
    problems.push('STATE registry must list {table, class, spec, why} entries; every pattern match is history');
    return none();
  }
  const seen = new Set();
  for (const e of registry.entries) {
    const keys = e && typeof e === 'object' ? Object.keys(e).sort() : [];
    const ok = JSON.stringify(keys) === JSON.stringify(ENTRY_KEYS)
      && typeof e.table === 'string' && TABLE_NAME.test(e.table) && !seen.has(e.table)
      && e.class === 'STATE'
      && typeof e.spec === 'string' && SPEC_CITATION.test(e.spec)
      && typeof e.why === 'string' && e.why.trim().length >= STATE_WHY_MIN;
    if (!ok) {
      problems.push(`STATE registry has a malformed or duplicate entry ${JSON.stringify(e)} (needs table, class STATE, ` +
        `a features/ citation with :line or FR-id, and a why of ${STATE_WHY_MIN}+ chars); every pattern match is history`);
      return none();
    }
    if (specExists && !specExists(e.spec.split(/[:\s]/)[0])) {
      problems.push(`STATE registry entry ${e.table} cites a missing specification ${e.spec}; every pattern match is history`);
      return none();
    }
    seen.add(e.table);
  }
  if (!pin || typeof pin.count !== 'number' || typeof pin.sha256 !== 'string') {
    problems.push('STATE registry is not pinned by baseline.historyClassification {count, sha256}; every pattern match is history');
    return none();
  }
  const got = historyClassificationPin(registry);
  if (got.count !== pin.count || got.sha256 !== pin.sha256) {
    problems.push(`STATE registry does not match its pin (count ${got.count}, sha256 ${got.sha256}; pinned ` +
      `${pin.count}, ${pin.sha256}); every pattern match is history`);
    return none();
  }
  return { stateTables: seen, problems };
}

/** The history class of a table after the pinned STATE registry; declared history is never classified STATE. */
export function historyKindOf(table, declared = {}, stateTables = new Set()) {
  const cls = historyClassOf(table, declared);
  if (cls && stateTables.has(table) && !historyByDeclaration(table, declared)) return null;
  return cls;
}

// ------------------------------------------------ reviewed dynamic blocks

export const DYNAMIC_WHY_MIN = 60;
const DYNAMIC_ENTRY_KEYS = ['file', 'kind', 'reviewer', 'sha256', 'why'];

/** Order-independent digest of dynamic-block entries: sha256 over file-sorted JSON [kind, file, sha256, why, reviewer] lines. */
export function reviewedDynamicBlocksDigest(entries) {
  const lines = entries.map((e) => [e.file, `${JSON.stringify([e.kind, e.file, e.sha256, e.why, e.reviewer])}\n`])
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return createHash('sha256').update(lines.map(([, line]) => line).join('')).digest('hex');
}

/** The {count, sha256} pin of a registry's dynamicBlocks. */
export function reviewedDynamicBlocksPin(registry) {
  const entries = Array.isArray(registry?.dynamicBlocks) ? registry.dynamicBlocks : [];
  return { count: entries.length, sha256: reviewedDynamicBlocksDigest(entries) };
}

/**
 * REVIEWED_DYNAMIC_BLOCK entries of a pinned registry. Returns { blocks: Map(file -> sha256), problems };
 * a malformed, unpinned or re-edited list accepts nothing.
 */
export function classifyReviewedDynamicBlocks(registry, pin) {
  const problems = [];
  const none = () => ({ blocks: new Map(), problems });
  const entries = registry?.dynamicBlocks;
  if (entries === undefined) {
    if (pin && pin.count !== 0) problems.push('baseline.reviewedDynamicBlocks is pinned but the registry lists no dynamicBlocks; no dynamic block is accepted');
    return none();
  }
  if (!Array.isArray(entries)) {
    problems.push('registry dynamicBlocks must be a list of REVIEWED_DYNAMIC_BLOCK entries; no dynamic block is accepted');
    return none();
  }
  const blocks = new Map();
  for (const e of entries) {
    const keys = e && typeof e === 'object' ? Object.keys(e).sort() : [];
    const ok = JSON.stringify(keys) === JSON.stringify(DYNAMIC_ENTRY_KEYS)
      && e.kind === 'REVIEWED_DYNAMIC_BLOCK'
      && typeof e.file === 'string' && MIGRATION_NAME.test(e.file) && !blocks.has(e.file)
      && typeof e.sha256 === 'string' && SHA256_HEX.test(e.sha256)
      && typeof e.why === 'string' && e.why.trim().length >= DYNAMIC_WHY_MIN
      && typeof e.reviewer === 'string' && e.reviewer.trim().length >= 3 && !/\n/.test(e.reviewer);
    if (!ok) {
      problems.push(`registry has a malformed or duplicate REVIEWED_DYNAMIC_BLOCK entry ${JSON.stringify(e)} (needs kind, file, ` +
        `sha256 of the file, a why of ${DYNAMIC_WHY_MIN}+ chars and a reviewer); no dynamic block is accepted`);
      return none();
    }
    blocks.set(e.file, e.sha256);
  }
  if (!pin || typeof pin.count !== 'number' || typeof pin.sha256 !== 'string') {
    if (entries.length) problems.push('registry dynamicBlocks are not pinned by baseline.reviewedDynamicBlocks {count, sha256}; no dynamic block is accepted');
    return none();
  }
  const got = reviewedDynamicBlocksPin(registry);
  if (got.count !== pin.count || got.sha256 !== pin.sha256) {
    problems.push(`registry dynamicBlocks do not match their pin (count ${got.count}, sha256 ${got.sha256}; pinned ` +
      `${pin.count}, ${pin.sha256}); no dynamic block is accepted`);
    return none();
  }
  return { blocks, problems };
}

/** Stale STATE entries: each must name a reviewed, pattern-matching, unguarded table. */
export function staleStateEntries(stateTables, replayed, reviewedFiles) {
  const problems = [];
  for (const table of [...stateTables].sort()) {
    const t = replayed.tables.get(table);
    const stale = (why) => problems.push(`stale STATE registry entry ${table}: ${why} (delete it and re-pin)`);
    if (!t) stale('no such table in the replayed schema');
    else if (historyByDeclaration(table, replayed.declaredHistory)) stale('history by declaration cannot be classified STATE');
    else if (!historyClassOf(table)) stale('its name matches no history pattern');
    else if (!reviewedFiles.has(t.file)) stale(`created by pre-existing ${t.file}, not a reviewed migration`);
    else if (isAppendOnly(t, replayed.functions) || hasSupersedingColumn(t)) stale('already append-only or superseding');
  }
  return problems;
}

/** Review one table; returns [{table, file, reason, detail}]. */
export function reviewTable(t, ctx) {
  const out = [];
  const add = (reason, detail = '') => out.push({ table: t.name, file: t.file, reason, detail });
  if (!t.rls) add('RLS_DISABLED', 'no static ALTER TABLE ... ENABLE ROW LEVEL SECURITY');
  const policies = [...t.policies.entries()];
  if (policies.length === 0) add('POLICY_MISSING', 'no CREATE POLICY');
  else {
    if (!policies.some(([, p]) => p.using && p.cmd !== 'insert')) add('USING_POLICY_MISSING', 'no policy with USING');
    for (const [name, p] of policies) {
      if (['all', 'insert', 'update'].includes(p.cmd) && !p.withCheck) {
        add('WITH_CHECK_MISSING', `write policy ${name} (FOR ${p.cmd.toUpperCase()}) has no WITH CHECK`);
      }
    }
  }
  const hasTenantId = t.columns.has('tenant_id');
  const hasOrganizationId = t.columns.has('organization_id');
  const scope = classifyTableScope({ table: t.name, hasTenantId, hasOrganizationId, declaredClass: t.declaredClass, owner: t.owner });
  if (!scope.ok) add('SCOPE_INVALID', t.columnsUnknown ? `${scope.reason} (column set unknown: ${t.columnsUnknown})` : scope.reason);
  else if (scope.scopeClass === 'IDENTITY_CONTROL_PLANE') {
    if (!(ctx.identityAllowlist ?? new Set()).has(t.name)) {
      add('SCOPE_INVALID', 'IDENTITY_CLASS_NOT_ALLOWLISTED (scripts/migration-rls-control-plane-allowlist.json lists no IDENTITY_CONTROL_PLANE entry for it)');
    }
    const exposed = identityExposure(t, ctx.memberships);
    if (exposed.length) add('IDENTITY_CLASS_EXPOSED', exposed.join('; '));
  }
  if (hasTenantId) {
    const school = hasOrganizationId && !CLOSED_CATALOGUE_CLASSES.includes(t.declaredClass ?? '');
    const path = school ? ['tenant_id', 'organization_id'] : ['tenant_id'];
    if (!hasIndexLeading(t, path)) add('INDEX_MISSING', `no index leading with (${path.join(', ')})`);
  }
  if (!ctx.headers.get(t.file)?.restore) add('RESTORE_PATH_MISSING', `${t.file} declares no "-- Restore path:" or "-- Forward recovery:" note`);
  const cls = historyKindOf(t.name, ctx.declaredHistory, ctx.stateTables);
  if (cls && !isAppendOnly(t, ctx.functions) && !hasSupersedingColumn(t)) {
    add('HISTORY_NOT_APPEND_ONLY', `${cls} history needs raising BEFORE UPDATE OR DELETE and BEFORE TRUNCATE triggers or a superseding-version column`);
  }
  return out;
}

/** Pre-existing history tables that are not append-only (named FR-015 debt). `preexistingFiles` is a Set of file names. */
export function historyDebt(replayed, preexistingFiles) {
  if (!(preexistingFiles instanceof Set)) throw new TypeError('historyDebt needs the Set of pre-existing file names');
  const debt = [];
  for (const t of replayed.tables.values()) {
    if (!preexistingFiles.has(t.file)) continue;
    const cls = historyClassOf(t.name, replayed.declaredHistory);
    if (cls && !isAppendOnly(t, replayed.functions) && !hasSupersedingColumn(t)) {
      debt.push({ table: t.name, class: cls, file: t.file });
    }
  }
  return debt.sort((a, b) => a.table.localeCompare(b.table));
}

/** sha256 of a migration file's bytes (`file.sha256` when read from disk, else the UTF-8 of `file.sql`). */
export function contentSha256(file) {
  if (typeof file.sha256 === 'string') return file.sha256;
  return createHash('sha256').update(Buffer.from(file.sql, 'utf8')).digest('hex');
}

/** Order-independent digest of {name, sha256} pairs: sha256 over the name-sorted `<sha256>  <name>\n` lines. */
export function populationDigest(pairs) {
  const lines = pairs.map((p) => `${p.sha256}  ${p.name}\n`);
  const sorted = [...pairs].map((p, i) => [p.name, lines[i]]).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return createHash('sha256').update(sorted.map(([, line]) => line).join('')).digest('hex');
}

/** The {count, sha256, files} pin of a set of migration files, for building a population. */
export function populationOf(files) {
  const pairs = files.map((f) => ({ name: f.name, sha256: contentSha256(f) }))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return { count: pairs.length, sha256: populationDigest(pairs), files: pairs };
}

/**
 * Pre-existing files are those whose name AND content match a pinned pair.
 * A malformed population treats nothing as pre-existing (everything is reviewed).
 * Returns { preexistingFiles: Set<name>, problems: string[] }.
 */
export function classifyPopulation(files, preexisting) {
  const problems = [];
  const preexistingFiles = new Set();
  if (!preexisting) return { preexistingFiles, problems };
  const pairs = preexisting.files;
  if (!Array.isArray(pairs)) {
    problems.push('baseline.preexisting.files must list the pre-existing migrations as {name, sha256} pairs; every migration is reviewed');
    return { preexistingFiles, problems };
  }
  const seen = new Set();
  for (const p of pairs) {
    if (!p || typeof p.name !== 'string' || !MIGRATION_NAME.test(p.name) || typeof p.sha256 !== 'string' || !SHA256_HEX.test(p.sha256) || seen.has(p.name)) {
      problems.push(`baseline.preexisting.files has a malformed or duplicate pair ${JSON.stringify(p)}; every migration is reviewed`);
      return { preexistingFiles: new Set(), problems };
    }
    seen.add(p.name);
  }
  const digest = populationDigest(pairs);
  if (pairs.length !== preexisting.count || digest !== preexisting.sha256) {
    problems.push(
      `pre-existing population list does not match its pin (count ${pairs.length}, sha256 ${digest}; pinned ` +
        `${preexisting.count}, ${preexisting.sha256}); every migration is reviewed`,
    );
    return { preexistingFiles, problems };
  }
  const byName = new Map(files.map((f) => [f.name, f]));
  for (const p of pairs) {
    const f = byName.get(p.name);
    if (!f) {
      problems.push(`pre-existing migration ${p.name} is missing (renamed or deleted); a file under a new name is reviewed`);
      continue;
    }
    const got = contentSha256(f);
    if (got !== p.sha256) {
      problems.push(`pre-existing migration ${p.name} changed content (sha256 ${got}; pinned ${p.sha256}); it is reviewed`);
      continue;
    }
    preexistingFiles.add(p.name);
  }
  return { preexistingFiles, problems };
}

/**
 * Full evaluation. `baseline` = {preexisting:{count, sha256, files:[{name, sha256}]}|null, ceiling, entries,
 * historyDebtCeiling}. `preexisting: null` reviews every file. The retired timestamp cutoff `reviewFrom`
 * is refused unless it is the legacy review-all value '0'.
 * Returns { problems: string[], findings, accepted, debt, reviewed, preexistingFiles, stateTables }.
 * `options.historyRegistry` is the parsed STATE registry (absent: nothing is classified STATE), pinned by
 * `baseline.historyClassification` {count, sha256}; `options.specExists` checks the registry's citations.
 */
export function evaluate(files, baseline, options = {}) {
  const problems = [];
  if (Object.hasOwn(baseline, 'reviewFrom') && String(baseline.reviewFrom) !== '0') {
    problems.push('baseline.reviewFrom is retired: pre-existing migrations are identified by {name, sha256} pairs in baseline.preexisting.files, not by a timestamp cutoff');
  }
  const names = files.map((f) => f.name);
  const population = classifyPopulation(files, baseline.preexisting);
  problems.push(...population.problems);
  const { preexistingFiles } = population;
  const reviewedFiles = new Set(names.filter((n) => !preexistingFiles.has(n)));
  const replayed = replay(files, { reviewedFiles });
  const registry = classifyHistoryRegistry(options.historyRegistry, baseline.historyClassification, options);
  problems.push(...registry.problems);
  const { stateTables } = registry;
  problems.push(...staleStateEntries(stateTables, replayed, reviewedFiles));
  const ctx = { ...replayed, stateTables, identityAllowlist: identityAllowlisted(options.controlPlaneAllowlist) };
  const findings = [];
  const dynamicReview = classifyReviewedDynamicBlocks(options.historyRegistry, baseline.reviewedDynamicBlocks);
  problems.push(...dynamicReview.problems);
  const byName = new Map(files.map((f) => [f.name, f]));
  const reviewedBlocks = [];
  const dynamicFiles = new Map(); // file -> Set(forbidden labels), one finding per reviewed file
  for (const d of replayed.dynamic) {
    if (!reviewedFiles.has(d.file)) continue;
    if (!dynamicFiles.has(d.file)) dynamicFiles.set(d.file, new Set());
    for (const label of d.forbidden) dynamicFiles.get(d.file).add(label);
  }
  for (const [file, labels] of dynamicFiles) {
    const finding = {
      table: '*', file, reason: 'DYNAMIC_DDL',
      detail: `DO block or EXECUTE containing ${[...labels].join(', ')}; tables, RLS, policies, grants, roles, triggers and functions must be static`,
    };
    const pinned = dynamicReview.blocks.get(file);
    const got = contentSha256(byName.get(file));
    if (pinned === got) reviewedBlocks.push(finding);
    else {
      if (pinned) problems.push(`${file}: reviewed dynamic block no longer matches the file (sha256 ${got}; registered ${pinned}); the edit reopens it for review`);
      findings.push(finding);
    }
  }
  for (const file of dynamicReview.blocks.keys()) {
    if (!dynamicFiles.has(file)) problems.push(`stale REVIEWED_DYNAMIC_BLOCK entry ${file}: no DYNAMIC_DDL finding in a reviewed migration of that name (delete it and re-pin)`);
  }
  const reviewed = [];
  for (const t of replayed.tables.values()) {
    if (!reviewedFiles.has(t.file)) continue;
    reviewed.push(t.name);
    findings.push(...reviewTable(t, ctx));
  }
  // Panel finding 9: a reviewed migration that weakens RLS on ANY table, pre-existing ones included.
  // CTO decision (b): a wider client exposure is accepted only by the file's own exposure-change declaration.
  const declaredExposures = [];
  const usedDeclarations = new Set();
  for (const w of replayed.weakenings) {
    if (!reviewedFiles.has(w.file)) continue;
    const decl = w.exposure ? replayed.headers.get(w.file)?.exposure?.[w.table] : undefined;
    if (decl && decl.why.length >= EXPOSURE_WHY_MIN && decl.reviewer) {
      usedDeclarations.add(`${w.file}\0${w.table}`);
      declaredExposures.push({ table: w.table, file: w.file, reason: 'RLS_WEAKENED', detail: w.detail });
      continue;
    }
    findings.push({ table: w.table, file: w.file, reason: 'RLS_WEAKENED', detail: w.detail });
  }
  for (const file of reviewedFiles) {
    for (const [table, decl] of Object.entries(replayed.headers.get(file)?.exposure ?? {})) {
      if (decl.why.length < EXPOSURE_WHY_MIN || !decl.reviewer) {
        problems.push(`${file}: exposure change declaration for ${table} needs a why of ${EXPOSURE_WHY_MIN}+ characters and "; reviewer: <name>"`);
      } else if (!usedDeclarations.has(`${file}\0${table}`)) {
        problems.push(`${file}: stale exposure change declaration for ${table}: the file widens no client exposure of it (delete the line)`);
      }
    }
  }
  const entries = Array.isArray(baseline.entries) ? baseline.entries : [];
  if (entries.length > Number(baseline.ceiling ?? 0)) {
    problems.push(`baseline has ${entries.length} entries above its ceiling ${baseline.ceiling ?? 0}`);
  }
  const accepted = [];
  const used = new Set();
  for (const f of findings) {
    const i = entries.findIndex((e, k) => !used.has(k) && e.table === f.table && e.reason === f.reason);
    if (i >= 0 && typeof entries[i].why === 'string' && entries[i].why.trim().length >= 20) {
      used.add(i);
      accepted.push(f);
    } else {
      problems.push(`${f.file}: ${f.table}: ${f.reason}${f.detail ? ` - ${f.detail}` : ''}`);
    }
  }
  entries.forEach((e, k) => {
    if (!used.has(k)) problems.push(`stale or unjustified baseline entry ${e.table}:${e.reason} (delete it once fixed; "why" needs 20+ chars)`);
  });
  const debt = historyDebt(replayed, preexistingFiles);
  // A population-pinned baseline must pin the debt ceiling: a missing or null ceiling is a failure, not "no ceiling".
  if (baseline.preexisting && !(Number.isInteger(baseline.historyDebtCeiling) && baseline.historyDebtCeiling >= 0)) {
    problems.push(`baseline.historyDebtCeiling must pin the FR-015 history debt as a non-negative integer (got ${JSON.stringify(baseline.historyDebtCeiling ?? null)}); a missing or null ceiling fails`);
  } else if (typeof baseline.historyDebtCeiling === 'number' && debt.length > baseline.historyDebtCeiling) {
    problems.push(`FR-015 history debt grew to ${debt.length} above the pinned ceiling ${baseline.historyDebtCeiling}`);
  }
  return { problems, findings, accepted, debt, reviewed, preexistingFiles, stateTables, reviewedBlocks, declaredExposures };
}

// ------------------------------------------------------------------- io

export function readMigrationDir(dir) {
  return readdirSync(dir)
    .filter((n) => MIGRATION_NAME.test(n) && statSync(join(dir, n)).isFile())
    .sort()
    .map((name) => {
      const bytes = readFileSync(join(dir, name));
      return { name, sql: bytes.toString('utf8'), sha256: createHash('sha256').update(bytes).digest('hex') };
    });
}

/**
 * Panel finding 7: a `.sql` file directly under the migrations directory whose name does not match
 * MIGRATION_NAME would be skipped by the replay (and by the migration tooling), so it is a problem, not silence.
 */
export function nonConformingMigrationNames(dir) {
  return readdirSync(dir)
    .filter((n) => /\.sql$/i.test(n) && !MIGRATION_NAME.test(n) && statSync(join(dir, n)).isFile())
    .sort()
    .map((n) => `${n}: a .sql file in the migrations directory whose name does not match <14-digit timestamp>_<name>.sql is never replayed or reviewed; rename it or move it out`);
}

function loadBaseline() {
  const path = join(REPO_ROOT, BASELINE_FILE);
  if (!existsSync(path)) throw new Error(`${BASELINE_FILE} is missing`);
  return JSON.parse(readFileSync(path, 'utf8'));
}

/** The parsed STATE registry, or null when the file is absent. Unparseable JSON throws. */
function loadHistoryRegistry(path = join(REPO_ROOT, REVIEW_REGISTRY_FILE)) {
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
}

const specExists = (rel) => existsSync(join(REPO_ROOT, rel));

/** Parsed JSON, or null when the file is absent. Unparseable JSON throws. */
function loadJsonIfPresent(path) {
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
}

/** Each fixture directory under scripts/fixtures/migration-review/ is reviewed in full against expected.json. */
export function selftest(fixturesRoot = join(REPO_ROOT, FIXTURES_DIR)) {
  const failures = [];
  const expected = JSON.parse(readFileSync(join(fixturesRoot, 'expected.json'), 'utf8'));
  for (const [dir, want] of Object.entries(expected.cases)) {
    const files = readMigrationDir(join(fixturesRoot, dir));
    // A case may carry {registry, pin}: the STATE registry and the pin its baseline would hold.
    const fixture = loadHistoryRegistry(join(fixturesRoot, dir, FIXTURE_REGISTRY_FILE));
    // A case may carry the RLS control-plane allowlist its IDENTITY_CONTROL_PLANE tables are checked against.
    const allowlist = loadJsonIfPresent(join(fixturesRoot, dir, FIXTURE_ALLOWLIST_FILE));
    const { findings } = evaluate(
      files,
      { preexisting: null, ceiling: 0, entries: [], historyClassification: fixture?.pin },
      { historyRegistry: fixture?.registry, controlPlaneAllowlist: allowlist },
    );
    const got = [...new Set(findings.map((f) => `${f.table}:${f.reason}`))].sort();
    const exp = [...want].sort();
    if (JSON.stringify(got) !== JSON.stringify(exp)) {
      failures.push(`${dir}: expected [${exp.join(', ')}] got [${got.join(', ')}]`);
    }
  }
  failures.push(...populationSelftest());
  failures.push(...historyClassificationSelftest());
  failures.push(...dynamicDdlSelftest());
  failures.push(...reviewedDynamicBlockSelftest());
  failures.push(...rlsWeakenedSelftest());
  failures.push(...routineBodySelftest());
  failures.push(...exposureSelftest());
  return failures;
}

/**
 * RLS_WEAKENED cases (panel finding 9), judged on the end state after the whole later file: a drop
 * replaced by something stricter passes; a drop that leaves the table open fails; a drop with every
 * client grant revoked passes only if no client role keeps any privilege.
 */
export function rlsWeakenedSelftest() {
  const failures = [];
  const base = `-- Restore path: additive.
CREATE TABLE public.fixture_weak (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
CREATE INDEX idx_fixture_weak_tenant ON public.fixture_weak (tenant_id);
ALTER TABLE public.fixture_weak ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fixture_weak FROM PUBLIC, anon;
GRANT SELECT, INSERT ON public.fixture_weak TO authenticated;
CREATE POLICY fixture_weak_read ON public.fixture_weak FOR SELECT TO authenticated USING (id IS NOT NULL);
CREATE POLICY fixture_weak_tenant ON public.fixture_weak AS RESTRICTIVE FOR SELECT TO authenticated
  USING (tenant_id = (SELECT public.get_user_tenant_id()));
CREATE POLICY fixture_weak_deny_insert ON public.fixture_weak FOR INSERT TO anon, authenticated WITH CHECK (false);
`;
  const run = (later) => evaluate([
    { name: '20990101000000_weak.sql', sql: base },
    { name: '20990101000001_later.sql', sql: `-- Restore path: forward-only.\n${later}\n` },
  ], { preexisting: null, ceiling: 0, entries: [] }).findings.filter((f) => f.reason === 'RLS_WEAKENED');
  const cases = [
    ['dropping the restrictive tenant policy and leaving the permissive read open', 1,
      'DROP POLICY fixture_weak_tenant ON public.fixture_weak;'],
    ['dropping it and re-creating it later in the same file', 0,
      `DROP POLICY fixture_weak_tenant ON public.fixture_weak;
CREATE POLICY fixture_weak_tenant ON public.fixture_weak AS RESTRICTIVE FOR SELECT TO authenticated
  USING (tenant_id = (SELECT public.get_user_tenant_id()));`],
    ['replacing it with a restrictive deny-all (stricter)', 0,
      `DROP POLICY fixture_weak_tenant ON public.fixture_weak;
CREATE POLICY fixture_weak_deny ON public.fixture_weak AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);`],
    ['replacing it with a different, wider restrictive policy', 1,
      `DROP POLICY fixture_weak_tenant ON public.fixture_weak;
CREATE POLICY fixture_weak_tenant2 ON public.fixture_weak AS RESTRICTIVE FOR SELECT TO authenticated USING (true);`],
    ['dropping it and the only permissive read (no admitting policy left)', 0,
      `DROP POLICY fixture_weak_tenant ON public.fixture_weak;
DROP POLICY fixture_weak_read ON public.fixture_weak;`],
    ['dropping it with every client grant revoked', 0,
      `REVOKE ALL ON public.fixture_weak FROM PUBLIC, anon, authenticated;
DROP POLICY fixture_weak_tenant ON public.fixture_weak;
DROP POLICY fixture_weak_deny_insert ON public.fixture_weak;`],
    ['dropping it with grants revoked but one client privilege kept', 1,
      `REVOKE INSERT ON public.fixture_weak FROM authenticated;
DROP POLICY fixture_weak_tenant ON public.fixture_weak;`],
    ['dropping the deny-only insert policy with authenticated revoked but anon re-granted and admitted', 1,
      `REVOKE ALL ON public.fixture_weak FROM authenticated;
GRANT INSERT ON public.fixture_weak TO anon;
CREATE POLICY fixture_weak_anon_insert ON public.fixture_weak FOR INSERT TO anon WITH CHECK (true);
DROP POLICY fixture_weak_deny_insert ON public.fixture_weak;`],
    ['dropping the deny-only insert policy while INSERT stays granted and a permissive insert admits rows', 1,
      `CREATE POLICY fixture_weak_insert ON public.fixture_weak FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY fixture_weak_deny_insert ON public.fixture_weak;`],
    ['ALTER POLICY widening the restrictive policy', 1,
      'ALTER POLICY fixture_weak_tenant ON public.fixture_weak USING (true);'],
    ['DISABLE ROW LEVEL SECURITY left off', 1,
      'ALTER TABLE public.fixture_weak DISABLE ROW LEVEL SECURITY;'],
    ['DISABLE then ENABLE in the same file', 0,
      `ALTER TABLE public.fixture_weak DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.fixture_weak ENABLE ROW LEVEL SECURITY;`],
    ['NO FORCE ROW LEVEL SECURITY', 1,
      'ALTER TABLE public.fixture_weak NO FORCE ROW LEVEL SECURITY;'],
    ['dropping the table outright', 0,
      'DROP TABLE public.fixture_weak;'],
  ];
  for (const [label, want, later] of cases) {
    const got = run(later);
    if ((got.length > 0) !== (want > 0)) {
      failures.push(`RLS weakened: ${label} must be ${want ? 'RLS_WEAKENED' : 'no finding'} (got [${got.map((f) => f.detail).join('; ')}])`);
    }
  }
  return failures;
}

/** The sealed-ish fixture table both CTO-decision selftests start from: anon revoked, authenticated SELECT + INSERT. */
const EXPOSURE_BASE = `-- Restore path: additive.
CREATE TABLE public.fixture_weak (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
CREATE INDEX idx_fixture_weak_tenant ON public.fixture_weak (tenant_id);
ALTER TABLE public.fixture_weak ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fixture_weak FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.fixture_weak TO authenticated;
CREATE POLICY fixture_weak_read ON public.fixture_weak FOR SELECT TO authenticated USING (id IS NOT NULL);
CREATE POLICY fixture_weak_tenant ON public.fixture_weak AS RESTRICTIVE FOR SELECT TO authenticated
  USING (tenant_id = (SELECT public.get_user_tenant_id()));
CREATE POLICY fixture_weak_deny_insert ON public.fixture_weak FOR INSERT TO anon, authenticated WITH CHECK (false);
`;
const runLater = (later) => evaluate([
  { name: '20990101000000_weak.sql', sql: EXPOSURE_BASE },
  { name: '20990101000001_later.sql', sql: `-- Restore path: forward-only.\n${later}\n` },
], { preexisting: null, ceiling: 0, entries: [] });
const findingKeys = (r) => [...new Set(r.findings.map((f) => `${f.table}:${f.reason}`))].sort().join(',');

/**
 * CTO decision (a): reviewed-class DDL in a function, procedure or DO body is reviewed as if it were top-level
 * in that file; a body that EXECUTEs a string holding that DDL is DYNAMIC_DDL. A body that only reads, raises
 * or runs non-DDL dynamic SQL is not a finding.
 */
export function routineBodySelftest() {
  const failures = [];
  const fn = (body, kind = 'FUNCTION public.fixture_fn() RETURNS void') => `CREATE OR REPLACE ${kind} LANGUAGE plpgsql AS $fn$\nBEGIN\n  ${body}\nEND\n$fn$;`;
  const cases = [
    ['a function body disabling RLS on an earlier table', fn('ALTER TABLE public.fixture_weak DISABLE ROW LEVEL SECURITY;'), 'fixture_weak:RLS_DISABLED,fixture_weak:RLS_WEAKENED'],
    ['a function body granting an earlier table to anon', fn('GRANT SELECT ON public.fixture_weak TO anon;'), 'fixture_weak:RLS_WEAKENED'],
    ['a procedure body adding a wider permissive policy', fn('CREATE POLICY fixture_weak_all ON public.fixture_weak FOR SELECT TO authenticated USING (true);', 'PROCEDURE public.fixture_proc()'), 'fixture_weak:RLS_WEAKENED'],
    ['a function body dropping the restrictive policy (inside IF)', fn("IF true THEN DROP POLICY fixture_weak_tenant ON public.fixture_weak; END IF;"), 'fixture_weak:RLS_WEAKENED'],
    ['a function body creating a table without RLS', fn('CREATE TABLE public.fixture_hidden (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);'),
      'fixture_hidden:INDEX_MISSING,fixture_hidden:POLICY_MISSING,fixture_hidden:RLS_DISABLED'],
    ['a function body building DDL for EXECUTE', fn("EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', 'fixture_weak');"), '*:DYNAMIC_DDL'],
    ['a function body EXECUTEing a GRANT string', fn("EXECUTE 'GRANT ALL ON public.fixture_weak TO anon';"), '*:DYNAMIC_DDL'],
    ['a single-quoted SQL function body granting', "CREATE FUNCTION public.fixture_q() RETURNS void LANGUAGE sql AS 'GRANT UPDATE ON public.fixture_weak TO authenticated';", 'fixture_weak:RLS_WEAKENED'],
    ['look-alike: a function body that only reads', fn('PERFORM count(*) FROM public.fixture_weak WHERE tenant_id IS NOT NULL;'), ''],
    ['look-alike: a body raising text that names DDL', fn("RAISE EXCEPTION 'GRANT, CREATE POLICY and DISABLE ROW LEVEL SECURITY are refused';"), ''],
    ['look-alike: a body running non-DDL dynamic SQL', fn("EXECUTE format('SELECT count(*) FROM public.%I', 'fixture_weak');"), ''],
    ['look-alike: a body granting only to service_role', fn('GRANT SELECT ON public.fixture_weak TO service_role;'), ''],
    ['look-alike: a body enabling RLS and revoking (narrowing)', fn('ALTER TABLE public.fixture_weak ENABLE ROW LEVEL SECURITY; REVOKE INSERT ON public.fixture_weak FROM authenticated;'), ''],
  ];
  for (const [label, later, want] of cases) {
    const got = findingKeys(runLater(later));
    if (got !== want) failures.push(`routine body: ${label} must be [${want}] (got [${got}])`);
  }
  return failures;
}

/**
 * CTO decision (b): on a table that existed before a reviewed file, a new client GRANT or a new or wider
 * permissive policy for a client role holding a privilege is RLS_WEAKENED unless the file declares the
 * exposure change; narrowing is never a finding.
 */
export function exposureSelftest() {
  const failures = [];
  const cases = [
    ['GRANT SELECT to anon', 'GRANT SELECT ON public.fixture_weak TO anon;', 1],
    ['GRANT UPDATE to authenticated', 'GRANT UPDATE ON public.fixture_weak TO authenticated;', 1],
    ['GRANT SELECT to PUBLIC', 'GRANT SELECT ON TABLE public.fixture_weak TO PUBLIC;', 1],
    ['GRANT ALL ON ALL TABLES IN SCHEMA public to anon', 'GRANT ALL ON ALL TABLES IN SCHEMA public TO anon;', 1],
    ['a new permissive policy admitting more rows', 'CREATE POLICY fixture_weak_all ON public.fixture_weak FOR SELECT TO authenticated USING (true);', 1],
    ['a new permissive policy TO public (default roles)', 'CREATE POLICY fixture_weak_pub ON public.fixture_weak FOR SELECT USING (tenant_id IS NOT NULL);', 1],
    ['the read policy replaced by a wider one', 'DROP POLICY fixture_weak_read ON public.fixture_weak;\nCREATE POLICY fixture_weak_read ON public.fixture_weak FOR SELECT TO authenticated USING (true);', 1],
    ['ALTER POLICY widening a permissive policy', 'ALTER POLICY fixture_weak_read ON public.fixture_weak USING (true);', 1],
    ['the deny-only insert policy replaced by an admitting one', 'DROP POLICY fixture_weak_deny_insert ON public.fixture_weak;\nCREATE POLICY fixture_weak_insert ON public.fixture_weak FOR INSERT TO authenticated WITH CHECK (true);', 1],
    ['look-alike: GRANT to service_role', 'GRANT ALL ON public.fixture_weak TO service_role;', 0],
    ['look-alike: re-granting a privilege already held', 'GRANT SELECT ON public.fixture_weak TO authenticated;', 0],
    ['look-alike: a restrictive policy', 'CREATE POLICY fixture_weak_more ON public.fixture_weak AS RESTRICTIVE FOR SELECT TO authenticated USING (true);', 0],
    ['look-alike: a policy replaced by an equal one', 'DROP POLICY fixture_weak_read ON public.fixture_weak;\nCREATE POLICY fixture_weak_read ON public.fixture_weak FOR SELECT TO authenticated USING (id IS NOT NULL);', 0],
    ['look-alike: a policy replaced by a narrower one', 'DROP POLICY fixture_weak_read ON public.fixture_weak;\nCREATE POLICY fixture_weak_read ON public.fixture_weak FOR SELECT TO authenticated USING ((id IS NOT NULL) AND (tenant_id IS NOT NULL));', 0],
    ['look-alike: ALTER POLICY narrowing', 'ALTER POLICY fixture_weak_read ON public.fixture_weak USING (false);', 0],
    ['look-alike: a permissive deny-only policy', 'CREATE POLICY fixture_weak_deny ON public.fixture_weak FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);', 0],
    ['look-alike: a permissive policy for anon, which holds no privilege', 'CREATE POLICY fixture_weak_anon ON public.fixture_weak FOR SELECT TO anon USING (true);', 0],
    ['look-alike: REVOKE (narrowing)', 'REVOKE ALL ON public.fixture_weak FROM authenticated;', 0],
  ];
  for (const [label, later, want] of cases) {
    const got = runLater(later).findings.filter((f) => f.reason === 'RLS_WEAKENED');
    if ((got.length > 0) !== (want > 0)) {
      failures.push(`exposure: ${label} must be ${want ? 'RLS_WEAKENED' : 'no finding'} (got [${got.map((f) => f.detail).join('; ')}])`);
    }
  }
  const why = 'the fixture read model is published to anonymous visitors by product decision X';
  const declared = runLater(`-- exposure change: fixture_weak: ${why}; reviewer: fixture reviewer\nGRANT SELECT ON public.fixture_weak TO anon;`);
  if (declared.findings.length || declared.problems.length || declared.declaredExposures.length !== 1) {
    failures.push(`exposure: a declared exposure change must be accepted (findings ${declared.findings.length}, problems ${declared.problems.join('; ')})`);
  }
  const otherTable = runLater(`-- exposure change: fixture_other: ${why}; reviewer: fixture reviewer\nGRANT SELECT ON public.fixture_weak TO anon;`);
  if (!otherTable.findings.some((f) => f.reason === 'RLS_WEAKENED') || !otherTable.problems.some((p) => p.includes('stale exposure change declaration for fixture_other'))) {
    failures.push('exposure: a declaration for another table must accept nothing and be stale');
  }
  const short = runLater('-- exposure change: fixture_weak: wanted; reviewer: fixture reviewer\nGRANT SELECT ON public.fixture_weak TO anon;');
  if (!short.findings.some((f) => f.reason === 'RLS_WEAKENED') || !short.problems.some((p) => p.includes('needs a why'))) {
    failures.push('exposure: a declaration with a short why or no reviewer must accept nothing');
  }
  const unused = runLater(`-- exposure change: fixture_weak: ${why}; reviewer: fixture reviewer\nREVOKE INSERT ON public.fixture_weak FROM authenticated;`);
  if (!unused.problems.some((p) => p.includes('stale exposure change declaration for fixture_weak'))) {
    failures.push('exposure: a declaration on a file that only narrows must be stale');
  }
  const restrictiveDropOnly = runLater(`-- exposure change: fixture_weak: ${why}; reviewer: fixture reviewer\nDROP POLICY fixture_weak_tenant ON public.fixture_weak;`);
  if (!restrictiveDropOnly.findings.some((f) => f.reason === 'RLS_WEAKENED')) {
    failures.push('exposure: the declaration must not accept a dropped restrictive policy (only a wider exposure)');
  }
  return failures;
}

/** REVIEWED_DYNAMIC_BLOCK cases: only a pinned entry whose file name AND content hash match accepts the finding. */
export function reviewedDynamicBlockSelftest() {
  const failures = [];
  const check = (label, ok) => { if (!ok) failures.push(`reviewed dynamic block: ${label}`); };
  const file = {
    name: '20990101000000_role.sql',
    sql: "-- Restore path: the owner removes the role.\nDO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'r') THEN CREATE ROLE r NOLOGIN; END IF; END $$;\n",
  };
  const why = 'Creates the NOLOGIN role r when absent; CREATE ROLE has no IF NOT EXISTS form and a role is cluster-wide.';
  const entry = { kind: 'REVIEWED_DYNAMIC_BLOCK', file: file.name, sha256: contentSha256(file), why, reviewer: 'fixture reviewer' };
  const run = (registry, pin, files = [file]) => {
    const r = evaluate(files, {
      preexisting: null, ceiling: 0, entries: [], reviewedDynamicBlocks: pin, historyClassification: historyClassificationPin(registry),
    }, { historyRegistry: registry });
    return { dynamic: r.findings.filter((f) => f.reason === 'DYNAMIC_DDL').length, accepted: r.reviewedBlocks.length, problems: r.problems };
  };
  const registry = { entries: [], dynamicBlocks: [entry] };
  const pin = reviewedDynamicBlocksPin(registry);
  check('without an entry the block is DYNAMIC_DDL', run(null, undefined).dynamic === 1);
  const ok = run(registry, pin);
  check('a pinned entry with matching name and hash accepts it', ok.dynamic === 0 && ok.accepted === 1 && ok.problems.length === 0);
  const edited = run(registry, pin, [{ ...file, sql: `${file.sql}-- one more comment\n` }]);
  check('any edit to the file reopens it', edited.dynamic === 1 && edited.accepted === 0
    && edited.problems.some((p) => p.includes('reviewed dynamic block no longer matches the file')));
  const renamed = run(registry, pin, [{ ...file, name: '20990101000001_role.sql' }]);
  check('the same bytes under another name are not accepted, and the entry is stale', renamed.dynamic === 1
    && renamed.problems.some((p) => p.startsWith(`stale REVIEWED_DYNAMIC_BLOCK entry ${file.name}`)));
  check('an unpinned list accepts nothing', run(registry, undefined).dynamic === 1);
  const reworded = { entries: [], dynamicBlocks: [{ ...entry, why: `${why} ` }] };
  check('an entry edited without a re-pin accepts nothing', run(reworded, pin).dynamic === 1);
  for (const [label, bad] of [
    ['a short why', { ...entry, why: 'role block' }],
    ['another kind', { ...entry, kind: 'STATE' }],
    ['no reviewer', { ...entry, reviewer: '' }],
    ['a bad hash', { ...entry, sha256: 'abc' }],
    ['an extra field', { ...entry, waiver: true }],
  ]) {
    const reg = { entries: [], dynamicBlocks: [bad] };
    check(`${label} accepts nothing`, run(reg, reviewedDynamicBlocksPin(reg)).dynamic === 1);
  }
  const clean = { name: file.name, sql: '-- Restore path: additive.\nDO $$ BEGIN PERFORM 1; END $$;\n' };
  const cleanReg = { entries: [], dynamicBlocks: [{ ...entry, sha256: contentSha256(clean) }] };
  check('an entry for a file with no DYNAMIC_DDL finding is stale',
    run(cleanReg, reviewedDynamicBlocksPin(cleanReg), [clean]).problems.some((p) => p.startsWith('stale REVIEWED_DYNAMIC_BLOCK entry')));
  return failures;
}

/**
 * DYNAMIC_DDL cases: every DYNAMIC_FORBIDDEN keyword in a DO body (or a top-level EXECUTE, or DDL hidden in a
 * string passed to EXECUTE) is flagged; assertion-only and guarded ADD bodies are not.
 */
export function dynamicDdlSelftest() {
  const failures = [];
  const table = `-- Restore path: additive.
CREATE TABLE public.fixture_dyn (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
CREATE INDEX idx_fixture_dyn_tenant ON public.fixture_dyn (tenant_id);
ALTER TABLE public.fixture_dyn ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_dyn_deny ON public.fixture_dyn FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
`;
  const run = (block) => evaluate([{ name: '20990101000000_dyn.sql', sql: `${table}${block}\n` }],
    { preexisting: null, ceiling: 0, entries: [] }).findings.map((f) => `${f.table}:${f.reason}`).sort().join(',');
  const wrap = (body) => `DO $$\nBEGIN\n  ${body}\nEND\n$$;`;
  const flagged = [
    ['EXECUTE', wrap("EXECUTE 'SELECT 1';")],
    ['DDL hidden in a string passed to EXECUTE', wrap("EXECUTE 'CREATE TABLE public.hidden (id uuid)';")],
    ['DDL built by format() for EXECUTE', wrap("EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', 'fixture_dyn');")],
    ['top-level EXECUTE', 'EXECUTE fixture_prepared_plan;'],
    ['CREATE TABLE', wrap('CREATE TABLE public.dyn_made (id uuid);'), 'dyn_made:POLICY_MISSING,dyn_made:RLS_DISABLED,dyn_made:SCOPE_INVALID'],
    ['CREATE UNLOGGED TABLE', wrap('CREATE UNLOGGED TABLE IF NOT EXISTS public.dyn_made (id uuid);'), 'dyn_made:POLICY_MISSING,dyn_made:RLS_DISABLED,dyn_made:SCOPE_INVALID'],
    ['ENABLE ROW LEVEL SECURITY', wrap('ALTER TABLE public.fixture_dyn ENABLE ROW LEVEL SECURITY;')],
    ['DISABLE ROW LEVEL SECURITY', wrap('ALTER TABLE public.fixture_dyn DISABLE ROW LEVEL SECURITY;'), 'fixture_dyn:RLS_DISABLED,fixture_dyn:RLS_WEAKENED'],
    ['FORCE ROW LEVEL SECURITY', wrap('ALTER TABLE public.fixture_dyn FORCE ROW LEVEL SECURITY;')],
    ['NO FORCE ROW LEVEL SECURITY', wrap('ALTER TABLE public.fixture_dyn NO FORCE ROW LEVEL SECURITY;'), 'fixture_dyn:RLS_WEAKENED'],
    ['CREATE POLICY', wrap('CREATE POLICY p ON public.fixture_dyn FOR SELECT USING (true);')],
    ['ALTER POLICY', wrap('ALTER POLICY fixture_dyn_deny ON public.fixture_dyn USING (true);'), 'fixture_dyn:RLS_WEAKENED'],
    ['DROP POLICY', wrap('DROP POLICY fixture_dyn_deny ON public.fixture_dyn;'), 'fixture_dyn:POLICY_MISSING'],
    ['GRANT', wrap('GRANT SELECT ON public.fixture_dyn TO anon;')],
    ['REVOKE', wrap('REVOKE ALL ON public.fixture_dyn FROM service_role;')],
    ['CREATE ROLE', wrap("IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'r') THEN CREATE ROLE r NOLOGIN; END IF;")],
    ['ALTER ROLE', wrap('ALTER ROLE r BYPASSRLS;')],
    ['DROP ROLE', wrap('DROP ROLE IF EXISTS r;')],
    ['DROP TABLE', wrap('DROP TABLE IF EXISTS public.fixture_dyn;')],
    ['ALTER TABLE ... RENAME TO', wrap('ALTER TABLE public.fixture_dyn RENAME TO fixture_dyn_old;')],
    ['ALTER TABLE ... RENAME COLUMN', wrap('ALTER TABLE public.fixture_dyn RENAME COLUMN tenant_id TO t;')],
    ['CREATE TRIGGER', wrap('CREATE TRIGGER t BEFORE UPDATE ON public.fixture_dyn FOR EACH ROW EXECUTE FUNCTION public.f();')],
    ['DROP TRIGGER', wrap('DROP TRIGGER IF EXISTS t ON public.fixture_dyn;')],
    ['CREATE FUNCTION', wrap('CREATE FUNCTION public.f() RETURNS int LANGUAGE sql AS $f$ SELECT 1 $f$;')],
    ['CREATE OR REPLACE FUNCTION', wrap('CREATE OR REPLACE FUNCTION public.f() RETURNS int LANGUAGE sql AS $f$ SELECT 1 $f$;')],
    ['SET ROLE', wrap('SET ROLE service_role;')],
    ['SET LOCAL ROLE', wrap('SET LOCAL ROLE service_role;')],
    ['SET SESSION AUTHORIZATION', wrap('SET SESSION AUTHORIZATION postgres;')],
    ['SECURITY DEFINER', wrap('ALTER FUNCTION public.f() SECURITY DEFINER;')],
    ['a single-quoted DO body', "DO 'BEGIN CREATE TABLE public.q (id uuid); END';", 'q:POLICY_MISSING,q:RLS_DISABLED,q:SCOPE_INVALID'],
    ['an unreadable DO body', 'DO $$ BEGIN PERFORM 1;'],
  ];
  // CTO decision (a): a flagged body's reviewed-class statements are also replayed as if top-level, so the
  // finding is DYNAMIC_DDL plus exactly what those statements would yield at top level.
  for (const [label, block, alsoTopLevel] of flagged) {
    const want = ['*:DYNAMIC_DDL', ...(alsoTopLevel ? alsoTopLevel.split(',') : [])].sort().join(',');
    if (run(block) !== want) failures.push(`dynamic DDL: ${label} must be [${want}] (got [${run(block)}])`);
  }
  const allowed = [
    ['RAISE naming forbidden words', wrap("RAISE EXCEPTION 'CREATE TABLE, GRANT and DROP POLICY are refused';")],
    ['an assertion', wrap("IF EXISTS (SELECT 1 FROM public.fixture_dyn WHERE tenant_id IS NULL) THEN RAISE EXCEPTION 'x'; END IF;")],
    ['PERFORM', wrap('PERFORM pg_sleep(0);')],
    ['SELECT ... INTO', `DO $$\nDECLARE n bigint;\nBEGIN\n  SELECT count(*) INTO n FROM public.fixture_dyn;\nEND\n$$;`],
    ['a comment naming DDL', wrap('-- DROP TABLE public.fixture_dyn; GRANT ALL ON public.fixture_dyn TO anon;\n  PERFORM 1;')],
    ['guarded ADD CONSTRAINT', wrap("IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'k') THEN ALTER TABLE public.fixture_dyn ADD CONSTRAINT k UNIQUE (tenant_id, id); END IF;")],
    ['guarded ADD COLUMN', wrap("IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE column_name = 'note') THEN ALTER TABLE public.fixture_dyn ADD COLUMN note text; END IF;")],
  ];
  for (const [label, block] of allowed) {
    if (run(block) !== '') failures.push(`dynamic DDL: ${label} must not be a finding (got [${run(block)}])`);
  }
  const dropped = run(wrap('ALTER TABLE public.fixture_dyn DROP COLUMN tenant_id;'));
  if (dropped !== 'fixture_dyn:SCOPE_INVALID') failures.push(`dynamic DDL: a DROP COLUMN in a DO body is replayed (got [${dropped}])`);
  return failures;
}

/** Pinned digest of the selftest population below; a change to the digest algorithm fails the selftest. */
export const SELFTEST_POPULATION_DIGEST = 'a3c5df8cebeecba5879073ee7dee1a0c82fb4c56d90a892f77f167c40c0236e3';

/** Population cases: identity is name AND content; no timestamp decides. */
export function populationSelftest() {
  const failures = [];
  const old = { name: '20200101000000_old.sql', sql: 'CREATE TABLE public.legacy_thing (id uuid PRIMARY KEY);\n' };
  const pin = populationOf([old]);
  const baseline = { preexisting: pin, ceiling: 0, entries: [], historyDebtCeiling: 0 };
  const check = (label, ok) => { if (!ok) failures.push(`population: ${label}`); };
  const base = evaluate([old], baseline);
  check('the pinned file is pre-existing and not reviewed', base.problems.length === 0 && !base.reviewed.includes('legacy_thing'));
  const backdated = { name: '19990101000000_sneaky.sql', sql: 'CREATE TABLE public.sneaky (id uuid PRIMARY KEY);' };
  const a = evaluate([backdated, old], baseline);
  check('(a) a back-dated new migration is reviewed', a.reviewed.includes('sneaky') && a.findings.some((f) => f.table === 'sneaky')
    && !a.reviewed.includes('legacy_thing'));
  const renamed = { ...old, name: '20200101000001_old_renamed.sql' };
  const b = evaluate([renamed], baseline);
  check('(b) a renamed pre-existing file is reviewed and its old name fails the pin', b.reviewed.includes('legacy_thing')
    && b.problems.some((p) => p.startsWith(`pre-existing migration ${old.name} is missing`)));
  const listed = evaluate([renamed], { ...baseline, preexisting: populationOf([renamed]) });
  check('(b) a renamed file listed under its new name is pre-existing', listed.problems.length === 0 && !listed.reviewed.includes('legacy_thing'));
  const changed = { ...old, sql: old.sql.replace('uuid', 'uuiD') };
  const c = evaluate([changed], baseline);
  check('(c) a one-byte change to a pre-existing file fails the pin and is reviewed', c.reviewed.includes('legacy_thing')
    && c.problems.some((p) => p.startsWith(`pre-existing migration ${old.name} changed content`)));
  const two = [{ name: '20200101000002_b.sql', sha256: 'b'.repeat(64) }, { name: '20200101000001_a.sql', sha256: 'a'.repeat(64) }];
  const d = populationDigest(two);
  check('(d) the population digest is order-independent', d === populationDigest([...two].reverse()));
  check(`(d) the population digest is stable (got ${d})`, d === SELFTEST_POPULATION_DIGEST);
  check('(d) the digest binds content', d !== populationDigest([two[0], { ...two[1], sha256: 'c'.repeat(64) }]));
  const tampered = evaluate([old], { ...baseline, preexisting: { ...pin, files: [{ ...pin.files[0], sha256: 'f'.repeat(64) }] } });
  check('a list edited without its digest fails and reviews everything', tampered.reviewed.includes('legacy_thing')
    && tampered.problems.some((p) => p.startsWith('pre-existing population list does not match its pin')));
  const cutoff = evaluate([old], { ...baseline, reviewFrom: '20261110184417' });
  check('a timestamp cutoff is refused', cutoff.problems.some((p) => p.startsWith('baseline.reviewFrom is retired')));
  for (const ceiling of [undefined, null, -1, 1.5, '43']) {
    const r = evaluate([old], { ...baseline, historyDebtCeiling: ceiling });
    check(`a ${JSON.stringify(ceiling ?? null)} historyDebtCeiling fails`, r.problems.some((p) => p.startsWith('baseline.historyDebtCeiling must pin')));
  }
  return failures;
}

/** STATE registry cases: only a pinned, cited, non-stale entry takes a pattern match out of history. */
export function historyClassificationSelftest() {
  const failures = [];
  const check = (label, ok) => { if (!ok) failures.push(`history classification: ${label}`); };
  const table = (name) => `-- Restore path: additive.
CREATE TABLE public.${name} (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL);
CREATE INDEX idx_${name}_scope ON public.${name} (tenant_id, organization_id);
ALTER TABLE public.${name} ENABLE ROW LEVEL SECURITY;
CREATE POLICY ${name}_deny ON public.${name} FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);\n`;
  const files = [{ name: '20990101000000_state.sql', sql: table('fixture_webhook_subscriptions') + table('fixture_payment_holds') }];
  const why = 'Subscription configuration that compare-and-set edits update by design.';
  const entry = { table: 'fixture_webhook_subscriptions', class: 'STATE', spec: 'features/feature-76-provider-webhook-delivery.md:215', why };
  const registry = { entries: [entry] };
  const run = (reg, pin, more = []) => {
    const r = evaluate([...files, ...more], { preexisting: null, ceiling: 0, entries: [], historyClassification: pin }, { historyRegistry: reg });
    return { history: r.findings.filter((f) => f.reason === 'HISTORY_NOT_APPEND_ONLY').map((f) => f.table).sort(), problems: r.problems };
  };
  const none = run(null, undefined);
  check('an unregistered pattern-matching table is HISTORY_NOT_APPEND_ONLY',
    JSON.stringify(none.history) === JSON.stringify(['fixture_payment_holds', 'fixture_webhook_subscriptions']));
  const pin = historyClassificationPin(registry);
  const ok = run(registry, pin);
  check('a pinned registry entry is not history; the unregistered table still is',
    JSON.stringify(ok.history) === JSON.stringify(['fixture_payment_holds']) && !ok.problems.some((p) => /STATE registry/.test(p)));
  const edited = run({ entries: [entry, { ...entry, table: 'fixture_payment_holds' }] }, pin);
  check('a registry edit without a pin update classifies nothing', edited.history.length === 2
    && edited.problems.some((p) => p.startsWith('STATE registry does not match its pin')));
  const unpinned = run(registry, undefined);
  check('an unpinned registry classifies nothing', unpinned.history.length === 2
    && unpinned.problems.some((p) => p.startsWith('STATE registry is not pinned')));
  for (const [label, bad] of [
    ['a short why', { ...entry, why: 'mutable' }],
    ['an entry without a specification citation', { ...entry, spec: 'trust me' }],
    ['a class other than STATE', { ...entry, class: 'HISTORY' }],
    ['an entry with an extra field', { ...entry, waiver: true }],
  ]) {
    const reg = { entries: [bad] };
    check(`${label} classifies nothing`, run(reg, historyClassificationPin(reg)).history.length === 2);
  }
  const guard = `CREATE FUNCTION public.fx_guard() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'x'; END $$;
CREATE TRIGGER fixture_guarded_receipts_append_only BEFORE UPDATE OR DELETE ON public.fixture_guarded_receipts
  FOR EACH ROW EXECUTE FUNCTION public.fx_guard();
CREATE TRIGGER fixture_guarded_receipts_no_truncate BEFORE TRUNCATE ON public.fixture_guarded_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.fx_guard();\n`;
  const staleCases = [
    ['fixture_absent_receipts', [], 'no such table'],
    ['fixture_bookmarks', [{ name: '20990101000001_plain.sql', sql: table('fixture_bookmarks') }], 'matches no history pattern'],
    ['fixture_guarded_receipts', [{ name: '20990101000002_guarded.sql', sql: table('fixture_guarded_receipts') + guard }], 'already append-only'],
  ];
  for (const [name, more, fragment] of staleCases) {
    const reg = { entries: [entry, { ...entry, table: name }] };
    const r = run(reg, historyClassificationPin(reg), more);
    check(`a stale entry (${fragment}) fails`, r.problems.some((p) => p.startsWith(`stale STATE registry entry ${name}: `) && p.includes(fragment)));
  }
  const declaredNone = { name: '20990101000003_declared.sql', sql: '-- history: fixture_webhook_subscriptions=none\n' };
  const d = run(registry, pin, [declaredNone]);
  check('`-- history: x=none` cannot declare a table not history, and outranks the registry',
    d.history.includes('fixture_webhook_subscriptions')
    && d.problems.some((p) => p.startsWith('stale STATE registry entry fixture_webhook_subscriptions: history by declaration')));
  check('`-- history: x=none` alone keeps the table history',
    run(null, undefined, [declaredNone]).history.includes('fixture_webhook_subscriptions'));
  return failures;
}

// ------------------------------------------------- population source

/** The commit whose migrations (minus feature 14's own, named 20261110184417_... at that commit) are the pre-existing population. */
export const POPULATION_SOURCE_COMMIT = '68076acae8';
export const FEATURE_14_MIGRATION = '20261110184417_14_domain_persistence.sql';

const git = (root, args, input) => spawnSync('git', ['-C', root, ...args], { input, maxBuffer: 1 << 30, encoding: input ? undefined : 'utf8' });

/**
 * Bind baseline.preexisting.files to git: the listed {name, sha256} set must equal the top-level migration
 * files of POPULATION_SOURCE_COMMIT minus FEATURE_14_MIGRATION, with the same blob contents, so a pull request
 * cannot add a 265th "pre-existing" pair and re-pin its count and digest in the same file. Fails closed when
 * the commit cannot be read, except in a shallow clone (the CI checkouts are depth 1), where the population
 * count, digest and history debt ceiling are bound instead by constants in scripts/shrink-only-ratchet.test.mjs
 * (a run_proof of .github/workflows/gate-integrity.yml). Returns { problems, notes, verified }.
 */
export function verifyPopulationSource(baseline, root = REPO_ROOT) {
  const problems = [];
  const notes = [];
  const fail = (why) => ({ problems: [`population source: ${why}; the pre-existing population cannot be verified against ${POPULATION_SOURCE_COMMIT} (fail closed)`], notes, verified: false });
  if (!baseline.preexisting) return { problems, notes, verified: false };
  const inside = git(root, ['rev-parse', '--is-inside-work-tree']);
  if (inside.status !== 0 || inside.stdout.trim() !== 'true') return fail('no git work tree');
  const commit = git(root, ['cat-file', '-e', `${POPULATION_SOURCE_COMMIT}^{commit}`]);
  if (commit.status !== 0) {
    const shallow = git(root, ['rev-parse', '--is-shallow-repository']);
    if (shallow.status === 0 && shallow.stdout.trim() === 'true') {
      notes.push(`population source ${POPULATION_SOURCE_COMMIT} is not in this shallow clone; count, digest and history debt ceiling ` +
        'are bound by scripts/shrink-only-ratchet.test.mjs (gate-integrity)');
      return { problems, notes, verified: false };
    }
    return fail(`commit ${POPULATION_SOURCE_COMMIT} cannot be read`);
  }
  const tree = git(root, ['ls-tree', '-r', POPULATION_SOURCE_COMMIT, '--', MIGRATIONS_DIR]);
  if (tree.status !== 0) return fail(`git ls-tree ${POPULATION_SOURCE_COMMIT} failed`);
  const blobs = tree.stdout.split('\n').filter(Boolean).map((line) => {
    const [meta, path] = line.split('\t');
    return { blob: meta.split(' ')[2], path };
  }).filter((b) => b.path.startsWith(`${MIGRATIONS_DIR}/`) && !b.path.slice(MIGRATIONS_DIR.length + 1).includes('/'))
    .map((b) => ({ ...b, name: b.path.slice(MIGRATIONS_DIR.length + 1) }))
    .filter((b) => MIGRATION_NAME.test(b.name) && b.name !== FEATURE_14_MIGRATION);
  const batch = git(root, ['cat-file', '--batch'], Buffer.from(blobs.map((b) => `${b.blob}\n`).join('')));
  if (batch.status !== 0) return fail('git cat-file --batch failed');
  const out = batch.stdout;
  const source = new Map();
  let at = 0;
  for (const b of blobs) {
    const nl = out.indexOf(10, at);
    const size = Number(out.subarray(at, nl).toString('utf8').split(' ')[2]);
    source.set(b.name, createHash('sha256').update(out.subarray(nl + 1, nl + 1 + size)).digest('hex'));
    at = nl + 1 + size + 1;
  }
  const listed = new Map((baseline.preexisting.files ?? []).map((p) => [p.name, p.sha256]));
  for (const [name, sha] of listed) {
    if (!source.has(name)) problems.push(`population source: ${name} is listed as pre-existing but is not a migration of ${POPULATION_SOURCE_COMMIT}`);
    else if (source.get(name) !== sha) problems.push(`population source: ${name} is listed with sha256 ${sha} but its ${POPULATION_SOURCE_COMMIT} blob has ${source.get(name)}`);
  }
  for (const name of source.keys()) {
    if (!listed.has(name)) problems.push(`population source: migration ${name} of ${POPULATION_SOURCE_COMMIT} is missing from baseline.preexisting.files`);
  }
  return { problems, notes, verified: problems.length === 0 };
}

function argValue(argv, flag) {
  const i = argv.indexOf(flag);
  return i >= 0 ? argv[i + 1] : undefined;
}

function main(argv = process.argv.slice(2)) {
  if (argv.includes('--selftest')) {
    const failures = selftest();
    if (failures.length) {
      console.error('FAIL: migration review selftest');
      for (const f of failures) console.error(`  ${f}`);
      process.exit(1);
    }
    console.log('PASS: migration review selftest (every fixture yields exactly its named reasons; population is name and content)');
    return;
  }
  if (argv.includes('--print-history-classification-pin')) {
    console.log(JSON.stringify(historyClassificationPin(loadHistoryRegistry()), null, 2));
    return;
  }
  if (argv.includes('--print-reviewed-dynamic-blocks-pin')) {
    console.log(JSON.stringify(reviewedDynamicBlocksPin(loadHistoryRegistry()), null, 2));
    return;
  }
  const dir = resolve(argValue(argv, '--migrations-dir') ?? join(REPO_ROOT, MIGRATIONS_DIR));
  const files = readMigrationDir(dir);
  const reviewAll = argv.includes('--review-all');
  const baseline = reviewAll ? { preexisting: null, ceiling: 0, entries: [] } : loadBaseline();
  const controlPlaneAllowlist = loadJsonIfPresent(join(REPO_ROOT, CONTROL_PLANE_ALLOWLIST_FILE));
  const result = evaluate(files, baseline, reviewAll ? { controlPlaneAllowlist }
    : { historyRegistry: loadHistoryRegistry(), specExists, controlPlaneAllowlist });
  result.problems.push(...nonConformingMigrationNames(dir));
  if (argv.includes('--print-history-debt')) {
    console.log(JSON.stringify({ count: result.debt.length, debt: result.debt }, null, 2));
    return;
  }
  for (const d of result.debt) console.log(`  DEBT FR-015 ${d.table} (${d.class}, ${d.file}): history is not append-only or superseding`);
  if (!reviewAll) {
    const source = verifyPopulationSource(baseline);
    for (const n of source.notes) console.log(`  NOTE ${n}`);
    if (source.verified) console.log(`  population source: ${baseline.preexisting.files.length} pre-existing pairs equal the migrations of ${POPULATION_SOURCE_COMMIT}`);
    result.problems.push(...source.problems);
  }
  if (result.problems.length) {
    console.error('FAIL: migration review (FR-007 / FR-015)');
    for (const p of result.problems) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log(
    `PASS: migration review - ${result.reviewed.length} reviewed tables, ${result.accepted.length} baselined findings, ` +
      `${result.debt.length} named FR-015 history debt tables, ${result.stateTables.size} pinned STATE classifications, ` +
      `${result.reviewedBlocks.length} pinned reviewed dynamic blocks`,
  );
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main();
