#!/usr/bin/env node
/**
 * INV-TENANCY-010: every table a migration creates in schema `public` ends the
 * migration chain with Row-Level Security enabled and at least one policy, and
 * is either tenant-scoped (has a `tenant_id` column) or a member of the closed,
 * reasoned control-plane catalogue.
 *
 * The chain is replayed statement by statement in filename order, so a table
 * created in one migration may be covered by a later one, and a dropped or
 * renamed table follows the replay. Only statically visible DDL counts: a
 * `DO` block ($tag$ or single-quoted) is scanned for literal statements, with
 * `'a'||'b'` literal concatenation folded first. A dynamically built
 * `EXECUTE ... CREATE TABLE`, or a CREATE TABLE inside a function body, cannot
 * be replayed, so it is refused (fail closed). So is a dynamic (`format()`
 * placeholder or `||` built) or function-body DROP POLICY / DISABLE ROW LEVEL
 * SECURITY / ALTER POLICY / RENAME / SET SCHEMA / open CREATE POLICY: only the
 * files named in DYNAMIC_DDL_LEGACY (frozen history) may still contain one.
 * Policy predicates are evaluated as constant expressions (`true OR false`,
 * `NOT false`, `'1'='1'`, casts), and ALTER POLICY re-evaluates them.
 *
 * Existing violations live in scripts/migration-rls-baseline.json. The gate
 * has no write mode: entries can only be deleted by hand once fixed, a stale
 * entry fails the gate, and BASELINE_CEILING pins the count from above.
 *
 * Usage:
 *   node scripts/check-migration-rls.mjs
 *   node scripts/check-migration-rls.mjs --selftest
 *   node scripts/check-migration-rls.mjs --migrations-dir <scratch copy>
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIGRATIONS_DIR = 'supabase/migrations';
const ALLOWLIST_FILE = 'scripts/migration-rls-control-plane-allowlist.json';
const BASELINE_FILE = 'scripts/migration-rls-baseline.json';
// The control-plane catalogue is content-addressed like the legacy lists: a new tenant-less table cannot be exempted by adding
// an entry alone. Changing the catalogue means changing this size and hash in the same reviewed diff.
// 2026-11-18 op-rls: +44 reviewed closed-class entries (commercial_offers became tenant_id instead), sanitizer_policies class fixed, 10 stale entries removed (the
// Feature 39 release_* and Feature 80 tables are not in this chain; their lanes re-add them with their migrations).
// 2026-11-18 merge: +4 ADR-007 release_authority_* PLATFORM_CONTROL_PLANE entries (reviewed by the CTO with the release branch) -> 103.
// 2026-11-18 op-migfix: +10 PLATFORM_CONTROL_PLANE entries re-added with their real migrations (Feature 39 release_* x5 at
// 20261110124432, Feature 80 key/secret/evidence/exception x5 at 20261110124429; reasons from 59f980e30 / b31909893; release_profile_manifests reason names tenant_ids after review) -> 113.
// 2026-11-21 gate 62: +1 IDENTITY_CONTROL_PLANE entry auth_mfa_code_receipts (20261119210000_bff_mfa_session_binding.sql;
// keyed by auth user + factor, no tenant because platform operators have none; scope server-derived from
// backend/src/auth/web-ceremonies/ceremony-context.helper.ts:56) -> 114.
// 2026-11-22 ADR-007 AC-012: +1 PLATFORM_CONTROL_PLANE entry release_authority_boot_installations
// (20261122190000_release_authority_boot_installations.sql; keyed by server-derived deployment-target key,
// no tenant because a boot policy is installed per deployment target; service_role SELECT/INSERT only) -> 115 on its branch.
// Per-table evidence and the independent review: workers/stage3/rls-classification.md (owner workspace).
// 2026-11-22 ESE: +4 IDENTITY_CONTROL_PLANE entries system_email_{audit,budgets,effects,issuances}
// (20261122115103_system_identity_email.sql, 20261122163000_system_email_budgets.sql; pre-login identity mail, no tenant
// exists before selection; RLS on, anon/authenticated revoked, service_role least-privilege grants; scope server-derived
// from the persisted issuance in backend/src/communication/email/system-email/). Missed at #636/#638 merge -> 118.
// 2026-11-22 ADR-007 AC-012 (rebased on the ESE entries above): release_authority_boot_installations -> 119.
// 2026-11-22 ADR-007 D-CP-7/D-CP-8 (batch with AC-012): +2 PLATFORM_CONTROL_PLANE release_authority_key_revocations,
// release_authority_cohort_revisions (append-only, server-derived target scope, service_role only) -> 121.
// 2026-12-02 ADR-012 F18 (fix round, gate 62): +1 PLATFORM_CONTROL_PLANE entry native_session_custody_unscoped_events
// (20261202120000_native_session_custody_tenant_scope.sql; tenant-less custody events, no tenant_id, service_role only;
// the CONTROL_PLANE header class maps to PLATFORM_CONTROL_PLANE as for the other CONTROL_PLANE tables; NOT yet independently
// reviewed, see docs/architecture/proposals/NATIVE-CUSTODY-UNSCOPED-CONTRACT.md) -> 122.
// 2026-12-14 PR #911 (gate 62): +1 PLATFORM_CONTROL_PLANE entry control_plane_pending_elevations
// (20261213163000_control_plane_pending_elevations.sql; ADR-007 A4 sections 6-7 pending prerequisite elevation keyed by the
// tenant-less BFF session and its principal; deny-direct policy, anon/authenticated revoked, service_role only; scope
// server-derived in backend/src/release-authority/control-plane-pending-elevation.helper.ts; class assigned by the CTO as
// for control_plane_audit_facts, client-access denial proven by the G3.4 identity-platform whole-chain proof) -> 123.
// 2026-12-23 wiring wave a2: +2 GLOBAL_REFERENCE institution_schema_variant_{drafts,publications}
// (20261223224700_24_schema_variant_lifecycle.sql; unpublished proposals and publication record of the global
// variant catalogue, no tenant data, deny-direct, anon/authenticated revoked; class reviewed independently in
// docs/evidence/review-wave-a2-closed-classes-1739dcc14c.md) -> 125.
// 2026-12-23 wiring wave a2 repair: +1 PLATFORM_CONTROL_PLANE locale_policy_control_intents (same migration; after
// 358f7d1766 it holds platform-wide variant intents only, kept by a CHECK; same report, dated second look) -> 126.
// 2026-12-23: +2 PLATFORM_CONTROL_PLANE entries platform_operator_drafts and platform_operator_roster_marks
// (20261229203800_platform_operator_drafts.sql, 20261229203700_operator_roster_marks.sql; feature 30 FR-056, FR-062;
// no tenant_id, deny-direct, service_role SELECT/INSERT only, update, delete and truncate refused by triggers).
// Approval: supervisor ruling 2026-12-23, owner confirms before main (ledger BM-024, BM-166); review
// merge-receipts/verifier-integration-2-d1ca5a48ad.json, both entries SAFE; with wiring wave a2 -> 128.
// 2026-12-30 wave b: +4 PLATFORM_CONTROL_PLANE security_profile_version_{drafts,publications} and
// redirect_allowlist_version_{drafts,publications} (20261229225300, 20261229225400; feature 33 FR-031, FR-032);
// review merge-receipts/review-wave-b-tables-0f70f800a9.md -> 132.
// 2026-12-30: +3 PLATFORM_CONTROL_PLANE entries access_duty_platform_rule_approvals and _publications
// (20261230012600_access_duty_rule_versions.sql) and profile_cell_publications
// (20261230012800_08_profile_cell_lifecycle.sql); no tenant data, deny-direct, anon/authenticated revoked.
// Review merge-receipts/review-platform-tables-35d2598f5e.md, those three ENTRY OK; PROVISIONAL, owner
// confirms before main -> 131. The profile_cell_publications reason is the one in review-platform-tables-1230b.md.
// 2026-12-30: +4 PLATFORM_CONTROL_PLANE entries for the draft tables of the same two migrations
// (access_duty_platform_rule_drafts and _draft_pairs, profile_cell_drafts and _draft_cells), all four ENTRY OK in the
// second round of review-platform-tables-1230b.md with these reason texts; PROVISIONAL, owner confirms before main -> 135.
// Join of the two sides (wave b +4 on one, +7 on the other, no entry new or changed at the join): 128+4+7 -> 139.
// Join with the plan screens (+1, plan_entitlement_drafts, feature 36 J091; review
// merge-receipts/review-platform-tables-1231.md, provisional until the owner confirms): 139+1 -> 140.
// 2026-12-31 J201: +1 PLATFORM_CONTROL_PLANE platform_default_subscription_policy_drafts (20261230031057);
// review merge-receipts/table-review-platform-default-policy-drafts.json.
// 2026-12-31 J197: +3 PLATFORM_CONTROL_PLANE governed_catalogue_publications, _sources and _source_decisions
// (20261230031058, 013600); review merge-receipts/review-governed-catalogue-shape.json. PROVISIONAL, 140 + 4 -> 144.
export const ALLOWLIST_SIZE = 144;
export const ALLOWLIST_SHA256 = 'f16dbcb8d29361cf5d624980cfd119b5215caad114bc8af6f9f47bdd7a8e3dbe';
const MIN_MIGRATIONS = 150;
const MIN_PUBLIC_TABLES = 300;
// The baseline may only shrink: lower this when entries are fixed, never raise.
const BASELINE_CEILING = 0;
// Migrations that predate the dynamic-DDL refusal and already contain a
// dynamic or function-body policy/RLS removal, pinned by file + sha256. Frozen:
// a new file can never be added (size pin), and an entry whose file is gone,
// changed or no longer needs it is reported stale.
export const DYNAMIC_DDL_LEGACY = Object.freeze({
  '20260117000008_comprehensive_rls.sql': '21f25d40586c4156ceaa0331f6b0231268118fd9fd0720147f9e4e2851dfb7d9',
  '20260119000009_fix_rls_policy_overlap.sql': 'd90c7d29cb8c0267bc203be73ff8eedc9850cf65d5a6eaed040cf6aa9a351845',
  '20260504210000_consolidate_redundant_per_command_policies.sql': 'd0fe73654598d5f2d60458261dc4378acd0ffe9496cf3c5d88797960c805d739',
  '20260504230000_consolidate_dual_named_tenant_policies.sql': '539e78972a54a55d506a660d616322830e73dc12b844422b36fbe0dafc60c40d',
  '20260504280000_split_for_all_write_policies.sql': '5f94a94385040a0ac11d3b306c2d47b5508b1edd936f03a4d74808ea91363737',
  '20260604180000_rls_role_gate_sensitive_tables.sql': 'be0c00faae5c60bfbd114809ddb88025fa5cc414f890d81ea5cde6e709112bd0',
  '20260822132000_enforce_postgrest_privilege_boundaries.sql': '2a1c15925480509b73ec326300f00530cbd3854f3a2a62b6e603af81070ef68b',
  '20260904220000_emergency_supabase_boundary_containment.sql': 'da5455a0f8d7b86522a6115f6e449a95540d13d67bd84f5630af7cadddb34424',
});
// Pinned from both sides like the other legacy lists: the size can neither grow nor lag behind a deletion.
export const DYNAMIC_DDL_LEGACY_SIZE = 8;
// Base migrations whose EXECUTE format() takes a variable argument (a loop over tables or policies). Frozen history,
// pinned by file + sha256 like the lists above; new migrations may only pass literal format() arguments (round 44).
export const VARIABLE_FORMAT_LEGACY = Object.freeze({
  '20260119000009_fix_rls_policy_overlap.sql': 'd90c7d29cb8c0267bc203be73ff8eedc9850cf65d5a6eaed040cf6aa9a351845',
  '20260504280000_split_for_all_write_policies.sql': '5f94a94385040a0ac11d3b306c2d47b5508b1edd936f03a4d74808ea91363737',
  '20260529194000_harden_signup_rpc_revoke_public_execute.sql': 'c9a83f39cde7eec0db68def41a5ebf009caaf843e0134854e926dc6d3e5c528b',
  '20260604180000_rls_role_gate_sensitive_tables.sql': 'be0c00faae5c60bfbd114809ddb88025fa5cc414f890d81ea5cde6e709112bd0',
  '20260904220000_emergency_supabase_boundary_containment.sql': 'da5455a0f8d7b86522a6115f6e449a95540d13d67bd84f5630af7cadddb34424',
  '20260906020000_durable_bff_sessions.sql': 'bbacc298408a0aafc4e493bfcc9975591441dbabeaa2d4ccf83133543aae9b0d',
});
export const VARIABLE_FORMAT_LEGACY_SIZE = 6;
const CLASSES = Object.freeze([
  'GLOBAL_REFERENCE',
  'IDENTITY_CONTROL_PLANE',
  'PLATFORM_CONTROL_PLANE',
  'USER_SCOPED',
  'TENANT_CHILD_VIA_PARENT',
]);

// ---------------------------------------------------------------- SQL lexing

/**
 * Postgres dollar-quote tag body: an identifier without `$`, where every code
 * point >= U+0080 is a letter (`$é$`, `$日本$`). An ASCII-only tag grammar hid
 * whole DO blocks from the replay.
 */
const TAG_BODY = '(?:[A-Za-z_\\u0080-\\uFFFF][A-Za-z0-9_\\u0080-\\uFFFF]*)?';
const TAG_AT = new RegExp(`^\\$${TAG_BODY}\\$`);
/** A `$` that continues an identifier (`a$b$`) never opens a dollar quote; Postgres reads it as part of the name. */
const IDENT_CHAR = /[A-Za-z0-9_$\u0080-\uFFFF]/;
const tagAt = (sql, i) => (i > 0 && IDENT_CHAR.test(sql[i - 1]) ? null : TAG_AT.exec(sql.slice(i)));

/**
 * End index (exclusive) of the quoted run opening at `at`. An `E'...'` string
 * also treats backslash as an escape, so `E'a\'; '` does not end at the `\'`.
 */
function quotedEnd(sql, at) {
  const q = sql[at];
  const escapes = q === "'" && /^[eE]$/.test(sql[at - 1] ?? '') && !/[\w$]/.test(sql[at - 2] ?? ' ');
  let i = at + 1;
  while (i < sql.length) {
    if (escapes && sql[i] === '\\') i += 2;
    else if (sql[i] === q && sql[i + 1] === q) i += 2;
    else if (sql[i] === q) return i + 1;
    else i += 1;
  }
  return i;
}

/** Replace comments with spaces, preserving strings and dollar quotes. */
export function stripComments(sql) {
  let out = '';
  let i = 0;
  const n = sql.length;
  while (i < n) {
    const c = sql[i];
    const two = sql.slice(i, i + 2);
    if (two === '--') {
      // A bare carriage return ends a line comment in Postgres, exactly like a newline.
      while (i < n && sql[i] !== '\n' && sql[i] !== '\r') i += 1;
    } else if (two === '/*') {
      let depth = 1;
      i += 2;
      while (i < n && depth > 0) {
        if (sql.slice(i, i + 2) === '/*') { depth += 1; i += 2; }
        else if (sql.slice(i, i + 2) === '*/') { depth -= 1; i += 2; }
        else i += 1;
      }
      out += ' ';
    } else if (c === "'" || c === '"') {
      const start = i;
      i = quotedEnd(sql, i);
      out += sql.slice(start, i);
    } else if (c === '$') {
      const tag = tagAt(sql, i);
      if (tag) {
        const end = sql.indexOf(tag[0], i + tag[0].length);
        const stop = end === -1 ? n : end + tag[0].length;
        out += stripCommentsInDollar(sql.slice(i, stop), tag[0]);
        i = stop;
      } else { out += c; i += 1; }
    } else { out += c; i += 1; }
  }
  return out;
}

function stripCommentsInDollar(chunk, tag) {
  if (chunk.length < tag.length * 2) return chunk;
  const body = chunk.slice(tag.length, chunk.endsWith(tag) ? -tag.length : undefined);
  const tail = chunk.endsWith(tag) ? tag : '';
  return tag + stripComments(body) + tail;
}

/** Split on top-level `;`, honouring quotes and dollar quotes. */
export function splitStatements(sql) {
  const out = [];
  let buf = '';
  let i = 0;
  const n = sql.length;
  while (i < n) {
    const c = sql[i];
    if (c === "'" || c === '"') {
      const start = i;
      i = quotedEnd(sql, i);
      buf += sql.slice(start, i);
    } else if (c === '$') {
      const tag = tagAt(sql, i);
      if (tag) {
        const end = sql.indexOf(tag[0], i + tag[0].length);
        const stop = end === -1 ? n : end + tag[0].length;
        buf += sql.slice(i, stop);
        i = stop;
      } else { buf += c; i += 1; }
    } else if (c === ';') {
      if (buf.trim()) out.push(buf.trim());
      buf = '';
      i += 1;
    } else { buf += c; i += 1; }
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

const IDENT = String.raw`(?:"(?:[^"]|"")+"|[A-Za-z_\u0080-\uFFFF][A-Za-z0-9_$\u0080-\uFFFF]*)`;
const QNAME = `${IDENT}(?:\\s*\\.\\s*${IDENT})?`;

function unquote(identifier) {
  return identifier.startsWith('"')
    ? identifier.slice(1, -1).replace(/""/g, '"')
    : identifier.toLowerCase();
}

/** `public.foo` / `"public"."Foo"` / `foo` -> { schema, name }. */
export function parseQName(text) {
  const parts = [...text.matchAll(new RegExp(IDENT, 'g'))].map((m) => unquote(m[0]));
  return parts.length === 2
    ? { schema: parts[0], name: parts[1] }
    : { schema: 'public', name: parts[0] };
}

function balancedBody(text, openIndex) {
  let depth = 0;
  for (let i = openIndex; i < text.length; i += 1) {
    const c = text[i];
    if (c === "'" || c === '"') {
      const q = c;
      i += 1;
      while (i < text.length && !(text[i] === q && text[i + 1] !== q)) i += text[i] === q ? 2 : 1;
    } else if (c === '(') depth += 1;
    else if (c === ')') {
      depth -= 1;
      if (depth === 0) return text.slice(openIndex + 1, i);
    }
  }
  return text.slice(openIndex + 1);
}

function topLevelItems(body) {
  const items = [];
  let depth = 0;
  let buf = '';
  for (let i = 0; i < body.length; i += 1) {
    const c = body[i];
    if (c === "'" || c === '"') {
      const q = c;
      buf += c;
      i += 1;
      while (i < body.length && !(body[i] === q && body[i + 1] !== q)) {
        if (body[i] === q) { buf += q + q; i += 2; } else { buf += body[i]; i += 1; }
      }
      buf += body[i] ?? '';
    } else if (c === '(') { depth += 1; buf += c; }
    else if (c === ')') { depth -= 1; buf += c; }
    else if (c === ',' && depth === 0) { items.push(buf.trim()); buf = ''; }
    else buf += c;
  }
  if (buf.trim()) items.push(buf.trim());
  return items;
}

function columnNames(body) {
  const names = [];
  for (const item of topLevelItems(body)) {
    if (/^(?:constraint|primary|unique|foreign|check|exclude|like)\b/i.test(item)) continue;
    const first = new RegExp(`^(${IDENT})`).exec(item);
    if (first) names.push(unquote(first[1]));
  }
  return names;
}


// ------------------------------------------------- constant predicate logic

/** Same-length copy with quoted contents blanked, so keyword searches skip them. */
function maskQuoted(text) {
  let out = '';
  let i = 0;
  while (i < text.length) {
    if (text[i] === "'" || text[i] === '"') {
      const end = quotedEnd(text, i);
      const closed = end - i >= 2 && text[end - 1] === text[i];
      out += closed ? text[i] + '_'.repeat(end - i - 2) + text[i] : text.slice(i, end);
      i = end;
    } else { out += text[i]; i += 1; }
  }
  return out;
}

/** Index of the first top-level (paren depth 0, unquoted) keyword in `alternation`, else -1. */
function topLevelIndex(text, alternation) {
  const re = new RegExp(`^(?:${alternation})\\b`, 'i');
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === "'" || c === '"') {
      const q = c;
      i += 1;
      while (i < text.length && !(text[i] === q && text[i + 1] !== q)) i += text[i] === q ? 2 : 1;
    } else if (c === '(') depth += 1;
    else if (c === ')') depth -= 1;
    else if (depth === 0 && /[A-Za-z]/.test(c) && !/[\w$.]/.test(text[i - 1] ?? ' ') && re.test(text.slice(i))) return i;
  }
  return -1;
}

function splitTopLevel(text, word) {
  const parts = [];
  let rest = text;
  for (;;) {
    const i = topLevelIndex(rest, word);
    if (i === -1) break;
    parts.push(rest.slice(0, i));
    rest = rest.slice(i + word.length);
  }
  parts.push(rest);
  return parts;
}

function stripOuter(text) {
  let e = text.trim();
  while (e.startsWith('(') && balancedBody(e, 0).length === e.length - 2) e = e.slice(1, -1).trim();
  return e;
}

function stripCasts(text) {
  let e = stripOuter(text);
  for (;;) {
    const before = e;
    e = e.replace(/\s*::\s*[A-Za-z_][\w ]*(?:\(\s*\d+\s*\))?(?:\[\])?\s*$/, '').trim();
    const cast = /^cast\s*\(([\s\S]*)\s+as\s+[\w ]+(?:\(\s*\d+\s*\))?\)$/i.exec(e);
    if (cast) e = cast[1].trim();
    e = stripOuter(e);
    if (e === before) return e;
  }
}

function literalOf(text) {
  const e = stripCasts(text);
  if (/^true$/i.test(e)) return { kind: 'bool', value: true };
  if (/^false$/i.test(e)) return { kind: 'bool', value: false };
  const quoted = /^'((?:[^']|'')*)'$/.exec(e);
  if (quoted) return { kind: 'str', value: quoted[1].replace(/''/g, "'") };
  if (/^-?\d+(?:\.\d+)?$/.test(e)) return { kind: 'num', value: Number(e) };
  return null;
}

const TRUE_WORDS = new Set(['true', 't', 'yes', 'y', 'on', '1']);
const FALSE_WORDS = new Set(['false', 'f', 'no', 'n', 'off', '0']);
const numeric = (lit) => (lit.kind === 'num' ? lit.value
  : lit.kind === 'str' && /^-?\d+(?:\.\d+)?$/.test(lit.value.trim()) ? Number(lit.value) : null);
const textOf = (lit) => (lit.kind === 'bool' ? String(lit.value) : String(lit.value));

function compareLiterals(left, op, right) {
  const a = literalOf(left);
  const b = literalOf(right);
  if (!a || !b) return null;
  const na = numeric(a);
  const nb = numeric(b);
  if (na !== null && nb !== null) {
    return { '=': na === nb, '<>': na !== nb, '!=': na !== nb, '<': na < nb, '>': na > nb, '<=': na <= nb, '>=': na >= nb }[op];
  }
  if (op === '=') return textOf(a) === textOf(b);
  if (op === '<>' || op === '!=') return textOf(a) !== textOf(b);
  return null;
}

/**
 * Truth value of a predicate that does not read any column: true, false, or
 * null when it depends on data (or cannot be folded). Handles OR/AND/NOT,
 * parentheses, casts, `(SELECT x)`, and literal comparisons.
 */
export function constTruth(raw) {
  const e = stripOuter(raw);
  const ors = splitTopLevel(e, 'or');
  if (ors.length > 1) {
    const r = ors.map(constTruth);
    return r.includes(true) ? true : r.every((x) => x === false) ? false : null;
  }
  const ands = splitTopLevel(e, 'and');
  if (ands.length > 1) {
    const r = ands.map(constTruth);
    return r.includes(false) ? false : r.every((x) => x === true) ? true : null;
  }
  const negated = /^not\b([\s\S]*)$/i.exec(e);
  if (negated) {
    const r = constTruth(negated[1]);
    return r === null ? null : !r;
  }
  const s = stripCasts(e);
  if (s !== e) return constTruth(s);
  const sub = /^select\s+([\s\S]+)$/i.exec(e);
  if (sub) return constTruth(sub[1]);
  const masked = maskQuoted(e);
  const op = /<>|!=|<=|>=|=|<|>/.exec(masked);
  if (op) {
    const sameOperand = stripCasts(e.slice(0, op.index)).replace(/\s+/g, '').toLowerCase()
      === stripCasts(e.slice(op.index + op[0].length)).replace(/\s+/g, '').toLowerCase();
    if (sameOperand && !literalOf(e.slice(0, op.index)) && ['=', '<=', '>='].includes(op[0])) return true;
  }
  // Any signed-in caller passes: it names no tenant, school or owner. Supabase's
  // idiomatic `(select auth.uid())` init-plan wrapper is the same predicate.
  const unwrapped = e.replace(/\(\s*select\s+((?:auth\.|public\.)?(?:uid|jwt|role)\s*\(\s*\))\s*\)/gi, '$1').trim();
  if (/^(?:auth\.|public\.)?(?:uid|jwt|role)\s*\(\s*\)\s+is\s+not\s+null$/i.test(unwrapped)
    || /^(?:auth\.)?role\s*\(\s*\)\s*=\s*'authenticated'(?:\s*::\s*\w+)?$/i.test(unwrapped)
    // A bare column that is merely non-null names no tenant value either.
    || /^"?[A-Za-z_]\w*"?\s+is\s+not\s+null$/i.test(unwrapped)
    // EXISTS over a FROM-less SELECT is a constant.
    || /^exists\s*\(\s*select\s+(?:(?!\bfrom\b)[\s\S])+\)$/i.test(unwrapped)) return true;
  if (op) return compareLiterals(e.slice(0, op.index), op[0], e.slice(op.index + op[0].length));
  const lit = literalOf(e);
  if (!lit) return null;
  if (lit.kind === 'bool') return lit.value;
  if (lit.kind === 'str') {
    const word = lit.value.trim().toLowerCase();
    return TRUE_WORDS.has(word) ? true : FALSE_WORDS.has(word) ? false : null;
  }
  return null;
}

/** USING / WITH CHECK / TO / AS RESTRICTIVE of a policy tail (text after `ON table`). */
function policyClauses(text) {
  const masked = maskQuoted(text);
  const out = {};
  if (/\bas\s+restrictive\b/i.test(masked)) out.restrictive = true;
  const using = /\busing\s*\(/i.exec(masked);
  if (using) out.using = balancedBody(text, using.index + using[0].length - 1);
  const check = /\bwith\s+check\s*\(/i.exec(masked);
  if (check) out.check = balancedBody(text, check.index + check[0].length - 1);
  const headEnd = Math.min(...[using?.index, check?.index].filter((x) => x !== undefined), text.length);
  const head = text.slice(0, headEnd);
  const to = /\bto\s+([\s\S]*)$/i.exec(maskQuoted(head));
  if (to) out.roles = head.slice(to.index + to[0].length - to[1].length);
  return out;
}

/** A permissive policy whose USING/CHECK folds to true, for any role but service_role. */
function definitionIsOpen(def) {
  if (def.restrictive) return false;
  if (!(constTruth(def.using ?? '') === true || constTruth(def.check ?? '') === true)) return false;
  if (def.roles === undefined) return true;
  return def.roles.split(',').some((r) => unquote(r.trim()).toLowerCase() !== 'service_role');
}

/**
 * Allow-list instead of deny-list: a permissive policy on a tenant table that
 * grants non-service_role callers rows must mention a tenant (`tenant_id` or a
 * tenant-resolving function whose name contains "tenant"). A predicate naming
 * no tenant cannot isolate tenants, whatever shape it takes.
 */
function lacksTenantPredicate(def) {
  if (def.restrictive) return false;
  if (def.roles !== undefined
    && !def.roles.split(',').some((r) => unquote(r.trim()).toLowerCase() !== 'service_role')) return false;
  // A permissive policy with neither USING nor WITH CHECK names no tenant at all: it is not an allowlisted shape.
  if (def.using === undefined && def.check === undefined) return true;
  // Scoped = constant deny, a tenant mention, the caller's own identity compared
  // to a row (owner scope), or a project function (role/tenant resolver).
  // `auth.uid() IS NOT NULL` and friends fold to open before this is reached.
  const scoped = (raw) => {
    if (raw === undefined) return true;
    const text = canonicalise(raw);
    return constTruth(text) === false || bindsCaller(text);
  };
  return !(scoped(def.using) && scoped(def.check));
}

/** Calls a bind may contain: resolvers, caller identity, authority functions and set operators. */
const BARE_CALLS = new Set(['get_user_tenant_id', 'uid', 'jwt', 'role', 'current_setting', 'in', 'any', 'select', 'exists',
  'is_platform_admin', 'is_org_admin', 'user_org_ids', 'user_has_role', 'can_admin_organization',
  'can_manage_role_scope', 'can_manage_policy_template', 'is_active_conversation_participant']);
/** The only JWT claims that name the caller's tenant or identity. */
const CLAIM_KEYS = new Set(['tenant_id', 'sub']);
/** Only the GUCs PostgREST sets from the verified JWT name the caller; any other GUC is arbitrary. */
const CALLER_GUC = /\bcurrent_setting\s*\(\s*'request\.jwt\.claims?(?:\.[a-z_]+)?'\s*(?:,\s*(?:true|false)\s*)?\)/gi;
/** Negations, inversions and range comparisons turn a bind into its complement. */
const INVERTED = /\bnot\b|<>|!=|[<>]|\bis\s+(?:not\s+)?(?:false|true|unknown|distinct)\b|=\s*(?:false|null)\b/i;
const RESOLVER_CALL = '(?:public\\s*\\.\\s*)?get_user_tenant_id\\s*\\(\\s*\\)(?:\\s*::\\s*uuid)?';
const TENANT_REF = '(?<![\\w$.])(?:"?[A-Za-z_]\\w*"?\\s*\\.\\s*)?"?tenant_id"?(?:\\s*::\\s*uuid)?(?![\\w$(])';
/** `tenant_id = resolver`, `resolver = tenant_id`, `tenant_id IN (resolver)`, `tenant_id = ANY (ARRAY[resolver])`; nothing else. */
const TENANT_EQ_RESOLVER = new RegExp(`^\\s*(?:${TENANT_REF}\\s*(?:=\\s*(?:any\\s*\\(\\s*array\\s*\\[\\s*)?|in\\s*\\(\\s*)${RESOLVER_CALL}\\s*[\\])]*|${RESOLVER_CALL}\\s*=\\s*${TENANT_REF})\\s*$`, 'i');
/**
 * A JWT claim read, spelled exactly. `key` is the one claim the comparison may
 * use: `tenant_id` names a tenant and `sub` names a user, so each pairs only
 * with its own kind of column (a user id is never a tenant).
 */
const claimValue = (key) => {
  const guc = `\\(\\s*'request\\.jwt\\.claim(?:s|\\.${key})'\\s*(?:,\\s*(?:true|false)\\s*)?\\)`;
  const core = `(?:auth\\s*\\.\\s*jwt\\s*\\(\\s*\\)\\s*->>\\s*'${key}'|current_setting\\s*${guc}(?:\\s*::\\s*jsonb?\\s*->>\\s*'${key}')?)`;
  return `(?:\\(\\s*${core}\\s*\\)|${core})(?:\\s*::\\s*(?:uuid|text))?`;
};
const CLAIM_TENANT = claimValue('tenant_id');
const CLAIM_SUB = claimValue('sub');
/** `tenant_id = claim`, `claim = tenant_id`, `tenant_id IN (claim)`, `tenant_id = ANY (ARRAY[claim])`; the claim must be tenant_id. */
const TENANT_EQ_CLAIM = new RegExp(`^\\s*(?:${TENANT_REF}\\s*(?:=\\s*${CLAIM_TENANT}|=\\s*any\\s*\\(\\s*array\\s*\\[\\s*${CLAIM_TENANT}\\s*\\]\\s*\\)|in\\s*\\(\\s*${CLAIM_TENANT}\\s*\\))|${CLAIM_TENANT}\\s*=\\s*${TENANT_REF})\\s*$`, 'i');
const COL_REF = '(?!(?:null|true|false|auth|current_setting)\\b)(?<![\\w$.])(?:"?[A-Za-z_]\\w*"?\\s*\\.\\s*)?"?[A-Za-z_]\\w*"?(?![\\w$(.])';
const UID_CALL = 'auth\\s*\\.\\s*uid\\s*\\(\\s*\\)(?:\\s*::\\s*(?:uuid|text))?';
const OWNER_REF = '(?!(?:null|true|false|auth|current_setting)\\b)(?:"?[A-Za-z_]\\w*"?\\s*\\.\\s*)?(?!"?tenant_id"?(?![\\w$]))"?[A-Za-z_]\\w*"?(?!\\s*[\\w$(.])(?:\\s*::\\s*(?:uuid|text))?';
/** `col = uid`, `uid = col`, `col IN (uid)`, `col = ANY (ARRAY[uid])`; the uid may be cast only to uuid/text. */
const OWNER_EQ_UID = new RegExp(`^\\s*(?:${OWNER_REF}\\s*(?:=\\s*(?:any\\s*\\(\\s*array\\s*\\[\\s*)?|in\\s*\\(\\s*)${UID_CALL}\\s*[\\])]*|${UID_CALL}\\s*=\\s*${OWNER_REF})\\s*$`, 'i');
/** `col = sub claim`, `sub claim = col`, `col IN (sub claim)`, `col = ANY (ARRAY[sub claim])`; never the tenant_id column. */
const OWNER_EQ_SUB = new RegExp(`^\\s*(?:${OWNER_REF}\\s*(?:=\\s*${CLAIM_SUB}|=\\s*any\\s*\\(\\s*array\\s*\\[\\s*${CLAIM_SUB}\\s*\\]\\s*\\)|in\\s*\\(\\s*${CLAIM_SUB}\\s*\\))|${CLAIM_SUB}\\s*=\\s*${OWNER_REF})\\s*$`, 'i');

/**
 * Positive grammar for subqueries: every outermost `(SELECT ... FROM ...)` must
 * carry a WHERE that itself binds the caller (recursively), so a tautology in
 * the subquery (`auth.uid() = auth.uid()`, `... OR true`) cannot satisfy the
 * outer bind. FROM-less selects (`(select auth.uid())`) are plain expressions.
 */
function subqueriesBindCaller(e) {
  const masked = maskQuoted(e);
  const open = /\(\s*select\b/gi;
  let m;
  while ((m = open.exec(masked)) !== null) {
    const parenAt = m.index;
    const body = balancedBody(masked, parenAt);
    open.lastIndex = parenAt + body.length + 2;
    const select = body.replace(/^\s*select\b/i, '');
    const base = parenAt + 1 + (body.length - select.length);
    // A top-level UNION/INTERSECT/EXCEPT makes every branch its own select that must bind.
    let start = 0;
    for (;;) {
      const rest = select.slice(start);
      const op = topLevelIndex(rest, 'union|intersect|except');
      const branch = op === -1 ? rest : rest.slice(0, op);
      // Positive grammar: every later branch must itself be a plain SELECT (no TABLE/VALUES/WITH/parens).
      if (start > 0 && !/^\s*(?:(?:all|distinct)\s+)?select\b/i.test(branch)) return false;
      // A FROM-less branch is a plain expression only when it is the whole subquery.
      if (topLevelIndex(branch, 'from') === -1 && (start > 0 || op !== -1)) return false;
      if (topLevelIndex(branch, 'from') !== -1) {
        const at = topLevelIndex(branch, 'where');
        if (at === -1) return false;
        if (!bindsCaller(e.slice(base + start + at + 'where'.length, base + start + branch.length))) return false;
      }
      if (op === -1) break;
      start += op + /^\w+/.exec(rest.slice(op))[0].length;
    }
  }
  return true;
}

/** One member of an `IN (...)` / `= ANY (...)` list: a caller value, never a row column. */
function listItemIsCaller(item) {
  const bare = stripCasts(item).replace(/'(?:[^']|'')*'/g, "'_'");
  if (/^select\b/i.test(bare)) return true; // (stripCasts removed whole-item parens) subqueries are checked by subqueriesBindCaller
  if (/^(?:'_'|-?\d+(?:\.\d+)?|true|false|null)$/i.test(bare)) return true; // constants cannot match a row
  const call = /^(?:[A-Za-z_]\w*\s*\.\s*)?([A-Za-z_]\w*)\s*\(([^()]*)\)((?:\s*->>?\s*'_')*)$/.exec(bare);
  if (!call || !BARE_CALLS.has(call[1].toLowerCase())) return false;
  return call[2].replace(/'_'|\d|\btrue\b|\bfalse\b|[\s,]/gi, '') === '';
}

/**
 * Positive grammar for membership lists: every member of `x IN (a, b)` and
 * `x = ANY (ARRAY[a, b])` must be a caller value. A row column in the list
 * (`tenant_id IN (get_user_tenant_id(), tenant_id)`) matches itself.
 */
function listsBindCaller(text) {
  const masked = maskQuoted(text);
  for (const open of masked.matchAll(/\b(?:in|any)\s*\(/gi)) {
    const body = balancedBody(text, open.index + open[0].length - 1).trim();
    // A body that is one select is a single member (its WHERE is checked by subqueriesBindCaller).
    const array = /^array\s*\[([\s\S]*)\]$/i.exec(stripCasts(body));
    const items = !array && /^select\b/i.test(body) ? [body] : topLevelItems(array ? array[1] : body);
    for (const item of items) if (!listItemIsCaller(item)) return false;
  }
  return true;
}

// ------------------------------------------------------ canonical predicate form

/** Keywords after which `(` is a plain grouping paren, not a call/IN/ANY/EXISTS paren. */
const GROUPING_KEYWORDS = new Set(['and', 'or', 'not', 'where', 'when', 'then', 'else', 'on', 'select']);
/** Names whose `(SELECT name())` wrapper is a scalar unwrap target: bare allow-listed calls, never set operators. */
const SCALAR_CALL = /^(?:[a-z_]\w*\s*\.\s*)?([a-z_]\w*)\s*\([^()]*\)(?:\s*->>?\s*'_*')*$/i;
const SET_CALLS = new Set(['in', 'any', 'select', 'exists']);
/** One operand with nested groups emptied: identifier path, literal, optional empty call, casts. */
const ATOMIC_OPERAND = /^(?:'_*'|[\w.$"]+)(?:\s*\(\))?(?:\s*::\s*[a-z_]\w*(?:\s*\(\))?(?:\[\])?)*$/i;

/** Lower-case outside string literals, collapse whitespace, trim padding inside parens. */
function normaliseSpace(text) {
  return text.trim().split(/('(?:[^']|'')*')/).map((part, i) => (i % 2 === 1 ? part
    : part.toLowerCase().replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s+,/g, ','))).join('').trim();
}

function emptyGroups(text) {
  let e = text;
  for (;;) {
    const next = e.replace(/\([^()]*\)/g, '()');
    if (next === e) return e;
    e = next;
  }
}

/** One structural rewrite of `e`, or null when `e` is already canonical. */
function rewriteOnce(e) {
  const masked = maskQuoted(e);
  for (let idx = masked.indexOf('('); idx !== -1; idx = masked.indexOf('(', idx + 1)) {
    const body = balancedBody(masked, idx);
    const close = idx + body.length + 1;
    const prev = masked.slice(0, idx).trimEnd();
    const word = /([a-z_][\w$]*)$/i.exec(prev)?.[1]?.toLowerCase();
    const callParen = /[\w$"\]]$/.test(prev) && !GROUPING_KEYWORDS.has(word);
    const content = body.trim();
    const scalar = /^select\s+([\s\S]*)$/i.exec(content);
    if (scalar && topLevelIndex(scalar[1], 'from') === -1) {
      const call = SCALAR_CALL.exec(scalar[1].trim());
      if (call && !SET_CALLS.has(call[1].toLowerCase())) {
        return `${e.slice(0, idx + 1)} ${e.slice(close - scalar[1].length, close)} ${e.slice(close)}`;
      }
    }
    const single = content.startsWith('(') && balancedBody(content, 0).length === content.length - 2;
    if (single) return `${e.slice(0, idx + 1)}${e.slice(idx + 1, close).trim().slice(1, -1)}${e.slice(close)}`;
    if (!callParen && ATOMIC_OPERAND.test(emptyGroups(content))) {
      return `${e.slice(0, idx)} ${e.slice(idx + 1, close).trim()} ${e.slice(close + 1)}`;
    }
  }
  return null;
}

/**
 * One canonical form for every spelling of a predicate: lower-cased, single
 * spaced, redundant parentheses removed and scalar `(SELECT <bare call>)`
 * unwrapped to the bare call. Classification runs on this form only, so
 * syntactic variants of an accepted or rejected form share one decision.
 */
export function canonicalise(text) {
  let e = normaliseSpace(text);
  for (let guard = 0; guard < 500; guard += 1) {
    const next = rewriteOnce(e);
    if (next === null) return stripOuter(e);
    e = normaliseSpace(next);
  }
  return stripOuter(e);
}

/**
 * Does the expression bind a row to the caller? OR: every branch must; AND: one
 * binding conjunct suffices, so tautology conjuncts (`x = x`) add nothing.
 * Atom: `tenant_id` compared with a tenant resolver, the caller's JWT/uid or a
 * subquery over the caller's membership; the caller's uid compared with a row
 * value (owner scope); or an allow-listed authority function.
 */
export function bindsCaller(text) {
  return bindsCallerCanonical(canonicalise(text));
}

/**
 * Classify an expression that is ALREADY canonical (see `canonicalise`). It never
 * canonicalises its own input, so a test can compare the verdict on a raw
 * spelling with the verdict on its canonical form and see canonicalisation work.
 */
export function bindsCallerCanonical(e) {
  const ors = splitTopLevel(e, 'or');
  if (ors.length > 1) return ors.every((b) => bindsCallerCanonical(stripOuter(b.trim())));
  const ands = splitTopLevel(e, 'and');
  if (ands.length > 1) return ands.some((b) => bindsCallerCanonical(stripOuter(b.trim())));
  if (constTruth(e) !== null) return constTruth(e) === false;
  if (!subqueriesBindCaller(e)) return false;
  if (!listsBindCaller(e)) return false;
  const code = maskQuoted(e).replace(/\(\s*select\s+/gi, '(')
    .replace(/\b(?:auth|public)?\s*\.?\s*(?:uid|jwt|role)\s*\(\s*\)\s+is\s+not\s+null/gi, ' ');
  // JSON path operators contain `>`; neutralise them before the inversion check.
  const flat = code.replace(/->>|->|#>>|#>|@>|<@/g, ' ').replace(/\bis\s+not\s+null\b/gi, ' ');
  if (INVERTED.test(flat)) return false;
  const gucs = [...e.matchAll(/\bcurrent_setting\s*\(/gi)].length;
  if (gucs !== [...e.matchAll(CALLER_GUC)].length) return false;
  // A bind must use a bare resolver: any other function call (coalesce, nullif,
  // greatest, ...) or CASE can substitute the row's own value for a NULL caller.
  if (/\b(?:case|cast)\b/i.test(code)) return false;
  for (const call of code.matchAll(/([A-Za-z_]\w*)\s*\(/g)) {
    if (!BARE_CALLS.has(call[1].toLowerCase())) return false;
  }
  // JWT claim keys are allow-listed; an arbitrary key is attacker/issuer-chosen.
  if (gucs > 0 || /\bauth\s*\.\s*jwt\s*\(/i.test(code)) {
    for (const key of e.matchAll(/->>?\s*'([^']*)'/g)) if (!CLAIM_KEYS.has(key[1])) return false;
    if (/#>>?|@>|<@/.test(code)) return false;
  }
  // The row's tenant_id column compared directly with the caller's resolved tenant binds it.
  if (TENANT_EQ_RESOLVER.test(code)) return true;
  // ... or with the caller's tenant_id claim, spelled exactly (never an atom that merely mentions both).
  if (TENANT_EQ_CLAIM.test(e)) return true;
  // Owner scope: the caller's uid (or `sub` claim) compared directly with one row column.
  if (OWNER_EQ_UID.test(code)) return true;
  if (OWNER_EQ_SUB.test(e)) return true;
  // Membership: the whole atom is `EXISTS (subquery)` (correlated to the row) or `<column> IN (subquery)`; every
  // FROM-subquery's WHERE already bound the caller (subqueriesBindCaller above), so nothing else may ride along.
  if (wholeMembership(e) && /\bauth\s*\.\s*uid\s*\(/i.test(code)) return true;
  // Authority functions: the whole atom is one schema-anchored call (or the row's column in its result set).
  return AUTHORITY_ATOM.test(code);
}

/** One allow-listed authority call with literal arguments (project functions) or literal/column arguments (app_private). */
const LIT = String.raw`(?:'_*'|-?\d+(?:\.\d+)?|true|false)`;
const LIT_ARG = String.raw`(?:${LIT}|array\s*\[\s*${LIT}(?:\s*,\s*${LIT})*\s*\])`;
const COL_ARG = String.raw`(?!(?:null|true|false|auth|current_setting|select|array)\b)(?:"?[a-z_]\w*"?\s*\.\s*)?"?[a-z_]\w*"?(?![\w$(.])`;
const PUBLIC_FN = String.raw`(?:public\s*\.\s*)?(?:is_platform_admin|is_org_admin|user_org_ids|user_has_role)\s*\(\s*(?:${LIT_ARG}(?:\s*,\s*${LIT_ARG})*)?\s*\)`;
const PRIVATE_FN = String.raw`app_private\s*\.\s*(?:can_admin_organization|can_manage_role_scope|can_manage_policy_template|is_active_conversation_participant)\s*\(\s*(?:(?:${LIT_ARG}|${COL_ARG})(?:\s*,\s*(?:${LIT_ARG}|${COL_ARG}))*)?\s*\)`;
const AUTHORITY_CALL = `(?:${PUBLIC_FN}|${PRIVATE_FN})`;
const AUTHORITY_ATOM = new RegExp(`^\\s*(?:${AUTHORITY_CALL}|${COL_ARG}\\s*(?:=\\s*any\\s*|in\\s*)\\(\\s*${AUTHORITY_CALL}\\s*\\))\\s*$`, 'i');

/** Qualifiers (alias, else table name) a FROM clause introduces. */
function fromQualifiers(fromText) {
  const names = new Set();
  for (const m of fromText.matchAll(new RegExp(`(?:^|\\bjoin\\b|,)\\s*(?:only\\s+)?(${QNAME})(?:\\s+(?:as\\s+)?(?!(?:on|using|join|inner|left|right|full|cross|natural|where)\\b)(${IDENT}))?`, 'gi'))) {
    names.add(m[2] ? unquote(m[2]) : parseQName(m[1]).name);
  }
  return names;
}

/** `a.x = b.y` where exactly one side is a column of the subquery's own FROM: the subquery is tied to the policy's row. */
function whereCorrelates(where, inner) {
  const ref = String.raw`("?[a-z_]\w*"?)\s*\.\s*"?[a-z_]\w*"?`;
  return splitTopLevel(where, 'and').some((conjunct) => {
    const m = new RegExp(`^\\s*\\(?\\s*${ref}\\s*=\\s*${ref}\\s*\\)?\\s*$`, 'i').exec(conjunct);
    return m !== null && (inner.has(unquote(m[1])) !== inner.has(unquote(m[2])));
  });
}

/**
 * The whole atom is one membership test whose parenthesised subquery ends the
 * atom: `<column> IN|= ANY (SELECT ...)`, or `EXISTS (SELECT ... FROM ... WHERE
 * ...)` whose WHERE ties a column of its own FROM to a column of the policy row
 * (an EXISTS about the caller alone says nothing of the row).
 */
function wholeMembership(e) {
  const masked = maskQuoted(e);
  const exists = /^\s*exists\s*\(\s*select\b/i.exec(masked);
  const column = new RegExp(`^\\s*${COL_REF}\\s*(?:=\\s*any\\s*|in\\s*)\\(\\s*select\\b`, 'i').exec(masked);
  const head = exists ?? column;
  if (!head) return false;
  const open = head[0].lastIndexOf('(');
  if (balancedBody(masked, open).length !== masked.length - open - 2 || masked.slice(open + 1).trimEnd().slice(-1) !== ')') return false;
  if (column) return true;
  const body = balancedBody(masked, open);
  const from = topLevelIndex(body, 'from');
  const where = topLevelIndex(body, 'where');
  if (from === -1 || where === -1 || where < from) return false;
  const inner = fromQualifiers(body.slice(from + 'from'.length, where));
  if (whereCorrelates(body.slice(where + 'where'.length), inner)) return true;
  // The one uncorrelated shape: the caller holds a platform role (global authority, not a row of any tenant).
  const real = balancedBody(e, open);
  return PLATFORM_ROLE_EXISTS.test(real.replace(/^\s*select\s+1\s+/i, ''));
}
/** `FROM [public.]user_roles x WHERE x.user_id = auth.uid() AND x.role IN ('platform_admin'[, 'super_admin'])` (either order). */
const PLATFORM_ROLE_EXISTS = new RegExp(
  String.raw`^from\s+(?:"?public"?\s*\.\s*)?"?user_roles"?\s+(?:as\s+)?(\w+)\s+where\s+(?:\1\.user_id\s*=\s*${UID_CALL}\s+and\s+\1\.role\s+(?:in\s*\(\s*'(?:platform_admin|super_admin)'(?:\s*,\s*'(?:platform_admin|super_admin)')?\s*\)|=\s*'(?:platform_admin|super_admin)')|\1\.role\s+(?:in\s*\(\s*'(?:platform_admin|super_admin)'(?:\s*,\s*'(?:platform_admin|super_admin)')?\s*\)|=\s*'(?:platform_admin|super_admin)')\s+and\s+\1\.user_id\s*=\s*${UID_CALL})\s*$`, 'i');

/**
 * Does a `SELECT list [INTO x] FROM ...` produce a `tenant_id` column? Only the
 * select list counts: a `WHERE tenant_id = 1` filter creates no column. `*`
 * counts when a FROM/JOIN source is a known tenant table.
 */
function selectYieldsTenant(text, isTenantSource) {
  const masked = maskQuoted(text);
  const start = topLevelIndex(masked, 'select');
  if (start === -1) return false;
  const afterSelect = text.slice(start + 'select'.length);
  const end = topLevelIndex(maskQuoted(afterSelect), 'from|into');
  const list = (end === -1 ? afterSelect : afterSelect.slice(0, end)).replace(/^\s*(?:distinct(?:\s+on\s*\([^)]*\))?|all)\b/i, '');
  const sources = end === -1 ? [] : [...afterSelect.slice(end).matchAll(new RegExp(`\\b(?:from|join)\\s+(${QNAME})`, 'gi'))].map((m) => m[1]);
  for (const item of topLevelItems(list)) {
    if (new RegExp(`^(?:${IDENT}\\s*\\.\\s*)?\\*$`).test(item)) {
      if (sources.some((source) => isTenantSource(parseQName(source)))) return true;
      continue;
    }
    const alias = new RegExp(`\\bas\\s+(${IDENT})\\s*$`, 'i').exec(item);
    const bare = new RegExp(`^(?:${IDENT}\\s*\\.\\s*)*(${IDENT})$`).exec(item);
    const name = alias ? alias[1] : bare ? bare[1] : null;
    if (name !== null && unquote(name) === 'tenant_id') return true;
  }
  return false;
}

// ------------------------------------------------------------ chain replay

const CREATE_TABLE = new RegExp(
  `^create\\s+(?:unlogged\\s+)?table\\s+(?:if\\s+not\\s+exists\\s+)?(${QNAME})\\s*(?=\\(|partition\\s+of|of\\b|as\\b|inherits\\b|with\\b|using\\b|tablespace\\b|on\\s+commit\\b)`, 'i');
const CREATE_TEMP = /^create\s+(?:global\s+|local\s+)?(?:temp|temporary)\s+table\b/i;
const SELECT_INTO = new RegExp(
  `^select\\b[\\s\\S]*?\\binto\\s+(?:(temp|temporary)\\s+)?(?:unlogged\\s+)?(?:table\\s+)?(${QNAME})(?![\\w$.])`, 'i');
const ALTER_TABLE = new RegExp(
  `^alter\\s+table\\s+(?:if\\s+exists\\s+)?(?:only\\s+)?(${QNAME})(?:\\s*\\*)?\\s+([\\s\\S]*)$`, 'i');
const CREATE_POLICY = new RegExp(`^create\\s+policy\\s+(${IDENT})\\s+on\\s+(?:only\\s+)?(${QNAME})`, 'i');
const DROP_POLICY = new RegExp(`^drop\\s+policy\\s+(?:if\\s+exists\\s+)?(${IDENT})\\s+on\\s+(?:only\\s+)?(${QNAME})`, 'i');
const ALTER_POLICY = new RegExp(
  `^alter\\s+policy\\s+(${IDENT})\\s+on\\s+(${QNAME})\\s+([\\s\\S]*)$`, 'i');
// `DROP [COLUMN] [IF EXISTS] tenant_id`: the COLUMN keyword is optional in Postgres.
const DROP_TENANT_COLUMN = /\bdrop\s+(?:column\s+)?(?:if\s+exists\s+)?"?tenant_id"?(?![\w$])/i;
const DROP_TABLE = /^drop\s+table\s+(?:if\s+exists\s+)?([\s\S]*?)(?:\s+(?:cascade|restrict))?$/i;
// `DO [LANGUAGE <name>] <body> [LANGUAGE <name>]`: the language is a bare word, a double-quoted name or a string.
const DO_LANG = String.raw`(?:language\s+(?:${IDENT}|'(?:[^']|'')*')\s*)`;
const DO_BLOCK = new RegExp(`^do\\s+${DO_LANG}?(\\$${TAG_BODY}\\$)([\\s\\S]*)$`, 'i');
const DDL_START = /\b(?:create\s+(?:unlogged\s+|(?:global\s+|local\s+)?temp(?:orary)?\s+)?(?:table|policy)|alter\s+(?:table|policy)|drop\s+(?:table|policy))\b/i;
const DEAD_CONDITION = /^\(*\s*(?:false|not\s+true|null|1\s*=\s*0|0\s*=\s*1)\s*\)*(?:\s+and\b[\s\S]*)?$/i;
const ALWAYS = Symbol('always');
// Control-flow keywords. `case`/`end` are tokens too: a CASE expression's own ELSE must not read as the IF's ELSE.
const CONTROL_TOKEN = /\b(elsif|if|else|end\s+if|end\s+case|end\s+loop|end|case)\b/gi;
const CONDITION_TOKEN = /\b(case|end|then)\b/gi;

/** End of an IF/ELSIF condition: the first THEN outside any CASE ... END, or null when the piece has none. */
function conditionEnd(masked, from) {
  const re = new RegExp(CONDITION_TOKEN.source, 'gi');
  re.lastIndex = from;
  let depth = 0;
  for (let m = re.exec(masked); m !== null; m = re.exec(masked)) {
    const word = m[1].toLowerCase();
    if (word === 'case') depth += 1;
    else if (word === 'end') depth -= 1;
    else if (depth <= 0) return { start: m.index, end: re.lastIndex };
  }
  return null;
}

/** Control-flow events of a statement prefix, scanned on text with quoted strings masked. */
function controlEvents(prefix) {
  const masked = maskQuoted(prefix);
  const re = new RegExp(CONTROL_TOKEN.source, 'gi');
  const events = [];
  for (let m = re.exec(masked); m !== null; m = re.exec(masked)) {
    const word = m[1].toLowerCase().replace(/\s+/g, ' ');
    if (word === 'if' || word === 'elsif') {
      const stop = conditionEnd(masked, re.lastIndex);
      if (stop === null) continue; // `IF [NOT] EXISTS` inside a plain statement, not a branch
      events.push({ kind: word, cond: prefix.slice(re.lastIndex, stop.start).trim() });
      re.lastIndex = stop.end;
    } else if (word === 'else' || word === 'case' || word === 'end if') events.push({ kind: word });
    else if (word === 'end case' || word === 'end') events.push({ kind: 'end case' });
  }
  return events;
}

/**
 * Literal DDL inside a DO block is real, except inside a branch whose condition
 * is a literal falsehood (`IF false THEN ... END IF`), which never runs.
 * Statements inside any other IF/ELSIF/ELSE branch are `conditional`: the lint
 * cannot prove they run, so the replay never credits them as protection.
 */
function doBlockStatements(inner, scope) {
  const out = [];
  const stack = [];
  let nextId = 0;
  for (const piece of splitStatements(inner)) {
    const start = piece.search(DDL_START);
    const prefix = start === -1 ? piece : piece.slice(0, start);
    for (const event of controlEvents(prefix)) {
      const top = stack[stack.length - 1];
      if (event.kind === 'case') {
        // Statements under a CASE branch are conditional; a CASE expression holds none.
        stack.push({ id: (nextId += 1), dead: false, cond: 'case', prevDead: false, isCase: true });
      } else if (event.kind === 'end case') {
        if (top?.isCase) stack.pop();
      } else if (event.kind === 'elsif') {
        if (!top || top.isCase) continue;
        const dead = DEAD_CONDITION.test(event.cond);
        // Every earlier branch dead: this one runs iff its own condition holds.
        stack[stack.length - 1] = { id: (nextId += 1), dead, cond: top.prevDead ? event.cond : null, prevDead: top.prevDead && dead };
      } else if (event.kind === 'if') {
        const dead = DEAD_CONDITION.test(event.cond);
        stack.push({ id: (nextId += 1), dead, cond: event.cond, prevDead: dead });
      } else if (event.kind === 'else') {
        if (!top || top.isCase) continue; // a CASE's own ELSE, or a stray one
        // ELSE after only dead branches always runs: not conditional at all.
        stack[stack.length - 1] = { id: (nextId += 1), dead: false, cond: top.prevDead ? ALWAYS : null, prevDead: false };
      } else if (top && !top.isCase) stack.pop();
    }
    if (start !== -1 && !stack.some((e) => e.dead)) out.push({ text: piece.slice(start), conds: stack.filter((e) => e.cond !== ALWAYS).map((e) => ({ id: `${scope}.${e.id}`, cond: e.cond })) });
  }
  return out;
}

/** `NOT EXISTS (<select>)` / `EXISTS (<select>)` as the WHOLE condition: the inner select, else null. */
function wholeExists(cond, negated) {
  if (typeof cond !== 'string') return null;
  const m = new RegExp(`^${negated ? 'not\\s+' : ''}exists\\s*\\(([\\s\\S]*)\\)$`, 'i').exec(cond.trim());
  if (!m) return null;
  let depth = 0;
  for (const ch of maskQuoted(m[1])) {
    depth += ch === '(' ? 1 : ch === ')' ? -1 : 0;
    if (depth < 0) return null; // the first paren closed early: more than one expression
  }
  return depth === 0 && /^\s*select\b/i.test(m[1]) ? m[1] : null;
}

/** Idempotency idiom: `IF NOT EXISTS (SELECT .. FROM pg_policy[ies] .. <policy> ..)`. */
function policyGuard(cond, policy) {
  const inner = wholeExists(cond, true);
  return inner !== null
    && /\bfrom\s+(?:pg_catalog\.)?pg_polic(?:y|ies)\b/i.test(inner)
    && inner.toLowerCase().includes(policy.toLowerCase());
}

/** Existence idiom: the branch runs whenever the table is there (`IF EXISTS (.. pg_tables ..)`). */
function tableGuard(cond, table) {
  if (typeof cond !== 'string') return false;
  const lower = table.toLowerCase();
  const inner = wholeExists(cond, false);
  if (inner !== null) {
    return /\bfrom\s+(?:pg_catalog\.|information_schema\.)?(?:pg_tables|pg_class|tables)\b/i.test(inner)
      && inner.toLowerCase().includes(lower);
  }
  return toRegclassPrefix(cond, lower, /$/);
}

/** `to_regclass('public.t') IS NOT NULL` leading the condition, then `tail`. */
function toRegclassPrefix(cond, lowerTable, tail) {
  const m = new RegExp(`^to_regclass\\s*\\(\\s*'([^']*)'\\s*(?:::\\s*\\w+\\s*)?\\)\\s+is\\s+not\\s+null${tail.source}`, 'i').exec(cond.trim());
  return m !== null && m[1].toLowerCase().replace(/^public\./, '').replace(/"/g, '') === lowerTable;
}

/** A DROP TABLE under branches that all lead with that table's existence test (extra AND terms may narrow it). */
function dropRuns(conds, table) {
  return conds.every((c) => typeof c.cond === 'string'
    && toRegclassPrefix(c.cond, table.toLowerCase(), /(?:\s+and\b[\s\S]*)?$/));
}

/**
 * A statement inside IF branches only counts as protection when every enclosing
 * branch provably runs: it is the branch that created the table, or an
 * existence / policy-absence guard on this very table or policy. Anything else
 * (`IF 2 = 3`, `IF EXISTS (<unrelated>)`, ELSE of a live test) may not run.
 */
function branchesRun(conds, state, table, policy) {
  return conds.every((c) => state.path.includes(c.id)
    || tableGuard(c.cond, table) || (policy !== undefined && policyGuard(c.cond, policy)));
}

const DO_QUOTED = new RegExp(`^do\\s+${DO_LANG}?(e?)'((?:[^']|'')*)'(?:\\s+${DO_LANG})?$`, 'i');
const DO_START = /^do\b/i;
const DO_QUOTED_ESCAPED = new RegExp(`^do\\s+${DO_LANG}?e'(?:[^'\\\\]|'')*\\\\`, 'i');
const FUNCTION_DDL = /^create\s+(?:or\s+replace\s+)?(?:function|procedure)\b/i;
const CREATE_SCHEMA = /^create\s+schema\b/i;
const ANY_CREATE_TABLE = /\bcreate\s+(?:unlogged\s+)?table\b/i;
// A foreign table cannot carry RLS (CTO ruling R-A): any spelling is refused, never replayed.
const FOREIGN_TABLE = /\b(?:create\s+foreign\s+table|import\s+foreign\s+schema)\b/i;

/** Body of a `DO` statement ($tag$ or single-quoted), else null. */
function doBodyOf(statement) {
  const block = DO_BLOCK.exec(statement);
  if (block) return block[2].slice(0, block[2].lastIndexOf(block[1]));
  const quoted = DO_QUOTED.exec(statement);
  return quoted ? stripComments(quoted[2].replace(/''/g, "'")) : null;
}

/** A function/procedure statement with a single-quoted `AS '...'` body unwrapped, so its EXECUTEs are visible. */
function functionBodyText(statement) {
  const quoted = /\bas\s+e?'((?:[^']|'')*)'/i.exec(statement);
  return quoted ? stripComments(quoted[1].replace(/''/g, "'")) : statement;
}

/** `'CREA'||'TE TABLE x'` is one literal; fold it so the replay sees the statement. */
const foldConcat = (text) => text
  .replace(/'\s*\|\|\s*'/g, '')
  // SQL joins adjacent string literals separated by a newline.
  .replace(/'[ \t]*\r?\n\s*'/g, '')
  // A comment inside a string that is later executed (`CREATE FOREIGN/**/TABLE`) is still SQL.
  .replace(/'(?:[^']|'')*'/g, (lit) => lit.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\r\n]*/g, ' '));

let doCount = 0;
function statementsOf(sql) {
  const out = [];
  for (const statement of splitStatements(stripComments(sql))) {
    const body = doBodyOf(statement);
    if (body !== null) out.push(...doBlockStatements(foldConcat(body), (doCount += 1)));
    else out.push({ text: statement, conds: [] });
  }
  return out;
}

/**
 * A body that runs EXECUTE and mentions CREATE TABLE only inside a string
 * (`v := 'CREATE TABLE ...'; EXECUTE v;`) or in the same piece as the EXECUTE.
 */
function holdsCreateTableText(body) {
  const all = new RegExp(ANY_CREATE_TABLE.source, 'gi');
  const inStrings = (body.match(all) ?? []).length > (maskQuoted(body).match(all) ?? []).length;
  return inStrings || splitStatements(body).some((piece) => /\bexecute\b/i.test(piece) && ANY_CREATE_TABLE.test(piece));
}

// A literal is single-quoted or dollar-quoted with an ASCII tag (any other tag is not understood).
const PLAIN_LITERAL_OPERAND = new RegExp(String.raw`^\s*(e?)(?:'((?:[^']|'')*)'|(\$[A-Za-z_]*\$)([\s\S]*?)\3)\s*(?:using\b[\s\S]*)?$`, 'i');

/**
 * A literal whose text the lint can read as written. Backslash escapes in an
 * `E'...'` string (`\x20`, `\u0020`, octal) and comment markers inside the
 * string (nested comments are not stripped) let a statement hide from every
 * keyword scan, so a string carrying either is not plain.
 */
function readableLiteral(escapeFlag, body) {
  if (escapeFlag && body.includes('\\')) return false;
  return !/\/\*|\*\/|--/.test(body);
}

function isPlainLiteralOperand(operand) {
  const m = PLAIN_LITERAL_OPERAND.exec(operand);
  if (!m) return false;
  return m[2] !== undefined ? readableLiteral(m[1], m[2]) : readableLiteral('', m[4]);
}

/** Index of the `;` ending the statement at `from`, skipping single- and dollar-quoted text; -1 if none. */
function statementEnd(text, from) {
  for (let i = from; i < text.length; i += 1) {
    if (text[i] === "'") { i = quotedEnd(text, i) - 1; continue; }
    const tag = tagAt(text, i);
    if (tag) {
      const close = text.indexOf(tag[0], i + tag[0].length);
      if (close === -1) return -1;
      i = close + tag[0].length - 1;
    } else if (text[i] === ';') return i;
  }
  return -1;
}

const FORMAT_OPERAND = new RegExp(String.raw`^\s*format\s*\(\s*(e?'(?:[^']|'')*'|(\$[A-Za-z_]*\$)[\s\S]*?\2)\s*(?:,([\s\S]*))?\)\s*(?:using\b[\s\S]*)?$`, 'i');
const CREATE_NEXT = /^create\s+(?:or\s+replace\s+)?(?:policy|(?:unique\s+)?index|trigger|function|schema|extension|type|view|sequence|role)\b/i;

const PROTECTED_OBJECT_DDL = /\b(?:create|alter|drop)\s+(?:or\s+replace\s+)?(?:recursive\s+)?(?:function|procedure|routine|view|rule|schema|owned)\b/i;
/** One format() placeholder prefix: `%`, optional `n$` position, optional `-` flag, optional width (`10`, `*`, `*n$`). */
const FMT = String.raw`%(?:\d+\$)?-?(?:\*(?:\d+\$)?|\d+)?`;
// `INTO [TEMP] [TABLE] %I`, `INTO %I.%I`, `DROP [COLUMN] [IF EXISTS] %I`, `RENAME [COLUMN] %I`.
const SENSITIVE_PLACEHOLDER = new RegExp(String.raw`\binto\s+(?:(?:temp|temporary|unlogged)\s+)?(?:table\s+)?(?:${FMT}[IL]|(?:[\w$"]+\s*\.\s*)${FMT}[IL])|\bdrop\s+(?:column\s+)?(?:if\s+exists\s+)?${FMT}[IL]|\brename\s+(?:column\s+)?${FMT}[IL]`, 'i');
const FORMAT_LITERAL_ARG = /^(?:e?'((?:[^']|'')*)'|(-?\d+(?:\.\d+)?))$/i;

/**
 * `format(template, args)` with every placeholder replaced by its literal argument, or null when an argument is not a
 * plain literal (a variable, a call) or a placeholder cannot be matched to one. `%I`/`%L` quoting is not applied: the
 * guards accept quoted and bare names alike, so the expansion only has to put the real name where the placeholder was.
 */
function expandFormat(template, argsText) {
  const args = topLevelItems(foldConcat(argsText)).map((a) => a.trim()).filter((a) => a !== '');
  const values = args.map((a) => {
    const lit = FORMAT_LITERAL_ARG.exec(a);
    if (lit === null) return null;
    // E'h\x31' spells a name the text does not show: not a literal the lint can read.
    if (lit[1] !== undefined && !readableLiteral(/^e/i.test(a), lit[1])) return null;
    return lit[1] !== undefined ? lit[1].replace(/''/g, "'") : lit[2];
  });
  let next = 0;
  let failed = false;
  const out = template.replace(/%(?:(\d+)\$)?(-?)(?:(\*)(?:(\d+)\$)?|\d+)?([ILs%])/g, (all, position, _flag, star, widthPosition, kind) => {
    if (kind === '%') return '%';
    // `*` takes the width from an argument (the next one, or `*n$`); it is consumed before the value.
    if (star !== undefined) { if (widthPosition === undefined) next += 1; }
    const at = position === undefined ? next++ : Number(position) - 1;
    if (values[at] === undefined || values[at] === null) { failed = true; return all; }
    return values[at];
  });
  return failed ? null : out;
}

/**
 * The one dynamic shape the lint understands: `format('<literal>', args)` whose
 * literal never starts a table (every CREATE is followed by an allowlisted
 * non-table object, no FOREIGN/IMPORT, no placeholder glued to a word) and
 * whose arguments never spell CREATE/FOREIGN/IMPORT. Anything else is opaque.
 */
function safeFormatOperand(operand, relaxed = false) {
  const m = FORMAT_OPERAND.exec(operand);
  if (!m) return false;
  const lit = m[2] ? m[1].slice(m[2].length, -m[2].length) : m[1].replace(/^e/i, '').slice(1, -1).replace(/''/g, "'");
  if (!readableLiteral(!m[2] && /^e/i.test(m[1]), lit)) return false;
  const formatArgs = topLevelItems(foldConcat(m[3] ?? '')).map((a) => a.trim());
  // A literal argument is decoded where it is read (a string with backslash escapes or a comment marker is not
  // plain); a dollar-quoted, call or variable argument is not a literal at all.
  const plainArg = (a) => {
    const lit = /^(e?)'((?:[^']|'')*)'$/i.exec(a);
    return lit !== null ? readableLiteral(lit[1], lit[2]) : /^-?\d+(?:\.\d+)?$/.test(a);
  };
  const allPlain = formatArgs.every(plainArg);
  // %s splices raw text: a variable (or E'\u..' / dollar-quoted) argument can spell any statement, so it is refused
  // in every template. That includes a tail after `;`, which the guards never see.
  if (!relaxed && new RegExp(`${FMT}s`).test(lit) && !allPlain) return false;
  // R-E items 1, 3 and 4: a placeholder that a variable fills must not name a SELECT INTO target, a dropped or renamed
  // column (`DROP tenant_id`), or a function, view, rule or schema the guards then cannot see.
  if (!relaxed && !allPlain && (SENSITIVE_PLACEHOLDER.test(lit) || (PROTECTED_OBJECT_DDL.test(lit) && new RegExp(`${FMT}[IL]`).test(lit)))) return false;
  if (PROTECTED_OBJECT_DDL.test(lit) && expandFormat(lit, m[3] ?? '') === null) return false;
  // Only %s splices raw text; %I and %L quote what they insert and cannot spell a keyword.
  if (/\b(?:foreign|import)\b/i.test(lit) || new RegExp(`[A-Za-z]${FMT}s|${FMT}s[A-Za-z]`).test(lit)) return false;
  if (new RegExp(`${FMT}s\\s+(?:\\w+\\s+)*?table\\b`, 'i').test(lit)) return false;
  const creates = lit.match(/\bcreate\b/gi) ?? [];
  const allowed = lit.split(/(?=\bcreate\b)/i).filter((c) => CREATE_NEXT.test(c));
  if (creates.length !== allowed.length || /creat\s*$/i.test(lit)) return false;
  const args = foldConcat(m[3] ?? '');
  const argLiterals = (args.match(/'(?:[^']|'')*'/g) ?? []).join(' ').replace(/[^A-Za-z]/g, '');
  return !/create|foreign|import|table/i.test(argLiterals) && !/\b(?:chr|decode|convert_from|translate|reverse|overlay|concat|concat_ws|replace|format)\s*\(/i.test(maskQuoted(args));
}

/**
 * True when a DO body runs an `EXECUTE` whose operand is not one plain string
 * literal (`concat()`, `concat_ws()`, `format()`, `replace()`, a variable...).
 * Such text can assemble `CREATE TABLE` in ways no static fold can follow, so
 * the replay cannot vouch for it. `EXECUTE FUNCTION/PROCEDURE` (triggers) and
 * `GRANT EXECUTE` are not dynamic SQL.
 */
function hasNonLiteralExecute(body, relaxed = false) {
  const masked = maskQuoted(body);
  const keyword = /(?<![\w$])execute\b(?!\s+(?:function|procedure)\b)/gi;
  let hit;
  while ((hit = keyword.exec(masked)) !== null) {
    const before = masked.slice(Math.max(0, hit.index - 40), hit.index);
    if (/\b(?:grant|revoke)\s+(?:\w+\s*,\s*)*$/i.test(before)) continue;
    const end = statementEnd(body, hit.index + hit[0].length);
    const operand = body.slice(hit.index + hit[0].length, end === -1 ? undefined : end);
    if (isPlainLiteralOperand(operand) || safeFormatOperand(operand, relaxed)) continue;
    // Fail closed (round 37): an operand that is not one plain literal (variable,
    // call, concatenation) cannot be positively classified, whatever it spells.
    return true;
  }
  return false;
}

/**
 * Does a function, DO block or EXECUTE text nested in `statement` run a
 * `SELECT ... INTO <table>`? That creates a table the replay never sees. In a
 * PL/pgSQL body a bare `SELECT ... INTO var` is an assignment, so only the text
 * a literal EXECUTE runs and the body of a non-PL/pgSQL (SQL) function count.
 * Depth beyond the walk limit fails closed.
 */
function nestedSelectInto(statement, kind, depth) {
  if (depth > 6) return true;
  if (kind === 'sql' || kind === 'dynamic') {
    const into = SELECT_INTO.exec(blankStrings(effectiveStatement(statement)));
    if (into && !into[1]) return true;
  }
  const isFunction = FUNCTION_DDL.test(statement);
  const bodies = [doBodyOf(statement), ...functionBodies(statement)].filter((b) => b !== null);
  // The language is read from the header only: a body that merely says `language plpgsql` must not downgrade it.
  const header = maskQuoted(bodies.reduce((text, body) => text.split(body).join(''), statement));
  const bodyKind = isFunction && !/\blanguage\s+'?plpgsql\b/i.test(header) ? 'sql' : 'plpgsql';
  return bodies.some((body) => splitStatements(foldConcat(body)).some((inner) => {
    if (nestedSelectInto(inner, bodyKind, depth + 1)) return true;
    const text = executedText(inner);
    return text !== null && splitStatements(foldConcat(stripComments(text))).some((dynamic) => nestedSelectInto(dynamic, 'dynamic', depth + 1));
  }));
}

/**
 * DDL the replay cannot see, so it cannot vouch for it. Fail closed: a table
 * built by `EXECUTE` inside a DO block, or by any function/procedure body, has
 * no static CREATE TABLE statement to check for RLS. Write literal DDL instead.
 */
export function opaqueDdl(sql, relaxedFormat = false) {
  const found = [];
  for (const statement of splitStatements(stripComments(sql))) {
    if (FOREIGN_TABLE.test(foldConcat(statement))) {
      found.push('CREATE FOREIGN TABLE or IMPORT FOREIGN SCHEMA (a foreign table cannot carry RLS)');
    }
    if (FUNCTION_DDL.test(statement) && ANY_CREATE_TABLE.test(statement)) {
      found.push('CREATE TABLE inside a function or procedure body');
    }
    if (CREATE_SCHEMA.test(statement) && ANY_CREATE_TABLE.test(statement)) {
      found.push('CREATE TABLE nested inside CREATE SCHEMA');
    }
    if (nestedSelectInto(statement, 'top', 0)) {
      found.push('SELECT INTO a table inside a function body or EXECUTE text (the replay cannot see it)');
    }
    if (DO_START.test(statement) && doBodyOf(statement) === null) {
      found.push('DO block in a form the lint cannot read (unrecognised LANGUAGE or body quoting)');
    }
    if (DO_QUOTED_ESCAPED.test(statement)) found.push('DO block with an escaped E\'...\' body (backslash escapes hide statements)');
    const isFunction = FUNCTION_DDL.test(statement);
    const body = isFunction ? functionBodyText(statement) : doBodyOf(statement);
    if (body !== null && /\bexecute\b/i.test(body) && (holdsCreateTableText(foldConcat(body)) || hasNonLiteralExecute(foldConcat(body), relaxedFormat))) {
      found.push(`dynamic or non-literal EXECUTE inside a ${isFunction ? 'function or procedure body' : 'DO block'}`);
    }
  }
  return found;
}

// DDL whose effect is to remove or loosen protection. If it cannot be replayed
// the lint would keep trusting a policy or RLS flag that no longer holds.
const PROTECTION_DDL = [
  ['DROP POLICY', /\bdrop\s+policy\b/i],
  ['DISABLE ROW LEVEL SECURITY', /\bdisable\s+row\s+level\s+security\b/i],
  ['ALTER POLICY', /\balter\s+policy\b/i],
  ['RENAME', /\balter\s+table\b[\s\S]*?\brename\b/i],
  ['SET SCHEMA', /\bset\s+schema\b/i],
  ['DROP TABLE', /\bdrop\s+table\b/i],
  ['DROP COLUMN tenant_id', /\bdrop\s+column\b[\s\S]*?\btenant_id\b/i],
  ['DROP tenant_id (COLUMN keyword omitted)', DROP_TENANT_COLUMN],
];
const PLACEHOLDER = new RegExp(`${FMT}[ILs]|\\|\\|`);

/**
 * Protection-removing DDL the replay cannot follow: any such statement inside a
 * function/procedure body (never replayed), or built dynamically inside a DO
 * block (`format()` placeholders or non-literal `||` concatenation), and a
 * dynamic CREATE POLICY that is open. Literal DDL in a DO block is replayed and
 * is not reported here.
 */
export function dynamicProtectionDdl(sql) {
  const found = [];
  for (const statement of splitStatements(stripComments(sql))) {
    const isFunction = FUNCTION_DDL.test(statement);
    const body = isFunction ? statement : doBodyOf(statement);
    if (body === null || (!isFunction && !/\bexecute\b/i.test(body))) continue;
    for (const piece of splitStatements(foldConcat(body))) {
      for (const [label, re] of PROTECTION_DDL) {
        const at = piece.search(re);
        if (at !== -1 && (isFunction || PLACEHOLDER.test(piece))) {
          found.push(`${isFunction ? 'function-body' : 'dynamic'} ${label}`);
        }
      }
      const policy = /\bcreate\s+policy\b/i.exec(piece);
      if (policy && (isFunction || PLACEHOLDER.test(piece)) && definitionIsOpen(policyClauses(piece.slice(policy.index)))) {
        found.push(`${isFunction ? 'function-body' : 'dynamic'} open CREATE POLICY`);
      }
    }
  }
  return [...new Set(found)];
}

/**
 * A permissive policy whose predicate is a literal `true` grants every row to
 * its roles. Policies limited to service_role (which bypasses RLS anyway) do
 * not count; everything else, including an omitted TO clause (PUBLIC), does.
 */
export function isOpenPolicy(statement) {
  const head = CREATE_POLICY.exec(statement);
  return definitionIsOpen(policyClauses(head ? statement.slice(head[0].length) : statement));
}

/**
 * One quote-aware pass over `text`: `onRun(kind, run)` replaces each single-quoted (E-string aware), dollar-quoted
 * or double-quoted run; everything else is copied. Regexes over a quote-unaware
 * view of the text let `E'\\''`, `$$...$$` and `"c) with (...)"` hide or spoof keywords.
 */
function mapLiterals(text, onRun) {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === "'" || c === '"') {
      const end = quotedEnd(text, i);
      out += onRun(c === "'" ? 'single' : 'double', text.slice(i, end));
      i = end;
    } else if (c === '$' && tagAt(text, i)) {
      const tag = tagAt(text, i)[0];
      const close = text.indexOf(tag, i + tag.length);
      const end = close === -1 ? text.length : close + tag.length;
      out += onRun('dollar', text.slice(i, end));
      i = end;
    } else { out += c; i += 1; }
  }
  return out;
}

/** Single- and dollar-quoted text replaced by `''` (double-quoted identifiers kept), however the literal is escaped. */
const blankStrings = (text) => mapLiterals(text, (kind, run) => (kind === 'double' ? run : "''"));

/** Same-length copy with the contents of every quoted run (single, double, dollar) replaced by `_`. */
const maskLiterals = (text) => mapLiterals(text, (kind, run) => {
  const open = kind === 'dollar' ? run.indexOf('$', 1) + 1 : 1;
  const closed = run.length >= 2 * open && run.endsWith(run.slice(0, open));
  const tail = closed ? open : 0;
  return run.slice(0, open) + '_'.repeat(Math.max(0, run.length - open - tail)) + run.slice(run.length - tail);
});

/**
 * The statement that actually runs, with the wrappers that do not change what
 * it creates removed: `EXPLAIN [ANALYZE] [(options)] <stmt>` executes <stmt>
 * (CREATE TABLE AS, SELECT INTO), and `WITH ... SELECT ... INTO t` is a
 * SELECT INTO behind its CTE list. Fail closed: EXPLAIN without ANALYZE is
 * replayed as if it ran, which can only add a check, never hide one.
 */
export function effectiveStatement(statement) {
  let e = statement.trim();
  for (;;) {
    const explain = /^explain\b\s*/i.exec(e);
    if (!explain) break;
    e = e.slice(explain[0].length);
    if (e.startsWith('(')) e = e.slice(balancedBody(e, 0).length + 2).trim();
    else e = e.replace(/^(?:(?:analyze|analyse|verbose)\b\s*)+/i, '');
  }
  if (/^with\b/i.test(e)) {
    const at = topLevelIndex(maskQuoted(e), 'select');
    const other = topLevelIndex(maskQuoted(e), 'insert|update|delete|merge');
    if (at !== -1 && (other === -1 || at < other)) e = e.slice(at);
  }
  return e;
}

/** Replay migrations -> Map<publicTableName, state>. `files` is [{name, sql}]. */
export function replayChain(files) {
  const all = new Map(); // `${schema}.${name}` -> state, every schema, so SET SCHEMA can move it
  const keyOf = (q) => `${q.schema}.${q.name}`;
  const lookup = (q) => all.get(keyOf(q));
  const move = (from, to) => {
    const state = all.get(keyOf(from));
    if (!state) return;
    all.delete(keyOf(from));
    all.set(keyOf(to), state);
  };
  const create = (q, file, tenant, path = []) => {
    if (all.has(keyOf(q))) return; // IF NOT EXISTS re-create is a no-op
    all.set(keyOf(q), { createdIn: file, tenant, rls: false, defs: new Map(), path: path.map((c) => c.id) });
  };
  for (const { name: file, sql } of [...files].sort((a, b) => a.name.localeCompare(b.name))) {
    for (const { text: raw, conds } of statementsOf(sql)) {
      const statement = effectiveStatement(raw);
      const conditional = conds.length > 0;
      if (CREATE_TEMP.test(statement)) continue;
      let m = CREATE_TABLE.exec(statement);
      if (m) {
        const q = parseQName(m[1]);
        const rest = statement.slice(m[0].length);
        const parentNames = [];
        const partition = new RegExp(`^partition\\s+of\\s+(${QNAME})`, 'i').exec(rest);
        if (partition) parentNames.push(partition[1]);
        const inherits = /\binherits\s*\(([^)]*)\)/i.exec(rest);
        if (inherits) parentNames.push(...inherits[1].split(','));
        const parentTenant = parentNames.some((p) => lookup(parseQName(p.trim()))?.tenant === true);
        let tenant = parentTenant;
        const asAt = rest.trim().startsWith('(') || partition ? -1 : topLevelIndex(maskQuoted(rest), 'as');
        if (asAt !== -1) {
          tenant = parentTenant || selectYieldsTenant(rest.slice(asAt + 2), (src) => lookup(src)?.tenant === true);
        } else if (!partition) {
          const open = statement.indexOf('(', m[0].length);
          const items = open === -1 ? [] : topLevelItems(balancedBody(statement, open));
          // `LIKE public.src` copies src's columns, including tenant_id.
          const likeTenant = items.some((item) => {
            const like = new RegExp(`^like\\s+(${QNAME})`, 'i').exec(item);
            return like ? lookup(parseQName(like[1]))?.tenant === true : false;
          });
          const cols = open === -1 ? [] : columnNames(balancedBody(statement, open));
          tenant = cols.includes('tenant_id') || likeTenant || parentTenant;
        }
        create(q, file, tenant, conds);
        continue;
      }
      m = SELECT_INTO.exec(blankStrings(statement));
      if (m) {
        if (!m[1]) create(parseQName(m[2]), file, selectYieldsTenant(statement, (src) => lookup(src)?.tenant === true), conds);
        continue;
      }
      m = ALTER_TABLE.exec(statement);
      if (m) {
        const q = parseQName(m[1]);
        const state = lookup(q);
        const actions = m[2];
        const renamed = new RegExp(`^rename\\s+to\\s+(${IDENT})\\s*$`, 'i').exec(actions.trim());
        if (renamed && conditional) continue; // unprovable move: keep checking under the old name
        if (renamed) { move(q, { schema: q.schema, name: unquote(renamed[1]) }); continue; }
        const moved = new RegExp(`^set\\s+schema\\s+(${IDENT})\\s*$`, 'i').exec(actions.trim());
        if (moved && conditional) continue;
        if (moved) { move(q, { schema: unquote(moved[1]), name: q.name }); continue; }
        if (!state) continue;
        const column = new RegExp(`^rename\\s+(?:column\\s+)?(?!constraint\\b)(${IDENT})\\s+to\\s+(${IDENT})\\s*$`, 'i').exec(actions.trim());
        if (column) {
          // A conditional rename away may run: fail closed, the table then needs a control-plane exemption.
          if (unquote(column[1]) === 'tenant_id') state.tenant = false;
          // Only an unconditional rename proves the column; a conditional one may never run.
          if (unquote(column[2]) === 'tenant_id' && !conditional) state.tenant = true;
          continue;
        }
        // Keywords inside a string literal (`DEFAULT 'ENABLE ROW LEVEL SECURITY'`) are data.
        const code = blankStrings(actions);
        if (/\benable\s+row\s+level\s+security\b/i.test(code) && branchesRun(conds, state, q.name)) state.rls = true;
        if (/\bdisable\s+row\s+level\s+security\b/i.test(code)) state.rls = false;
        if (new RegExp(`\\badd\\s+column\\s+(?:if\\s+not\\s+exists\\s+)?"?tenant_id"?\\b`, 'i').test(code) && !conditional) {
          state.tenant = true; // a conditional ADD COLUMN may never run, so it proves nothing
        }
        // A DROP inside an IF branch may run (`IF true THEN ... DROP COLUMN tenant_id`): fail closed, treat it as run.
        if (DROP_TENANT_COLUMN.test(code)) state.tenant = false;
        continue;
      }
      m = CREATE_POLICY.exec(statement);
      if (m) {
        // A conditional CREATE POLICY may never run, so it cannot vouch for the table,
        // except under the idempotency idiom `IF NOT EXISTS (SELECT .. FROM pg_policy ..)`.
        const target = lookup(parseQName(m[2]));
        if (target && branchesRun(conds, target, parseQName(m[2]).name, unquote(m[1]))) {
          target.defs.set(unquote(m[1]), policyClauses(statement.slice(m[0].length)));
        }
        continue;
      }
      m = DROP_POLICY.exec(statement);
      if (m) {
        lookup(parseQName(m[2]))?.defs.delete(unquote(m[1]));
        continue;
      }
      m = ALTER_POLICY.exec(statement);
      if (m) {
        const defs = lookup(parseQName(m[2]))?.defs;
        const name = unquote(m[1]);
        const renamed = new RegExp(`^rename\\s+to\\s+(${IDENT})\\s*$`, 'i').exec(m[3].trim());
        if (renamed) {
          const def = defs?.get(name);
          if (def && defs.delete(name)) defs.set(unquote(renamed[1]), def);
        } else if (defs?.has(name)) {
          // ALTER POLICY may change TO / USING / WITH CHECK; keep the rest.
          const next = { ...defs.get(name), ...policyClauses(m[3]) };
          if (!conditional || definitionIsOpen(next)) defs.set(name, next);
        }
        continue;
      }
      m = DROP_TABLE.exec(statement);
      if (m) {
        for (const part of m[1].split(',')) {
          const dropped = parseQName(part.trim());
          if (dropRuns(conds, dropped.name)) all.delete(keyOf(dropped));
        }
      }
    }
  }
  const tables = new Map();
  for (const [key, state] of all) {
    if (key.startsWith('public.')) tables.set(key.slice('public.'.length), state);
  }
  return tables;
}

/** Classify the replayed chain against the allowlist. Pure. */
export function findViolations(tables, allowlist) {
  const allowed = new Map(allowlist.map((entry) => [entry.table, entry]));
  const violations = [];
  for (const [table, state] of tables) {
    if (!state.rls) violations.push({ table, problem: 'no-rls' });
    else if (state.defs.size === 0) violations.push({ table, problem: 'no-policy' });
    if (state.tenant && [...state.defs.values()].some((def) => definitionIsOpen(def) || lacksTenantPredicate(def))) violations.push({ table, problem: 'open-policy' });
    if (!state.tenant && !allowed.has(table)) {
      violations.push({ table, problem: 'unclassified-no-tenant-id' });
    }
  }
  return violations.sort((a, b) =>
    a.table === b.table ? a.problem.localeCompare(b.problem) : a.table.localeCompare(b.table));
}

export function allowlistProblems(allowlist, tables) {
  const problems = [];
  const seen = new Set();
  for (const entry of allowlist) {
    const where = `allowlist entry ${JSON.stringify(entry.table)}`;
    if (typeof entry.table !== 'string' || seen.has(entry.table)) problems.push(`${where}: missing or duplicate table`);
    seen.add(entry.table);
    if (!CLASSES.includes(entry.class)) problems.push(`${where}: class must be one of ${CLASSES.join(', ')}`);
    if (typeof entry.reason !== 'string' || entry.reason.trim().length < 20) {
      problems.push(`${where}: reason must be a written justification (>= 20 chars)`);
    }
    if (entry.class === 'TENANT_CHILD_VIA_PARENT') {
      const parent = typeof entry.parent === 'string' ? tables.get(entry.parent) : undefined;
      if (!parent) problems.push(`${where}: TENANT_CHILD_VIA_PARENT needs a "parent" naming a replayed public table`);
      else if (!parent.tenant) problems.push(`${where}: parent ${JSON.stringify(entry.parent)} has no tenant_id`);
    } else if (entry.parent !== undefined) problems.push(`${where}: "parent" is only valid for TENANT_CHILD_VIA_PARENT`);
    const state = tables.get(entry.table);
    if (!state) problems.push(`${where}: table does not exist in the replayed chain (stale entry)`);
    else if (state.tenant) problems.push(`${where}: table has tenant_id, remove the exemption`);
  }
  return problems;
}

export function compareBaseline(violations, baseline) {
  const key = (v) => `${v.table}\u0000${v.problem}`;
  const current = new Set(violations.map(key));
  const known = new Set(baseline.map(key));
  return {
    added: violations.filter((v) => !known.has(key(v))),
    stale: baseline.filter((v) => !current.has(key(v))),
  };
}

// ------------------------------------------------------------------ main

function loadJson(file) {
  return JSON.parse(readFileSync(join(REPO_ROOT, file), 'utf8'));
}

function readMigrations() {
  // `--migrations-dir <path>` lets a mutation proof replay a scratch copy.
  const flag = process.argv.indexOf('--migrations-dir');
  const dir = flag === -1 ? join(REPO_ROOT, MIGRATIONS_DIR) : resolve(process.argv[flag + 1]);
  return readdirSync(dir)
    // Every .sql file is read, not only well-named ones: the Supabase CLI applies `^([0-9]+)_(.*)\.sql$`, so a name that
    // is not 14 digits would otherwise run unlinted. evaluateChain reports the badly named ones.
    .filter((f) => f.endsWith('.sql'))
    .map((f) => ({ name: f, sql: readFileSync(join(dir, f), 'utf8') }));
}

export function selftest() {
  const failures = [];
  const expect = (label, condition) => { if (!condition) failures.push(label); };
  const run = (sqlByFile, allow = []) => {
    const files = sqlByFile.map((sql, i) => ({ name: `2026010100000${i}_t.sql`, sql }));
    const tables = replayChain(files);
    return { tables, violations: findViolations(tables, allow) };
  };
  const probs = (r) => r.violations.map((v) => `${v.table}:${v.problem}`);

  // Negative (clean) cases.
  expect('tenant table + later RLS + policy is clean', probs(run([
    'CREATE TABLE public.a (id uuid, tenant_id uuid);',
    'ALTER TABLE public.a ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.a USING (tenant_id = public.get_user_tenant_id());',
  ])).length === 0);
  expect('quoted + IF NOT EXISTS + same migration is clean', probs(run([
    `CREATE TABLE IF NOT EXISTS "public"."Odd Name" ("tenant_id" uuid, x int);
     ALTER TABLE "public"."Odd Name" ENABLE ROW LEVEL SECURITY;
     CREATE POLICY "p q" ON "public"."Odd Name" FOR SELECT USING (tenant_id = public.get_user_tenant_id());`,
  ])).length === 0);
  expect('allowlisted control-plane table without tenant_id is clean', probs(run([
    `CREATE TABLE public.plans (id uuid);
     ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.plans USING (tenant_id = public.get_user_tenant_id());`,
  ], [{ table: 'plans' }])).length === 0);
  expect('non-public and temp tables are ignored', probs(run([
    'CREATE TABLE auth.x (id int); CREATE TEMP TABLE t (id int); CREATE TABLE audit.y (id int);',
  ])).length === 0);
  expect('dropped table is not required to have RLS', probs(run([
    'CREATE TABLE public.d (tenant_id uuid); DROP TABLE IF EXISTS public.d;',
  ])).length === 0);
  expect('comments and string literals do not create tables', probs(run([
    "-- CREATE TABLE public.c (id int);\n/* CREATE TABLE public.c2 (id int); */ SELECT 'CREATE TABLE public.c3 (id int)';",
  ])).length === 0);
  expect('rename carries RLS state', probs(run([
    `CREATE TABLE public.o (tenant_id uuid); ALTER TABLE public.o ENABLE ROW LEVEL SECURITY;
     CREATE POLICY p ON public.o USING (tenant_id = public.get_user_tenant_id()); ALTER TABLE public.o RENAME TO n;`,
  ])).length === 0);
  expect('LIKE inherits tenant_id from its source table', probs(run([
    `CREATE TABLE public.src (id int, tenant_id uuid); ALTER TABLE public.src ENABLE ROW LEVEL SECURITY;
     CREATE POLICY p ON public.src USING (tenant_id = public.get_user_tenant_id());
     CREATE TABLE IF NOT EXISTS public.cpy (LIKE public.src INCLUDING DEFAULTS);
     ALTER TABLE public.cpy ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.cpy USING (tenant_id = public.get_user_tenant_id());`,
  ])).length === 0);
  expect('tenant_id added later counts', probs(run([
    `CREATE TABLE public.l (id int); ALTER TABLE public.l ADD COLUMN tenant_id uuid;
     ALTER TABLE public.l ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.l USING (tenant_id = public.get_user_tenant_id());`,
  ])).length === 0);

  // Positive (violating) cases: each must be reported.
  expect('table without RLS is flagged', probs(run([
    'CREATE TABLE public.b (tenant_id uuid);',
  ])).includes('b:no-rls'));
  expect('RLS without a policy is flagged', probs(run([
    'CREATE TABLE public.c (tenant_id uuid); ALTER TABLE public.c ENABLE ROW LEVEL SECURITY;',
  ])).includes('c:no-policy'));
  expect('missing tenant_id without allowlist is flagged', probs(run([
    `CREATE TABLE public.e (id int); ALTER TABLE public.e ENABLE ROW LEVEL SECURITY;
     CREATE POLICY p ON public.e USING (tenant_id = public.get_user_tenant_id());`,
  ])).includes('e:unclassified-no-tenant-id'));
  const needsTenant = (t, body) => `CREATE TABLE public.${t} (id int, org uuid); ${body}
     ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.${t} USING (tenant_id = public.get_user_tenant_id());`;
  expect('conditional ADD COLUMN tenant_id does not prove the column', probs(run([
    needsTenant('ca', "DO $$ BEGIN IF EXISTS (SELECT 1) THEN ALTER TABLE public.ca ADD COLUMN tenant_id uuid; END IF; END $$;"),
  ])).includes('ca:unclassified-no-tenant-id'));
  expect('conditional RENAME COLUMN to tenant_id does not prove the column', probs(run([
    needsTenant('cr', "DO $$ BEGIN IF EXISTS (SELECT 1) THEN ALTER TABLE public.cr RENAME COLUMN org TO tenant_id; END IF; END $$;"),
  ])).includes('cr:unclassified-no-tenant-id'));
  expect('unconditional ADD/RENAME COLUMN tenant_id still proves the column', !probs(run([
    needsTenant('ua', 'ALTER TABLE public.ua ADD COLUMN tenant_id uuid;'),
    needsTenant('ur', 'ALTER TABLE public.ur RENAME COLUMN org TO tenant_id;'),
  ])).some((p) => p.endsWith('unclassified-no-tenant-id')));
  expect('quoted table without RLS is flagged', probs(run([
    'CREATE TABLE IF NOT EXISTS "public"."Q" ("tenant_id" uuid);',
  ])).includes('Q:no-rls'));
  expect('RLS then DISABLE is flagged', probs(run([
    `CREATE TABLE public.f (tenant_id uuid); ALTER TABLE public.f ENABLE ROW LEVEL SECURITY;
     CREATE POLICY p ON public.f USING (tenant_id = public.get_user_tenant_id()); ALTER TABLE public.f DISABLE ROW LEVEL SECURITY;`,
  ])).includes('f:no-rls'));
  expect('literal DDL inside a DO block is seen', probs(run([
    "DO $$ BEGIN IF NOT EXISTS (SELECT 1) THEN CREATE TABLE public.g (tenant_id uuid); END IF; END $$;",
  ])).includes('g:no-rls'));
  expect('unqualified CREATE TABLE is public', probs(run([
    'CREATE TABLE h (tenant_id uuid);',
  ])).includes('h:no-rls'));

  // Round-1 review regressions.
  const clean = (t) => `CREATE TABLE public.${t} (tenant_id uuid); ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.${t} USING (tenant_id = public.get_user_tenant_id());`;
  expect('DROP POLICY removes the only policy', probs(run([
    `${clean('dp')} DROP POLICY p ON public.dp;`,
  ])).includes('dp:no-policy'));
  expect('DROP POLICY IF EXISTS of another policy keeps coverage', probs(run([
    `${clean('dq')} DROP POLICY IF EXISTS other ON public.dq;`,
  ])).length === 0);
  expect('policy recreated after a drop is clean', probs(run([
    `${clean('dr')} DROP POLICY p ON public.dr; CREATE POLICY p2 ON public.dr USING (tenant_id = public.get_user_tenant_id());`,
  ])).length === 0);
  expect('policy rename keeps coverage', probs(run([
    `${clean('rn')} ALTER POLICY p ON public.rn RENAME TO p9;`,
  ])).length === 0);
  expect('DROP POLICY inside a DO block is replayed', probs(run([
    `${clean('dd')} DO $x$ BEGIN DROP POLICY p ON public.dd; END $x$;`,
  ])).includes('dd:no-policy'));
  expect('CREATE TABLE AS SELECT is seen', probs(run([
    'CREATE TABLE public.ctas AS SELECT 1 AS tenant_id;',
  ])).includes('ctas:no-rls'));
  expect('CREATE TABLE IF NOT EXISTS AS SELECT is seen', probs(run([
    'CREATE TABLE IF NOT EXISTS public.ctas2 AS SELECT 1 AS tenant_id;',
  ])).includes('ctas2:no-rls'));
  expect('SELECT INTO a new public table is seen', probs(run([
    'SELECT 1 AS tenant_id INTO public.si;',
  ])).includes('si:no-rls'));
  expect('SELECT INTO TEMP is ignored', probs(run([
    'SELECT 1 AS tenant_id INTO TEMP tmp_x;',
  ])).length === 0);
  expect('SELECT INTO inside a string literal is ignored', probs(run([
    "SELECT 'x into public.fake' AS note;",
  ])).length === 0);
  expect('DO block with a digit in the dollar tag is scanned', probs(run([
    'DO $f1$ BEGIN CREATE TABLE public.tagged (tenant_id uuid); END $f1$;',
  ])).includes('tagged:no-rls'));
  expect('dollar-quoted body with a digit tag hides no semicolons', probs(run([
    "CREATE FUNCTION public.fn() RETURNS void AS $b2$ BEGIN CREATE TABLE public.inner_t (id int); END $b2$ LANGUAGE plpgsql; CREATE TABLE public.after_fn (tenant_id uuid);",
  ])).includes('after_fn:no-rls'));
  expect('IF false branch does not count as RLS evidence', probs(run([
    `CREATE TABLE public.dead (tenant_id uuid);
     DO $$ BEGIN IF false THEN ALTER TABLE public.dead ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.dead USING (tenant_id = public.get_user_tenant_id()); END IF; END $$;`,
  ])).includes('dead:no-rls'));
  expect('ELSE of IF false is live evidence', probs(run([
    `CREATE TABLE public.alive (tenant_id uuid);
     DO $$ BEGIN IF false THEN NULL; ELSE ALTER TABLE public.alive ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.alive USING (tenant_id = public.get_user_tenant_id()); END IF; END $$;`,
  ])).length === 0);
  expect('IF cond THEN branch after a dead one is live', probs(run([
    `CREATE TABLE public.live2 (tenant_id uuid);
     DO $$ BEGIN IF false THEN NULL; END IF; ALTER TABLE public.live2 ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.live2 USING (tenant_id = public.get_user_tenant_id()); END $$;`,
  ])).length === 0);
  expect('nested IF false keeps the outer branch dead across an inner ELSE', probs(run([
    `CREATE TABLE public.nest (tenant_id uuid);
     DO $$ BEGIN IF false THEN IF x THEN NULL; ELSE NULL; END IF; ALTER TABLE public.nest ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.nest USING (tenant_id = public.get_user_tenant_id()); END IF; END $$;`,
  ])).includes('nest:no-rls'));
  expect('SET SCHEMA away from public drops the table from the lint', probs(run([
    'CREATE TABLE public.mv (tenant_id uuid); ALTER TABLE public.mv SET SCHEMA archive;',
  ])).length === 0);
  expect('SET SCHEMA into public brings the table under the lint', probs(run([
    'CREATE TABLE staging.mv2 (tenant_id uuid); ALTER TABLE staging.mv2 SET SCHEMA public;',
  ])).includes('mv2:no-rls'));
  expect('partitioned parent without RLS is flagged', probs(run([
    'CREATE TABLE public.pt (id int, tenant_id uuid) PARTITION BY LIST (tenant_id);',
  ])).includes('pt:no-rls'));
  expect('partition child without RLS is flagged', probs(run([
    `CREATE TABLE public.pp (id int, tenant_id uuid) PARTITION BY LIST (tenant_id);
     CREATE TABLE public.pp_1 PARTITION OF public.pp FOR VALUES IN ('a');`,
  ])).includes('pp_1:no-rls'));
  expect('partition child inherits tenant_id from its parent', !probs(run([
    `CREATE TABLE public.pq (id int, tenant_id uuid) PARTITION BY LIST (tenant_id);
     CREATE TABLE public.pq_1 PARTITION OF public.pq FOR VALUES IN ('a');
     ALTER TABLE public.pq_1 ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.pq_1 USING (tenant_id = public.get_user_tenant_id());`,
  ])).includes('pq_1:unclassified-no-tenant-id'));
  expect('INHERITS child takes the parent tenant_id', !probs(run([
    `CREATE TABLE public.ih (tenant_id uuid);
     CREATE TABLE public.ih_c () INHERITS (public.ih);
     ALTER TABLE public.ih_c ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.ih_c USING (tenant_id = public.get_user_tenant_id());`,
  ])).includes('ih_c:unclassified-no-tenant-id'));

  // Round-3 review: single-quoted DO bodies and dynamic DDL.
  expect('single-quoted DO body is replayed', probs(run([
    "DO 'BEGIN CREATE TABLE public.sq (tenant_id uuid); END';",
  ])).includes('sq:no-rls'));
  expect('single-quoted DO body with LANGUAGE and doubled quotes is replayed', probs(run([
    "DO LANGUAGE plpgsql 'BEGIN CREATE TABLE public.sq2 (tenant_id uuid); PERFORM ''x''; END';",
  ])).includes('sq2:no-rls'));
  expect('single-quoted DO body can supply RLS evidence', probs(run([
    `CREATE TABLE public.sq3 (tenant_id uuid);
     DO 'BEGIN ALTER TABLE public.sq3 ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.sq3 USING (tenant_id = public.get_user_tenant_id()); END';`,
  ])).length === 0);
  expect('EXECUTE format CREATE TABLE in a DO block is refused', opaqueDdl(
    "DO $$ BEGIN EXECUTE format('CREATE TABLE public.%I (tenant_id uuid)', 'dyn'); END $$;").length === 1);
  expect('EXECUTE CREATE TABLE in a single-quoted DO block is refused', opaqueDdl(
    "DO 'BEGIN EXECUTE ''CREATE TABLE public.dyn2 (id int)''; END';").length === 1);
  expect('CREATE TABLE inside a function body is refused', opaqueDdl(
    'CREATE OR REPLACE FUNCTION public.mk() RETURNS void AS $f$ BEGIN CREATE TABLE public.fn_t (id int); END $f$ LANGUAGE plpgsql;').length === 1);
  expect('CREATE TEMP TABLE in a function body is not refused', opaqueDdl(
    'CREATE FUNCTION public.tmp() RETURNS void AS $f$ BEGIN CREATE TEMP TABLE scratch (id int); END $f$ LANGUAGE plpgsql;').length === 0);
  expect('literal DDL in a DO block is not refused', opaqueDdl(
    'DO $$ BEGIN CREATE TABLE public.lit (tenant_id uuid); END $$;').length === 0);
  expect('opaque DDL is reported by evaluateChain', evaluateChain([{
    name: '20260101000000_dyn.sql',
    sql: "DO $$ BEGIN EXECUTE 'CREATE TABLE public.d1 (id int)'; END $$;",
  }], [], []).problems.some((p) => p.includes('cannot be replayed')));

  // Round-6 review: an always-true policy is not coverage; schema-nested tables fail closed.
  const openOn = (table, policy) => probs(run([
    `CREATE TABLE public.${table} (tenant_id uuid); ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY; ${policy}`,
  ]));
  expect('USING (true) for authenticated on a tenant table is flagged',
    openOn('op1', 'CREATE POLICY p ON public.op1 FOR ALL TO authenticated USING (true);').includes('op1:open-policy'));
  expect('WITH CHECK (true) with no TO clause is flagged',
    openOn('op2', 'CREATE POLICY p ON public.op2 FOR INSERT WITH CHECK (true);').includes('op2:open-policy'));
  expect('a service_role-only USING (true) policy is not open',
    openOn('op3', 'CREATE POLICY p ON public.op3 TO service_role USING (true) WITH CHECK (true);').length === 0);
  expect('an explicit deny policy USING (false) is not open',
    openOn('op4', 'CREATE POLICY p ON public.op4 FOR ALL USING (false);').length === 0);
  expect('a RESTRICTIVE USING (true) policy is not open',
    openOn('op5', 'CREATE POLICY p ON public.op5 AS RESTRICTIVE FOR ALL USING (true);').length === 0);
  expect('dropping the open policy clears the flag',
    openOn('op6', 'CREATE POLICY p ON public.op6 USING (true); DROP POLICY p ON public.op6; CREATE POLICY q ON public.op6 USING (false);').length === 0);
  expect('renaming an open policy keeps it open',
    openOn('op7', 'CREATE POLICY p ON public.op7 USING (true); ALTER POLICY p ON public.op7 RENAME TO p2;').includes('op7:open-policy'));
  expect('a global table with an open read policy is not flagged',
    probs(run([
      `CREATE TABLE public.ref (id int); ALTER TABLE public.ref ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON public.ref FOR SELECT USING (true);`,
    ], [{ table: 'ref' }])).length === 0);
  expect('CREATE SCHEMA ... CREATE TABLE is refused',
    opaqueDdl('CREATE SCHEMA IF NOT EXISTS public CREATE TABLE sn (tenant_id uuid);').length === 1);
  expect('CREATE SCHEMA without nested tables is not refused',
    opaqueDdl('CREATE SCHEMA IF NOT EXISTS archive;').length === 0);

  // Floors and ceiling, driven through the same evaluateChain the real run uses.
  const synth = (count, tablesPerFile) => Array.from({ length: count }, (_, i) => ({
    name: `20260101${String(i).padStart(6, '0')}_s.sql`,
    sql: Array.from({ length: tablesPerFile }, (_, k) => clean(`t${i}_${k}`)).join('\n'),
  }));
  const floorProblems = (files) => evaluateChain(files, [], []).problems.filter((p) => /scanned only|replayed only/.test(p));
  expect('too few migrations trips the migration floor',
    floorProblems(synth(1, MIN_PUBLIC_TABLES)).some((p) => p.includes('scanned only')));
  expect('exactly MIN_MIGRATIONS migrations clears the migration floor',
    !floorProblems(synth(MIN_MIGRATIONS, 2)).some((p) => p.includes('scanned only')));
  expect('too few tables trips the table floor',
    floorProblems(synth(MIN_MIGRATIONS, 1)).some((p) => p.includes('replayed only')));
  expect('exactly MIN_PUBLIC_TABLES tables clears the table floor',
    floorProblems(synth(MIN_MIGRATIONS, MIN_PUBLIC_TABLES / MIN_MIGRATIONS)).length === 0);
  const committed = loadJson(BASELINE_FILE).entries.length;
  expect('BASELINE_CEILING equals the committed baseline size', committed === BASELINE_CEILING);
  expect('baseline above the ceiling is refused', ceilingProblems(5, 4).length === 1);
  expect('baseline below the ceiling asks to lower it', ceilingProblems(3, 4).length === 1);
  expect('baseline at the ceiling is accepted', ceilingProblems(4, 4).length === 0);
  expect('evaluateChain reports a baseline above the ceiling',
    evaluateChain([], [], Array.from({ length: BASELINE_CEILING + 1 }, (_, i) => ({ table: `x${i}`, problem: 'no-rls' })))
      .problems.some((p) => p.includes('above its ceiling')));

  // Allowlist and baseline mechanics.
  const t = run(['CREATE TABLE public.k (tenant_id uuid);']).tables;
  expect('allowlist entry with tenant_id is rejected',
    allowlistProblems([{ table: 'k', class: 'GLOBAL_REFERENCE', reason: 'x'.repeat(30) }], t).length > 0);
  expect('allowlist entry with unknown class is rejected',
    allowlistProblems([{ table: 'k', class: 'ANYTHING', reason: 'x'.repeat(30) }], t).length > 0);
  expect('allowlist entry without reason is rejected',
    allowlistProblems([{ table: 'k', class: 'GLOBAL_REFERENCE', reason: '' }], t).length > 0);
  const withParent = run(['CREATE TABLE public.par (tenant_id uuid); CREATE TABLE public.kid (id int); CREATE TABLE public.root (id int);']).tables;
  const child = (parent) => ({ table: 'kid', class: 'TENANT_CHILD_VIA_PARENT', reason: 'x'.repeat(30), ...(parent ? { parent } : {}) });
  expect('child-via-parent with a tenant parent is accepted', allowlistProblems([child('par')], withParent).length === 0);
  expect('child-via-parent without a parent is rejected', allowlistProblems([child()], withParent).length === 1);
  expect('child-via-parent with a missing parent is rejected', allowlistProblems([child('nope')], withParent).length === 1);
  expect('child-via-parent whose parent lacks tenant_id is rejected', allowlistProblems([child('root')], withParent).length === 1);
  expect('parent on another class is rejected',
    allowlistProblems([{ ...child('par'), class: 'GLOBAL_REFERENCE' }], withParent).length === 1);
  const cmp = compareBaseline([{ table: 'n', problem: 'no-rls' }], [{ table: 'old', problem: 'no-rls' }]);
  expect('new violation is not absorbed by a baseline', cmp.added.length === 1);
  expect('fixed baseline entry is reported stale', cmp.stale.length === 1);
  return failures;
}

/**
 * Floors, allowlist, baseline and ceiling checks over a replayed chain. Pure
 * so the selftest can drive the same code path the real run uses.
 */
// Every function a policy the lint accepts relies on (AUTHORITY_FN_NAMES, BARE_CALLS): a redefinition can return true.
const AUTHORITY_FN_NAMES = 'is_platform_admin|is_org_admin|user_org_ids|user_has_role|can_admin_organization|can_manage_role_scope|can_manage_policy_template|is_active_conversation_participant|uid|jwt|role|current_setting'.split('|');
// A statement may start after `BEGIN`, `THEN` or a label inside a body, so shapes search for their keywords instead of anchoring at the piece start.
const AT_START = String.raw`(?<![\w$."])`;
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// An identifier as the lint matches it: unquoted names also match their double-quoted spelling; a name that needs
// quoting (upper case, a hyphen, a space) matches only the quoted form, with `"` doubled.
const SIMPLE_NAME = /^[a-z_\u0080-\uFFFF][a-z0-9_$\u0080-\uFFFF]*$/;
const identAlt = (name) => {
  const quoted = `"${escapeRegExp(name.replace(/"/g, '""'))}"`;
  return SIMPLE_NAME.test(name) ? `(?:${escapeRegExp(name)}(?![\\w$\\u0080-\\uFFFF])|${quoted})` : quoted;
};
const namesAlt = (names) => `(?:${names.map(identAlt).join('|')})`;
const SCHEMA_QUALIFIER = `(?:${IDENT}\\s*\\.\\s*)?`;
const RESOLVER_REDEFINE = new RegExp(`${AT_START}create\\s+(?:or\\s+replace\\s+)?function\\s+${SCHEMA_QUALIFIER}${namesAlt(['get_user_tenant_id'])}\\s*\\(`, 'i');
const AUTHORITY_REDEFINE_LABEL = 'redefinition of an authority function a policy relies on';
const ALTER_FN_LABEL = 'ALTER FUNCTION of a policy-relied-on function other than a volatility marker, or a RENAME onto its name';
const DROP_FN_LABEL = 'DROP FUNCTION of a policy-relied-on function (CASCADE also drops the policies that call it)';
/**
 * Redefine / ALTER / DROP shapes for a closed set of function names. `redefineNames` are the names whose CREATE is
 * refused; `guardedNames` (those plus the tenant resolver) are the names whose ALTER, RENAME-onto and DROP are refused.
 * Names are exact identifiers (as `policyPieceNames` reads them), matched in bare, quoted and schema-qualified forms.
 */
function functionGuards(redefineNames, guardedNames) {
  const redefineAlt = namesAlt(redefineNames);
  const guardedAlt = namesAlt(guardedNames);
  const redefine = new RegExp(`${AT_START}create\\s+(?:or\\s+replace\\s+)?(?:function|procedure)\\s+${SCHEMA_QUALIFIER}${redefineAlt}\\s*\\(`, 'i');
  const alter = new RegExp(`${AT_START}alter\\s+(?:function|procedure|routine)\\s+${SCHEMA_QUALIFIER}${guardedAlt}\\s*(?:\\([^)]*\\))?\\s*([\\s\\S]*)$`, 'i');
  const renameOnto = new RegExp(`${AT_START}alter\\s+(?:function|procedure|routine)\\b[\\s\\S]*?\\brename\\s+to\\s+${guardedAlt}\\s*$`, 'i');
  const drop = new RegExp(`${AT_START}drop\\s+(?:function|procedure|routine)\\s+(?:if\\s+exists\\s+)?([\\s\\S]*)$`, 'i');
  const dropItem = new RegExp(`(?:^|,)\\s*${SCHEMA_QUALIFIER}${guardedAlt}\\s*(?=\\(|,|$|cascade\\b|restrict\\b)`, 'i');
  return {
    redefine: (text) => redefine.test(blankStrings(text)),
    /** Only a volatility marker leaves a guarded function's result unchanged; every other ALTER (search_path, SECURITY, RENAME, SCHEMA...) is refused. */
    alter(text) {
      const code = blankStrings(text);
      if (renameOnto.test(code)) return true;
      const guarded = alter.exec(code);
      return guarded !== null && !/^(?:stable|volatile|immutable)\s*$/i.test(guarded[1].trim());
    },
    drop(text) {
      const dropped = drop.exec(blankStrings(text));
      return dropped !== null && dropItem.test(dropped[1].trim());
    },
  };
}
const AUTHORITY_GUARDS = functionGuards(AUTHORITY_FN_NAMES, [...AUTHORITY_FN_NAMES, 'get_user_tenant_id']);
const VIEW_WITH_HEAD = new RegExp(`^create\\s+(?:or\\s+replace\\s+)?(?:recursive\\s+)?view\\s+${QNAME}\\s*(?:\\([^)]*\\)\\s*)?with\\s*\\(([^)]*)\\)\\s*as\\b`, 'id');
const ALTER_VIEW = /(?<![\w$."])alter\s+view\b/i;
// ALTER TABLE accepts a view's reloptions too: Postgres runs `ALTER TABLE v SET (security_invoker = false)` on a view.
const ALTER_TABLE_INVOKER_OPTION = /(?<![\w$."])alter\s+table\b[\s\S]*?\b(?:set|reset)\s*\([^)]*\bsecurity_invoker\b/i;
const ALTER_VIEW_INVOKER_HEAD = new RegExp(`^alter\\s+(?:view|table)\\s+(?:if\\s+exists\\s+)?(?:only\\s+)?${QNAME}\\s+set\\s*\\(\\s*security_invoker\\s*(?:=\\s*(?:true|on|1)\\s*)?\\)\\s*$`, 'i');
const INVOKER_OPTION = /^security_invoker\s*(?:=\s*(?:true|on|1)\s*)?$/i;
/**
 * A plain view is refused unless it is created or altered with security_invoker = true: otherwise it runs as its owner
 * and reads tenant tables unscoped. Session-local TEMP views are not shared. Structure is read from the literal-masked
 * text (same length), so an `E'\''` string, a dollar quote or a quoted column name cannot hide or spoof a header;
 * every CREATE VIEW in the statement (CREATE SCHEMA nests several) is checked, not only the first.
 */
function unsafeView(text) {
  const masked = maskLiterals(text);
  const unquoteOptions = (from) => from.replace(/'(true|on|1)'/gi, '$1');
  const alterAt = /(?<![\w$."])alter\s+(?:view|table)\b/i.exec(masked);
  // `maskLiterals` blanks double-quoted identifiers, so a quoted option name (`SET ("security_invoker" = false)`)
  // is read from the string-blanked text, which keeps them. A quoted name never matches the invoker head: refused.
  if (ALTER_VIEW.test(masked) || ALTER_TABLE_INVOKER_OPTION.test(masked) || ALTER_TABLE_INVOKER_OPTION.test(blankStrings(text))) {
    return !(alterAt !== null && ALTER_VIEW_INVOKER_HEAD.test(unquoteOptions(text.slice(alterAt.index)).replace(/\s+/g, ' ')));
  }
  const creates = [...masked.matchAll(/(?<![\w$."])create\s+(?:or\s+replace\s+)?(?:(?:global\s+|local\s+)?(temp|temporary)\s+)?(?:recursive\s+)?view\b/gi)];
  return creates.some((create) => {
    if (create[1] !== undefined) return false;
    const head = VIEW_WITH_HEAD.exec(masked.slice(create.index));
    if (!head) return true;
    const [from, to] = head.indices[1];
    const named = unquoteOptions(text.slice(create.index + from, create.index + to)).split(',').map((o) => o.trim().replace(/\s+/g, ' ')).filter((o) => /^security_invoker\b/i.test(o));
    return named.length === 0 || named.some((o) => !INVOKER_OPTION.test(o));
  });
}
// Statement shapes that widen who can read or bypass rows. None is allowed in a
// migration (fail closed, round 37); the get_user_tenant_id() redefinitions
// already in the chain are grandfathered by file + sha256 and may only shrink.
const PRIVILEGE_SHAPES = [
  ['ALTER/CREATE ROLE ... BYPASSRLS', /\b(?:alter|create)\s+(?:role|user)\b[^;]*?(?<![\w])bypassrls\b/i],
  ['GRANT ALL ... TO anon/authenticated/PUBLIC', /\bgrant\s+all\b[^;]*?\bto\b[^;]*?\b(?:anon|authenticated|public)\b/i],
  ['NO FORCE ROW LEVEL SECURITY', /\bno\s+force\s+row\s+level\s+security\b/i],
  ['ALTER ... OWNER TO', /\balter\s+(?!default\b)[^;]*?\bowner\s+to\b/i],
  ['CREATE MATERIALIZED VIEW (cannot carry RLS)', /\bcreate\s+materialized\s+view\b/i],
  ['DROP SCHEMA or DROP OWNED (CASCADE removes every function and policy in it)', (text) => /(?<![\w$."])drop\s+(?:schema|owned)\b/i.test(blankStrings(text))],
  ['CREATE RULE (an ON SELECT "_RETURN" rule turns a table into an unscoped view)', (text) => /(?<![\w$."])create\s+(?:or\s+replace\s+)?rule\b/i.test(blankStrings(text))],
  ['redefinition of get_user_tenant_id()', (text) => RESOLVER_REDEFINE.test(blankStrings(text))],
  [AUTHORITY_REDEFINE_LABEL, AUTHORITY_GUARDS.redefine],
  [ALTER_FN_LABEL, AUTHORITY_GUARDS.alter],
  [DROP_FN_LABEL, AUTHORITY_GUARDS.drop],
  ['CREATE/ALTER VIEW without security_invoker = true (a view runs as its owner and bypasses RLS)', unsafeView],
];
export const TENANT_RESOLVER_LEGACY = Object.freeze({
  '20260117000008_comprehensive_rls.sql': '21f25d40586c4156ceaa0331f6b0231268118fd9fd0720147f9e4e2851dfb7d9',
  '20260119000006_fix_get_user_tenant_id.sql': '35fb74e54581501235dc82338736a5b47710ec51f93503094be0ac17822fadf7',
  '20260207000006_fix_get_user_tenant_id.sql': '3534f0f28bf4636e9b94740a8c48028aaf60a54439b8d0588fc71cba1d2088bf',
});

/** Function/procedure bodies: every `$tag$...$tag$` run and `AS '...'` literal of a CREATE FUNCTION/PROCEDURE statement. */
function functionBodies(statement) {
  if (!FUNCTION_DDL.test(statement)) return [];
  const out = [];
  for (let i = 0; i < statement.length; i += 1) {
    if (statement[i] === "'") { i = quotedEnd(statement, i) - 1; continue; }
    const tag = statement[i] === '$' ? tagAt(statement, i) : null;
    if (!tag) continue;
    const end = statement.indexOf(tag[0], i + tag[0].length);
    out.push(statement.slice(i + tag[0].length, end === -1 ? undefined : end));
    if (end === -1) break;
    i = end + tag[0].length - 1;
  }
  const quoted = /\bas\s+e?'((?:[^']|'')*)'/i.exec(statement);
  if (quoted) out.push(stripComments(quoted[1].replace(/''/g, "'")));
  return out;
}

/** Text an `EXECUTE` operand runs: its one plain literal, or the literal template of a format(); else null. */
function executedText(piece) {
  const keyword = /(?<![\w$])execute\b(?!\s+(?:function|procedure)\b)/i.exec(maskQuoted(piece));
  if (!keyword) return null;
  const operand = piece.slice(keyword.index + keyword[0].length);
  const plain = PLAIN_LITERAL_OPERAND.exec(operand);
  if (plain) return plain[2] !== undefined ? plain[2].replace(/''/g, "'") : plain[4];
  const format = FORMAT_OPERAND.exec(operand);
  if (!format) return null;
  const template = format[2] ? format[1].slice(format[2].length, -format[2].length) : format[1].replace(/^e/i, '').slice(1, -1).replace(/''/g, "'");
  return expandFormat(template, format[3] ?? '') ?? template;
}

/**
 * Every statement that can run: the top-level ones, the statements inside DO
 * and function bodies, and the text each literal EXECUTE runs, recursively.
 * Strings are kept; classifiers blank them, so only EXECUTE text counts.
 */
export function allPieces(sql) {
  const out = [];
  const add = (statement, depth) => {
    out.push(statement);
    if (depth > 6) return;
    const bodies = [doBodyOf(statement), ...functionBodies(statement)].filter((b) => b !== null);
    for (const body of bodies) {
      for (const inner of splitStatements(foldConcat(body))) {
        add(inner, depth + 1);
        const text = executedText(inner);
        if (text !== null) for (const dynamic of splitStatements(foldConcat(stripComments(text)))) add(dynamic, depth + 1);
      }
    }
  };
  for (const statement of splitStatements(stripComments(sql))) add(foldConcat(statement), 0);
  return out;
}

/** Roles a migration may grant to: signed-in callers, the backend and the owner. `anon`, PUBLIC and every other role are refused. */
const GRANTEES_OK = new Set(['authenticated', 'service_role', 'postgres']);
/**
 * INV-TENANCY-010 pinned writer roles: a closed list of NOLOGIN, non-BYPASSRLS
 * roles, each with exactly the grants declared here (whitespace-normalised,
 * lower-case). Anything else naming the role (another table, another privilege,
 * LOGIN, BYPASSRLS, membership) and any unlisted role stay refused.
 */
export const PINNED_ROLES = Object.freeze({
  bp_release_evidence_writer: Object.freeze([
    'grant usage on schema public to bp_release_evidence_writer',
    'grant insert (journey_id, kind, artifact_digest, device, locale, result) on table public.ux_evidence_records to bp_release_evidence_writer',
  ]),
});
export const PINNED_ROLES_SIZE = 1;
const PINNED_ROLE_ATTRS = new Set(['nologin', 'noinherit', 'nosuperuser', 'nocreatedb', 'nocreaterole', 'noreplication', 'nobypassrls']);
const normalisePrivilege = (text) => text.replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s*;?\s*$/, '').trim().toLowerCase();

/** null when `text` (starting at CREATE ROLE) creates a pinned role with only narrowing attributes, NOLOGIN and NOBYPASSRLS. */
function pinnedRoleCreateProblem(text) {
  const m = new RegExp(`^create\\s+role\\s+(${IDENT})((?:\\s+(?:with\\s+)?[a-z]+)*)\\s*;?\\s*$`, 'i').exec(text.trim());
  if (!m) return 'CREATE ROLE (role, ownership or session authority)';
  const name = unquote(m[1]);
  if (!Object.hasOwn(PINNED_ROLES, name)) return 'CREATE ROLE of a role not in PINNED_ROLES';
  const attrs = m[2].trim().toLowerCase().split(/\s+/).filter((a) => a && a !== 'with');
  if (!attrs.includes('nologin') || !attrs.includes('nobypassrls') || attrs.some((a) => !PINNED_ROLE_ATTRS.has(a))) {
    return 'CREATE ROLE of a pinned role without NOLOGIN and NOBYPASSRLS, or with an authority attribute';
  }
  return null;
}

/** null when a GRANT naming a pinned role is exactly one of that role's declared grants. */
function pinnedGrantProblem(grant, grantees) {
  const pinned = grantees.filter((g) => g !== null && Object.hasOwn(PINNED_ROLES, g));
  if (pinned.length === 0) return undefined;
  if (grantees.length !== 1 || !PINNED_ROLES[pinned[0]].includes(normalisePrivilege(grant))) {
    return `GRANT to pinned role ${pinned[0]} that is not exactly one of its declared grants`;
  }
  return null;
}
const PRIVILEGE_START = new RegExp(
  String.raw`(?<![\w$."])(grant|revoke|reassign\s+owned|(?:alter|create|drop)\s+(?:role|user|group)|alter\s+default\s+privileges|set\s+(?:local\s+|session\s+)?(?:role|session\s+authorization)|reset\s+(?:role|session\s+authorization)|alter\s+system|alter\s+database|security\s+label|alter\s+schema\b[^;]*?\brename)\b`, 'i');

/** Grantees named after the last top-level TO of a GRANT, or null when they are not all plain role names. */
function granteesOf(text) {
  const to = topLevelIndex(text, 'to');
  if (to === -1) return null;
  const list = text.slice(to + 2).replace(/\s+with\s+grant\s+option\b[\s\S]*$/i, '').replace(/\s+granted\s+by\b[\s\S]*$/i, '').trim();
  const names = list.split(',').map((n) => n.trim()).map((n) => (/^group\s+/i.test(n) ? '' : n));
  if (names.length === 0) return null;
  return names.map((n) => (new RegExp(`^${IDENT}$`).test(n) ? unquote(n) : null));
}

/**
 * Positive classification of the role/privilege statement a piece runs: GRANT
 * ... ON ... TO <allowed roles>, REVOKE, and ALTER DEFAULT PRIVILEGES with
 * either of those. Every other shape of the class (role DDL, role membership,
 * SET ROLE, REASSIGN OWNED, ALTER SYSTEM/DATABASE, a grant to anon/PUBLIC or to
 * a placeholder) is refused. Returns a label, or null when the piece is fine.
 */
function privilegeShapeProblem(piece) {
  const text = blankStrings(piece);
  const start = PRIVILEGE_START.exec(text);
  if (!start) return null;
  const head = start[1].toLowerCase();
  if (head === 'revoke') return null;
  let grant = text.slice(start.index);
  if (/^alter\s+default\s+privileges/.test(head)) {
    const inner = /\b(grant|revoke)\b/i.exec(grant);
    if (!inner || inner[1].toLowerCase() === 'revoke') return inner ? null : 'ALTER DEFAULT PRIVILEGES without GRANT or REVOKE';
    grant = grant.slice(inner.index);
  } else if (/^alter\s+(?:role|user)$/.test(head) && ROLE_NARROWING.test(grant)) return null;
  else if (/^create\s+role$/.test(head)) return pinnedRoleCreateProblem(grant);
  else if (head !== 'grant') return `${head.toUpperCase().replace(/\s+/g, ' ')} (role, ownership or session authority)`;
  if (!/\bon\b/i.test(grant)) return 'GRANT of role membership';
  const grantees = granteesOf(grant);
  const pinned = grantees === null ? undefined : pinnedGrantProblem(grant, grantees);
  if (pinned !== undefined) return pinned;
  if (grantees === null || grantees.some((g) => g === null || !GRANTEES_OK.has(g))) {
    return 'GRANT to a role other than authenticated, service_role or postgres (anon, PUBLIC, a placeholder, ...)';
  }
  return null;
}

/** The one ALTER ROLE shape allowed: attributes that only remove authority (`NOSUPERUSER`, `NOBYPASSRLS`, ...). */
const ROLE_NARROWING = new RegExp(`^alter\\s+(?:role|user)\\s+${IDENT}\\s+(?:with\\s+)?(?:no(?:superuser|bypassrls|createdb|createrole|replication|login|inherit)(?:\\s+|$))+$`, 'i');

/** Constructs that make a statement unreadable to every keyword scan; refused wherever they appear. */
const UNREADABLE = [
  ['Unicode-escaped identifier or string (U&"..." / U&\'...\')', /(?<![\w$])u&\s*["']/i],
  ['standard_conforming_strings or row_security setting', /\b(?:standard_conforming_strings|row_security)\b/i],
];
const SEARCH_PATH_SET = /^\s*set\s+(?:local\s+|session\s+)?search_path\b/i;

// Words that precede a `(` in a policy without being a function call.
const NOT_A_CALL = new Set(['using', 'check', 'in', 'exists', 'any', 'all', 'some', 'select', 'and', 'or', 'not', 'case', 'when', 'then', 'else', 'array', 'values', 'from', 'where', 'on', 'as', 'to', 'for', 'over', 'filter', 'row', 'cast', 'with', 'by', 'join', 'limit', 'distinct', 'between', 'is', 'like', 'ilike', 'union', 'intersect', 'except']);
const POLICY_PIECE = /(?<![\w$."])(?:create|alter)\s+policy\b/i;
const PLACEHOLDER_IN_CODE = new RegExp(`${FMT}[Is]\\s*\\(`);
const FORMAT_POLICY_LABEL = 'CREATE/ALTER POLICY built by format() from a variable (the policy functions it calls are hidden)';
/**
 * Names (lower-case, schema dropped) of the functions one CREATE/ALTER POLICY in a piece calls, however deeply nested.
 * The policy may follow a block prefix (`BEGIN`, `THEN`, `ELSE`...) inside a DO or function body, so it is found
 * anywhere in the piece, not only at its start.
 */
function policyPieceNames(piece, names = new Set()) {
  const code = blankStrings(piece);
  const at = POLICY_PIECE.exec(code);
  if (!at) return names;
  for (const call of code.slice(at.index).matchAll(/(?:"((?:[^"]|"")+)"|([A-Za-z_\u0080-\uFFFF][\w$\u0080-\uFFFF]*))\s*\(/g)) {
    // A quoted name is exact (`"IsAdmin"`); an unquoted one folds to lower case. Every identifier is a candidate.
    if (call[1] !== undefined) names.add(call[1].replace(/""/g, '"'));
    else if (!NOT_A_CALL.has(call[2].toLowerCase())) names.add(call[2].toLowerCase());
  }
  return names;
}

/** Names of every function a CREATE or ALTER POLICY in `sql` calls: these are RLS-critical. */
export function policyFunctionNames(sql) {
  const names = new Set();
  for (const piece of allPieces(sql)) policyPieceNames(piece, names);
  return names;
}

const guardsFor = (names) => functionGuards(names, names);

/**
 * Labels of privilege-widening or unreadable statements in `sql`: top level, DO bodies, function bodies and EXECUTE
 * text alike. A function becomes protected from the first policy that calls it onwards, in this file too: pieces are
 * read in order, so a helper created before its policy is fine and one replaced, altered or dropped after it is not.
 */
export function privilegeDdl(sql, derivedNames = []) {
  const found = [];
  const relied = new Set(derivedNames);
  let derived = derivedNames.length > 0 ? guardsFor([...relied]) : null;
  const stripped = stripComments(sql);
  for (const [label, re] of UNREADABLE) if (re.test(stripped)) found.push(label);
  for (const piece of allPieces(sql)) {
    for (const [label, shape] of PRIVILEGE_SHAPES) if (typeof shape === 'function' ? shape(piece.trim()) : shape.test(piece.trim())) found.push(label);
    if (derived !== null) {
      if (derived.redefine(piece.trim())) found.push(AUTHORITY_REDEFINE_LABEL);
      if (derived.alter(piece.trim())) found.push(ALTER_FN_LABEL);
      if (derived.drop(piece.trim())) found.push(DROP_FN_LABEL);
    }
    const shape = privilegeShapeProblem(piece);
    if (shape !== null) found.push(shape);
    if (SEARCH_PATH_SET.test(blankStrings(piece.trim()))) found.push('SET search_path outside a function header');
    // A policy whose text still holds a format() placeholder was filled by a variable: its function names are unknown.
    const policyAt = POLICY_PIECE.exec(blankStrings(piece));
    if (policyAt !== null && PLACEHOLDER_IN_CODE.test(blankStrings(piece).slice(policyAt.index))) found.push(FORMAT_POLICY_LABEL);
    const before = relied.size;
    for (const name of policyPieceNames(piece)) if (name !== 'get_user_tenant_id') relied.add(name);
    if (relied.size !== before) derived = guardsFor([...relied]);
  }
  return [...new Set(found)];
}

/** Tables a migration creates or moves outside schema `public`: the lint covers only `public`, so these are refused. */
export function nonPublicTableDdl(sql) {
  const found = [];
  for (const { text } of statementsOf(sql)) {
    const statement = effectiveStatement(text);
    if (CREATE_TEMP.test(statement)) continue;
    const created = CREATE_TABLE.exec(statement) ?? (() => {
      const into = SELECT_INTO.exec(blankStrings(statement));
      return into && !into[1] ? [null, into[2]] : null;
    })();
    if (created && parseQName(created[1]).schema !== 'public') found.push('table created outside schema public (the lint covers public only)');
    const alter = ALTER_TABLE.exec(statement);
    const moved = alter && new RegExp(`^set\\s+schema\\s+(${IDENT})\\s*$`, 'i').exec(alter[2].trim());
    if (moved && unquote(moved[1]) !== 'public') found.push('table moved out of schema public by SET SCHEMA');
  }
  return [...new Set(found)];
}

const RESOLVER_LABEL = 'redefinition of get_user_tenant_id()';
const GRANT_LABEL = 'GRANT to a role other than';
/**
 * Base migrations that grant to `anon` (PostgREST read access, frozen history),
 * pinned by file + sha256. Like TENANT_RESOLVER_LEGACY it may only shrink.
 */
export const PRIVILEGE_LEGACY = Object.freeze({
  '20260420140000_grant_postgrest_access.sql': '0b76a906547f50ef18b2550993bc09d859e3d6afbb3fbf645cd4cb1ea1f19134',
  '20260822132000_enforce_postgrest_privilege_boundaries.sql': '2a1c15925480509b73ec326300f00530cbd3854f3a2a62b6e603af81070ef68b',
});
/** Base migrations that redefine an authority function (other than get_user_tenant_id) a policy relies on; file + sha256, may only shrink. */
export const AUTHORITY_FN_LEGACY = Object.freeze({
  '20260117000008_comprehensive_rls.sql': '21f25d40586c4156ceaa0331f6b0231268118fd9fd0720147f9e4e2851dfb7d9',
  '20260207000008_fix_rls_circular_dependency.sql': '37ad74abc75255971ce077e5fe6411ea38fe053d1ee4587944a3035b0dcf36a3',
  '20260604170000_rls_org_scope_and_notification_reads.sql': 'bb927b3a180e778cbd115c5fc43d0e0e86b31aee4e8647d612af6a0b9e835ea9',
  '20260604180000_rls_role_gate_sensitive_tables.sql': 'be0c00faae5c60bfbd114809ddb88025fa5cc414f890d81ea5cde6e709112bd0',
  '20260822010000_r122_org_scope_and_grade_release_claims.sql': '45cc7b713c49489bfb562d2fbe9dc2fc7ba78144ea91729eccfc4c7e73426651',
  '20260822132000_enforce_postgrest_privilege_boundaries.sql': '2a1c15925480509b73ec326300f00530cbd3854f3a2a62b6e603af81070ef68b',
});
// Pinned from above and below, so the lists can neither grow nor go stale unnoticed: lower these when an entry goes.
export const TENANT_RESOLVER_LEGACY_SIZE = 3;
export const PRIVILEGE_LEGACY_SIZE = 2;
export const AUTHORITY_FN_LEGACY_SIZE = 6;

const sha256 = (sql) => createHash('sha256').update(sql).digest('hex');

/** Exemptions are content-addressed: a missing file, a changed file or one that no longer needs it is stale. */
export function legacyStaleProblems(files, legacy, labelPrefix, name, size, needs = (sql) => privilegeDdl(sql).some((l) => l.startsWith(labelPrefix))) {
  const problems = ceilingProblems(Object.keys(legacy).length, size).map((p) => `${name}: ${p}`);
  for (const [file, hash] of Object.entries(legacy)) {
    const found = files.find((f) => f.name === file);
    if (!found) problems.push(`stale ${name} entry ${file} (file is gone; delete it and lower the size pin)`);
    else if (sha256(found.sql) !== hash) problems.push(`stale ${name} entry ${file} (content changed; the exemption no longer applies)`);
    else if (!needs(found.sql)) problems.push(`stale ${name} entry ${file} (no longer needs it; delete it and lower the size pin)`);
  }
  return problems;
}

export function privilegeProblems(files, resolverLegacy = TENANT_RESOLVER_LEGACY, privilegeLegacy = PRIVILEGE_LEGACY, authorityLegacy = AUTHORITY_FN_LEGACY) {
  const problems = [];
  // Every function an earlier migration's policy calls is RLS-critical for the later ones, whether or not the hardcoded list names it.
  const relied = new Set();
  for (const { name, sql } of files) {
    const hash = sha256(sql);
    for (const label of privilegeDdl(sql, [...relied])) {
      if (label.startsWith(RESOLVER_LABEL) && resolverLegacy[name] === hash) continue;
      if (label.startsWith(GRANT_LABEL) && privilegeLegacy[name] === hash) continue;
      if (label === AUTHORITY_REDEFINE_LABEL && authorityLegacy[name] === hash) continue;
      problems.push(`${name}: unrecognised construct (${label}); rewrite in a supported form or add an allowlisted shape with a test`);
    }
    for (const fn of policyFunctionNames(sql)) if (fn !== 'get_user_tenant_id') relied.add(fn); // the resolver has its own label and legacy list
    for (const label of nonPublicTableDdl(sql)) {
      problems.push(`${name}: unrecognised construct (${label}); rewrite in a supported form or add an allowlisted shape with a test`);
    }
  }
  problems.push(...legacyStaleProblems(files, resolverLegacy, RESOLVER_LABEL, 'TENANT_RESOLVER_LEGACY', TENANT_RESOLVER_LEGACY_SIZE));
  problems.push(...legacyStaleProblems(files, privilegeLegacy, GRANT_LABEL, 'PRIVILEGE_LEGACY', PRIVILEGE_LEGACY_SIZE));
  problems.push(...legacyStaleProblems(files, authorityLegacy, AUTHORITY_REDEFINE_LABEL, 'AUTHORITY_FN_LEGACY', AUTHORITY_FN_LEGACY_SIZE));
  return problems;
}

/** A migration the Supabase CLI would apply must be linted: every .sql file is named `YYYYMMDDHHMMSS_description.sql`. */
export function migrationNameProblems(files) {
  return files.filter(({ name }) => !/^\d{14}_.+\.sql$/.test(name))
    .map(({ name }) => `${name}: migration file name is not YYYYMMDDHHMMSS_description.sql (the CLI applies any ^[0-9]+_.*.sql$ file)`);
}

export function evaluateChain(files, allowlist, baseline, legacy = DYNAMIC_DDL_LEGACY, grandfathered = {}) {
  const formatLegacy = grandfathered.format ?? VARIABLE_FORMAT_LEGACY;
  const problems = [];
  if (files.length < MIN_MIGRATIONS) {
    problems.push(`scanned only ${files.length} migrations (expected >= ${MIN_MIGRATIONS})`);
  }
  problems.push(...migrationNameProblems(files));
  const tables = replayChain(files);
  if (tables.size < MIN_PUBLIC_TABLES) {
    problems.push(`replayed only ${tables.size} public tables (expected >= ${MIN_PUBLIC_TABLES})`);
  }
  for (const { name, sql } of files) {
    for (const kind of opaqueDdl(sql, formatLegacy[name] === sha256(sql))) problems.push(`${name}: ${kind} cannot be replayed; use literal DDL`);
    if (legacy[name] !== sha256(sql)) {
      for (const kind of dynamicProtectionDdl(sql)) problems.push(`${name}: ${kind} cannot be replayed; use literal DDL`);
    }
  }
  problems.push(...legacyStaleProblems(files, legacy, '', 'DYNAMIC_DDL_LEGACY', DYNAMIC_DDL_LEGACY_SIZE, (sql) => dynamicProtectionDdl(sql).length > 0));
  problems.push(...legacyStaleProblems(files, formatLegacy, '', 'VARIABLE_FORMAT_LEGACY', VARIABLE_FORMAT_LEGACY_SIZE, (sql) => opaqueDdl(sql).length > 0));
  problems.push(...privilegeProblems(files, grandfathered.resolver, grandfathered.privilege, grandfathered.authority));
  problems.push(...allowlistProblems(allowlist, tables));
  const violations = findViolations(tables, allowlist);
  const { added, stale } = compareBaseline(violations, baseline);
  problems.push(...ceilingProblems(baseline.length));
  for (const v of added) problems.push(`new violation ${v.table}: ${v.problem}`);
  for (const v of stale) problems.push(`stale baseline entry ${v.table}: ${v.problem} (fixed; delete it and lower BASELINE_CEILING)`);
  return { problems, tables, violations };
}

/** The catalogue entries (canonical JSON) must match the pinned size and sha256. */
export function allowlistPinProblems(entries, size = ALLOWLIST_SIZE, hash = ALLOWLIST_SHA256) {
  const problems = [];
  if (entries.length !== size) problems.push(`control-plane allowlist has ${entries.length} entries, pinned size is ${size} (ALLOWLIST_SIZE)`);
  if (sha256(JSON.stringify(entries)) !== hash) problems.push('control-plane allowlist content does not match ALLOWLIST_SHA256: a new or changed exemption needs a reviewed pin update');
  return problems;
}

/** The ceiling is pinned to the baseline size, so it can neither float up nor lag behind a shrink. */
export function ceilingProblems(baselineLength, ceiling = BASELINE_CEILING) {
  if (baselineLength > ceiling) return [`baseline has ${baselineLength} entries, above its ceiling ${ceiling}`];
  if (baselineLength < ceiling) return [`baseline has ${baselineLength} entries, below its ceiling ${ceiling}: lower BASELINE_CEILING to match`];
  return [];
}

function main() {
  if (process.argv.includes('--selftest')) {
    const failures = selftest();
    if (failures.length > 0) {
      console.error('FAIL: migration RLS lint selftest');
      for (const failure of failures) console.error(`  ${failure}`);
      process.exit(1);
    }
    console.log('PASS: migration RLS lint selftest (positive and negative cases)');
    return;
  }

  if (!existsSync(join(REPO_ROOT, ALLOWLIST_FILE)) || !existsSync(join(REPO_ROOT, BASELINE_FILE))) {
    console.error(`FAIL: ${ALLOWLIST_FILE} and ${BASELINE_FILE} must both exist`);
    process.exit(1);
  }
  const files = readMigrations();
  const allowlist = loadJson(ALLOWLIST_FILE).entries;
  const baseline = loadJson(BASELINE_FILE).entries;
  const { problems, tables, violations } = evaluateChain(files, allowlist, baseline);
  problems.push(...allowlistPinProblems(allowlist));
  if (problems.length > 0) {
    console.error('FAIL: migration RLS lint');
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log(
    `PASS: migration RLS lint — ${tables.size} public tables in ${files.length} migrations, ` +
      `${allowlist.length} control-plane exemptions, ${violations.length} baselined violations`);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main();
