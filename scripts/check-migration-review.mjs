#!/usr/bin/env node
/**
 * Feature 14 migration review (FR-007 / BP-BLUEPRINT-0037-AC-001, FR-015).
 *
 * Replays supabase/migrations in filename order with the statement splitter of
 * scripts/check-migration-rls.mjs and reviews every table created by a
 * migration at or after the baseline's `reviewFrom` timestamp. A reviewed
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
 *                           end-event/release-label) without a BEFORE UPDATE and
 *                           BEFORE DELETE trigger whose function raises, and
 *                           without a superseding-version column (FR-015)
 *   DYNAMIC_DDL             a DO block or top-level EXECUTE in a reviewed file
 *
 * Pre-existing tables (created before `reviewFrom`) are not reviewed for
 * FR-007; the pre-existing migration file set is pinned by count and sha256 in
 * scripts/migration-review-baseline.json, so a new migration cannot be
 * back-dated under the cutoff to escape review. Pre-existing history tables
 * without an append-only guard are reported as named FR-015 debt; the debt is
 * ratcheted by `historyDebtCeiling` once that is pinned.
 *
 * Baseline `entries` accept a specific {table, reason} finding with a written
 * justification; the list is shrink-only (ceiling) and stale entries fail.
 *
 * Usage:
 *   node scripts/check-migration-review.mjs
 *   node scripts/check-migration-review.mjs --selftest
 *   node scripts/check-migration-review.mjs --migrations-dir <dir> [--review-all]
 *   node scripts/check-migration-review.mjs --print-history-debt
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseQName, splitStatements, stripComments } from './check-migration-rls.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIGRATIONS_DIR = 'supabase/migrations';
const BASELINE_FILE = 'scripts/migration-review-baseline.json';
const FIXTURES_DIR = 'scripts/fixtures/migration-review';
const MIGRATION_NAME = /^\d{14}_[A-Za-z0-9_]+\.sql$/;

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
]);

// ------------------------------------------------------------ scope classes

export const SCOPE_CLASSES = Object.freeze([
  'TENANT', 'SCHOOL', 'RESOURCE', 'PLATFORM_CATALOGUE', 'PROVISIONING', 'CONTROL_PLANE',
  'SYSTEM_IDENTITY_EMAIL',
]);
export const CLOSED_CATALOGUE_CLASSES = Object.freeze(['PLATFORM_CATALOGUE', 'PROVISIONING', 'CONTROL_PLANE', 'SYSTEM_IDENTITY_EMAIL']);

export const SYSTEM_IDENTITY_EMAIL_TABLES = Object.freeze([
  'system_email_issuances', 'system_email_effects', 'system_email_audit', 'system_email_budgets',
]);

/** Mirror of classifyTableScope in backend/src/common/graph-domain-persistence-policy-helper.ts. */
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
  if (declared === 'PLATFORM_CATALOGUE') return { ok: false, reason: 'CLOSED_CLASS_WITH_TENANT_ID' };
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
  const classLine = /^--[ \t]+([a-z_][a-z0-9_]*)[ \t]+(TENANT|SCHOOL|RESOURCE|PLATFORM_CATALOGUE|PROVISIONING|CONTROL_PLANE|SYSTEM_IDENTITY_EMAIL)\b(.*)$/gm;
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
  return { classes, history, restore };
}

function newTable(name, file) {
  return {
    name, file, columns: new Set(), rls: false, policies: new Map(), indexes: [],
    triggers: new Map(), declaredClass: null, owner: null,
  };
}

/**
 * Replay migration files ({name, sql}) in order into table facts.
 * Returns { tables: Map, functions: Map(name -> raises), dynamic: [{file}], headers: Map(file -> header) }.
 */
export function replay(files) {
  const tables = new Map();
  const functions = new Map();
  const dynamic = [];
  const headers = new Map();
  const declaredHistory = {};
  const get = (q) => (q.schema === 'public' ? tables.get(q.name) : undefined);

  for (const file of files) {
    const header = parseHeader(file.sql);
    headers.set(file.name, header);
    Object.assign(declaredHistory, header.history);
    for (const stmt of splitStatements(stripComments(file.sql))) {
      const s = stmt.trim();
      let m;
      if (/^do\b/i.test(s) || /^execute\b/i.test(s)) { dynamic.push({ file: file.name }); continue; }

      if ((m = s.match(new RegExp(`^create\\s+(?:or\\s+replace\\s+)?function\\s+(${QNAME})\\s*\\(`, 'i')))) {
        functions.set(qualified(m[1]).name, /\braise\s+exception\b/i.test(s));
        continue;
      }
      if ((m = s.match(new RegExp(`^create\\s+(?:(?:global\\s+|local\\s+)?(?:temp|temporary)\\s+|unlogged\\s+)?table\\s+(?:if\\s+not\\s+exists\\s+)?(${QNAME})\\s*\\(`, 'i')))) {
        if (/^create\s+(?:global\s+|local\s+)?(?:temp|temporary)\b/i.test(s)) continue;
        const q = qualified(m[1]);
        if (q.schema !== 'public') continue;
        if (tables.has(q.name) && /if\s+not\s+exists/i.test(s)) continue;
        const t = newTable(q.name, file.name);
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
        continue;
      }
      if ((m = s.match(new RegExp(`^drop\\s+table\\s+(?:if\\s+exists\\s+)?([\\s\\S]+?)(?:\\s+(?:cascade|restrict))?$`, 'i')))) {
        for (const part of splitTopLevel(m[1])) tables.delete(qualified(part).name);
        continue;
      }
      if ((m = s.match(new RegExp(`^alter\\s+table\\s+(?:if\\s+exists\\s+)?(?:only\\s+)?(${QNAME})\\s+([\\s\\S]*)$`, 'i')))) {
        const q = qualified(m[1]);
        const t = get(q);
        const action = m[2];
        if (!t) continue;
        if (/\benable\s+row\s+level\s+security\b/i.test(action)) t.rls = true;
        if (/\bdisable\s+row\s+level\s+security\b/i.test(action)) t.rls = false;
        for (const add of action.matchAll(new RegExp(`\\badd\\s+column\\s+(?:if\\s+not\\s+exists\\s+)?(${IDENT})`, 'gi'))) {
          t.columns.add(unquote(add[1]));
        }
        for (const key of action.matchAll(/\badd\s+(?:constraint\s+\S+\s+)?(?:primary\s+key|unique(?:\s+nulls\s+(?:not\s+)?distinct)?)\s*\(([^)]*)\)/gi)) {
          t.indexes.push(columnList(key[1]));
        }
        const rename = action.match(new RegExp(`^rename\\s+to\\s+(${IDENT})`, 'i'));
        if (rename) {
          tables.delete(t.name);
          t.name = unquote(rename[1]);
          tables.set(t.name, t);
        }
        continue;
      }
      if ((m = s.match(new RegExp(`^create\\s+(?:unique\\s+)?index\\s+(?:concurrently\\s+)?(?:if\\s+not\\s+exists\\s+)?(?:${IDENT}\\s+)?on\\s+(?:only\\s+)?(${QNAME})\\s*(?:using\\s+\\w+\\s*)?\\(`, 'i')))) {
        const t = get(qualified(m[1]));
        if (t) t.indexes.push(columnList(balanced(s, m.index + m[0].length - 1)));
        continue;
      }
      if ((m = s.match(new RegExp(`^create\\s+policy\\s+(${IDENT})\\s+on\\s+(${QNAME})([\\s\\S]*)$`, 'i')))) {
        const t = get(qualified(m[2]));
        if (!t) continue;
        const rest = m[3];
        const cmd = (rest.match(/\bfor\s+(all|select|insert|update|delete)\b/i)?.[1] ?? 'all').toLowerCase();
        t.policies.set(unquote(m[1]), {
          cmd,
          using: /\busing\s*\(/i.test(rest),
          withCheck: /\bwith\s+check\s*\(/i.test(rest),
        });
        continue;
      }
      if ((m = s.match(new RegExp(`^drop\\s+policy\\s+(?:if\\s+exists\\s+)?(${IDENT})\\s+on\\s+(${QNAME})`, 'i')))) {
        get(qualified(m[2]))?.policies.delete(unquote(m[1]));
        continue;
      }
      if ((m = s.match(new RegExp(`^create\\s+(?:or\\s+replace\\s+)?(?:constraint\\s+)?trigger\\s+(${IDENT})\\s+(before|after|instead\\s+of)\\s+([\\s\\S]+?)\\s+on\\s+(${QNAME})([\\s\\S]*)$`, 'i')))) {
        const t = get(qualified(m[4]));
        if (!t) continue;
        const events = m[3].split(/\s+or\s+/i).map((e) => e.trim().split(/\s+/)[0].toLowerCase());
        const fn = m[5].match(new RegExp(`execute\\s+(?:function|procedure)\\s+(${QNAME})\\s*\\(`, 'i'));
        t.triggers.set(unquote(m[1]), {
          timing: m[2].toLowerCase().replace(/\s+/g, ' '),
          events,
          fn: fn ? qualified(fn[1]).name : null,
        });
        continue;
      }
      if ((m = s.match(new RegExp(`^drop\\s+trigger\\s+(?:if\\s+exists\\s+)?(${IDENT})\\s+on\\s+(${QNAME})`, 'i')))) {
        get(qualified(m[2]))?.triggers.delete(unquote(m[1]));
      }
    }
  }
  return { tables, functions, dynamic, headers, declaredHistory };
}

// ---------------------------------------------------------------- review

function hasIndexLeading(t, cols) {
  return t.indexes.some((idx) => {
    const lead = idx.slice(0, cols.length);
    return lead.length === cols.length && cols.every((c) => lead.includes(c));
  });
}

/** FR-015: BEFORE UPDATE and BEFORE DELETE are both refused by a raising trigger function. */
export function isAppendOnly(t, functions) {
  const covered = new Set();
  for (const trig of t.triggers.values()) {
    if (trig.timing !== 'before' || !trig.fn || functions.get(trig.fn) !== true) continue;
    for (const e of trig.events) covered.add(e);
  }
  return covered.has('update') && covered.has('delete');
}

export function hasSupersedingColumn(t) {
  return [...t.columns].some((c) => SUPERSEDING_COLUMN.test(c));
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
  if (!scope.ok) add('SCOPE_INVALID', scope.reason);
  if (hasTenantId) {
    const school = hasOrganizationId && !CLOSED_CATALOGUE_CLASSES.includes(t.declaredClass ?? '');
    const path = school ? ['tenant_id', 'organization_id'] : ['tenant_id'];
    if (!hasIndexLeading(t, path)) add('INDEX_MISSING', `no index leading with (${path.join(', ')})`);
  }
  if (!ctx.headers.get(t.file)?.restore) add('RESTORE_PATH_MISSING', `${t.file} declares no "-- Restore path:" or "-- Forward recovery:" note`);
  const cls = historyClassOf(t.name, ctx.declaredHistory);
  if (cls && !isAppendOnly(t, ctx.functions) && !hasSupersedingColumn(t)) {
    add('HISTORY_NOT_APPEND_ONLY', `${cls} history needs a raising BEFORE UPDATE OR DELETE trigger or a superseding-version column`);
  }
  return out;
}

/** Pre-existing history tables that are not append-only (named FR-015 debt). */
export function historyDebt(replayed, reviewFrom) {
  const debt = [];
  for (const t of replayed.tables.values()) {
    if (t.file >= reviewFrom) continue;
    const cls = historyClassOf(t.name, replayed.declaredHistory);
    if (cls && !isAppendOnly(t, replayed.functions) && !hasSupersedingColumn(t)) {
      debt.push({ table: t.name, class: cls, file: t.file });
    }
  }
  return debt.sort((a, b) => a.table.localeCompare(b.table));
}

export function preexistingPin(names, reviewFrom) {
  const before = names.filter((n) => n < reviewFrom).sort();
  return {
    count: before.length,
    sha256: createHash('sha256').update(before.length ? `${before.join('\n')}\n` : '').digest('hex'),
  };
}

/**
 * Full evaluation. `baseline` = {reviewFrom, preexisting:{count, sha256}|null, ceiling, entries, historyDebtCeiling}.
 * Returns { problems: string[], findings, accepted, debt, reviewed }.
 */
export function evaluate(files, baseline) {
  const problems = [];
  const reviewFrom = String(baseline.reviewFrom ?? '');
  if (!/^\d{14}$/.test(reviewFrom) && reviewFrom !== '0') problems.push('baseline.reviewFrom must be a 14-digit migration timestamp');
  const names = files.map((f) => f.name);
  if (baseline.preexisting) {
    const pin = preexistingPin(names, reviewFrom);
    if (pin.count !== baseline.preexisting.count || pin.sha256 !== baseline.preexisting.sha256) {
      problems.push(
        `pre-existing migration set changed (count ${pin.count}, sha256 ${pin.sha256}; pinned ` +
          `${baseline.preexisting.count}, ${baseline.preexisting.sha256}): a new migration must be timestamped at or after ${reviewFrom}`,
      );
    }
  }
  const replayed = replay(files);
  const reviewedFiles = new Set(names.filter((n) => n >= reviewFrom));
  const findings = [];
  for (const d of replayed.dynamic) {
    if (reviewedFiles.has(d.file)) findings.push({ table: '*', file: d.file, reason: 'DYNAMIC_DDL', detail: 'DO block or EXECUTE; RLS and policies must be static' });
  }
  const reviewed = [];
  for (const t of replayed.tables.values()) {
    if (!reviewedFiles.has(t.file)) continue;
    reviewed.push(t.name);
    findings.push(...reviewTable(t, replayed));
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
  const debt = historyDebt(replayed, reviewFrom);
  if (typeof baseline.historyDebtCeiling === 'number' && debt.length > baseline.historyDebtCeiling) {
    problems.push(`FR-015 history debt grew to ${debt.length} above the pinned ceiling ${baseline.historyDebtCeiling}`);
  }
  return { problems, findings, accepted, debt, reviewed };
}

// ------------------------------------------------------------------- io

export function readMigrationDir(dir) {
  return readdirSync(dir)
    .filter((n) => MIGRATION_NAME.test(n) && statSync(join(dir, n)).isFile())
    .sort()
    .map((name) => ({ name, sql: readFileSync(join(dir, name), 'utf8') }));
}

function loadBaseline() {
  const path = join(REPO_ROOT, BASELINE_FILE);
  if (!existsSync(path)) throw new Error(`${BASELINE_FILE} is missing`);
  return JSON.parse(readFileSync(path, 'utf8'));
}

/** Each fixture directory under scripts/fixtures/migration-review/ is reviewed in full against expected.json. */
export function selftest(fixturesRoot = join(REPO_ROOT, FIXTURES_DIR)) {
  const failures = [];
  const expected = JSON.parse(readFileSync(join(fixturesRoot, 'expected.json'), 'utf8'));
  for (const [dir, want] of Object.entries(expected.cases)) {
    const files = readMigrationDir(join(fixturesRoot, dir));
    const { findings } = evaluate(files, { reviewFrom: '0', preexisting: null, ceiling: 0, entries: [] });
    const got = [...new Set(findings.map((f) => `${f.table}:${f.reason}`))].sort();
    const exp = [...want].sort();
    if (JSON.stringify(got) !== JSON.stringify(exp)) {
      failures.push(`${dir}: expected [${exp.join(', ')}] got [${got.join(', ')}]`);
    }
  }
  return failures;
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
    console.log('PASS: migration review selftest (every fixture yields exactly its named reasons)');
    return;
  }
  const dir = resolve(argValue(argv, '--migrations-dir') ?? join(REPO_ROOT, MIGRATIONS_DIR));
  const files = readMigrationDir(dir);
  const baseline = argv.includes('--review-all')
    ? { reviewFrom: '0', preexisting: null, ceiling: 0, entries: [] }
    : loadBaseline();
  const result = evaluate(files, baseline);
  if (argv.includes('--print-history-debt')) {
    console.log(JSON.stringify({ count: result.debt.length, debt: result.debt }, null, 2));
    return;
  }
  for (const d of result.debt) console.log(`  DEBT FR-015 ${d.table} (${d.class}, ${d.file}): history is not append-only or superseding`);
  if (typeof baseline.historyDebtCeiling !== 'number') {
    console.log(`  NOTE FR-015 history debt ceiling is not pinned yet (${result.debt.length} named debt tables)`);
  }
  if (result.problems.length) {
    console.error('FAIL: migration review (FR-007 / FR-015)');
    for (const p of result.problems) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log(
    `PASS: migration review - ${result.reviewed.length} reviewed tables, ${result.accepted.length} baselined findings, ` +
      `${result.debt.length} named FR-015 history debt tables`,
  );
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main();
