#!/usr/bin/env node
/**
 * INV-CONTRACT-008 — shipped code MUST NOT depend on an unapplied migration.
 *
 * Gate [43] (`scripts/check-applied-schema-deps.mjs`) already resolves three
 * kinds of shipped reference against the APPLIED schema
 * (`backend/prisma/migrations/0_baseline/migration.sql` + `backend/prisma/applied-ddl.sql`):
 *
 *   - `.rpc('name')`                         → applied FUNCTION catalog
 *   - `prisma.<model>.<method>()`            → applied TABLE / COLUMN catalog
 *   - `$queryRaw` / `$executeRaw` SQL        → applied TABLE / COLUMN catalog
 *
 * It resolves NOTHING for two shipped access paths that reach the same
 * database, so a dependency on a pending migration through either of them is
 * invisible to it:
 *
 *   (A) supabase-js PostgREST chains — `supabase.from('t').select('a, b').eq('c', x)`.
 *       This is how EVERY edge function reads and writes. Gate [43] sees the
 *       `.rpc()` calls in those same files and nothing else; a `.from()` naming
 *       a table only a pending migration creates deploys and 404s at runtime.
 *
 *   (B) Prisma NESTED relation projection — `include: { rel: true }`.
 *       Gate [43] applies the implicit-projection rule (a row-returning call
 *       with no `select`/`omit` reads EVERY scalar of the model) at depth 0 and
 *       stops. `include: { payments: true }` reads every scalar of `payments`
 *       too, so a desired-schema column that production lacks fails the query
 *       even though the delegate in the call is a different, fully applied model.
 *
 * This scanner is those two resolvers. It shares gate [43]'s applied catalog
 * (parsed by gate [43]'s own parsers — see `loadGate43Parsers`) so the two
 * gates can never disagree about what production has, and it ratchets its own
 * finding set in `scripts/.unapplied-schema-deps-baseline`.
 *
 * WHAT IT DOES NOT DO — stated plainly, because a gate that overstates its
 * scope is worse than one that admits a hole:
 *
 *   - It does not decide SEVERITY. Whether a pending dependency hard-fails
 *     (the five settlement RPCs that lose money) or degrades behind a checked
 *     fallback (`check_quota_available`) is a triage judgement. The clause as
 *     written needs none: "MUST exist in the applied schema".
 *   - It does not resolve a PostgREST embed whose head is not itself an
 *     applied table name (`student:students(name)` resolves; `owner(name)`
 *     where `owner` is an FK-named relation is skipped, not reported).
 *   - It does not resolve `.or('a.eq.1,b.eq.2')` filter strings, query objects
 *     built outside the call (`const args = {...}; prisma.x.findMany(args)`),
 *     or builder chains resumed through a variable (`q = q.eq(...)`).
 *     All three are UNDER-detection: they can hide a violation, never invent one.
 *   - It does not read production. The applied catalog is the vendored DDL.
 *     Two applied migrations add columns through `EXECUTE format(...)` inside a
 *     DO block, which no static parser can read; `dynamicColumnBackfillsIn`
 *     models that ONE construct explicitly (see its comment) rather than
 *     letting it manufacture ~16 phantom `*.updated_at` findings.
 *
 * Usage:
 *   node scripts/scan-unapplied-schema-deps.mjs
 *   node scripts/scan-unapplied-schema-deps.mjs --update
 *   node scripts/scan-unapplied-schema-deps.mjs --selftest
 *   node scripts/scan-unapplied-schema-deps.mjs --verdicts   (verdict tally + samples)
 */
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { APPLIED_THROUGH } from './vendor-applied-ddl.mjs';
import {
  compareIdentityRecordDebt,
  updateShrinkOnlyRatchet,
} from './shrink-only-ratchet.mjs';

const GATE_43 = 'scripts/check-applied-schema-deps.mjs';
const VENDOR = 'scripts/vendor-applied-ddl.mjs';
const RATCHET_HELPER = 'scripts/shrink-only-ratchet.mjs';
const APPLIED = [
  'backend/prisma/migrations/0_baseline/migration.sql',
  'backend/prisma/applied-ddl.sql',
];
const PRISMA_SCHEMA = 'backend/prisma/schema.prisma';
const PENDING_DIR = 'supabase/migrations';
const BASELINE_FILE = 'scripts/.unapplied-schema-deps-baseline';
const BASELINE_KEYS = ['supabase_tables', 'supabase_columns', 'prisma_include_columns'];

/**
 * Scan roots, each with its own file floor. BOTH resolvers run over every root
 * — a per-root resolver allowlist would be a lie the moment a surface picks up
 * the other access path, and it already would be: `backend/src` holds six real
 * supabase-js chains (entitlements quota), and `supabase/functions` holds none
 * of the Prisma kind. A healthy backend must never certify an edge tree the
 * walk never opened (INV-VERIFY-011).
 *
 * `apps/portal/src` carries a file floor but NO site floor: CLAUDE.md rule 3
 * forbids the portal from touching supabase-js for business data, and measured
 * on 2026-08-23 the shipped portal has exactly ZERO resolvable `.from()` chains
 * (the four greps that look like chains are all inside doc comments, which the
 * masker deletes; the other 91 are `Array.from`). The root is walked anyway so
 * that the first real one to appear is resolved against the applied catalog
 * instead of being trusted because nobody looked.
 */
const SCAN_ROOTS = [
  { root: 'supabase/functions', minFiles: 200 },
  { root: 'apps/portal/src', minFiles: 2_000 },
  { root: 'backend/src', minFiles: 2_000 },
];

/**
 * Non-vacuity floors (INV-VERIFY-011). Every number in the right-hand comment
 * was MEASURED on this tree on 2026-08-23; each floor sits ~75-80% of it. A
 * scan that drops under one has stopped matching and must NOT read as a clean
 * tree — that exact failure (a check that ran but matched nothing) hid three
 * gates in this repo for their entire lives.
 */
const FLOORS = {
  appliedTables: 400, //          measured 474
  appliedColumns: 5_000, //       measured 5848 (incl. dynamic backfill)
  appliedFunctions: 15, //        measured 17
  prismaModels: 250, //           measured 294
  prismaRelationFields: 800, //   measured 1096  — resolver B's whole graph
  supabaseChains: 240, //         measured 300   — resolver A's whole corpus
  supabaseColumnRefs: 1_000, //   measured 1371
  prismaDelegateRefs: 2_800, //   measured 3570
  includeProjections: 2_000, //   measured 3042
};

const DENY_RECEIVERS = new Set([
  'Array', 'ArrayBuffer', 'BigInt64Array', 'BigUint64Array', 'Boolean', 'Buffer',
  'DataView', 'Date', 'Float32Array', 'Float64Array', 'Int16Array', 'Int32Array',
  'Int8Array', 'JSON', 'Map', 'Math', 'Number', 'Object', 'Promise', 'Proxy',
  'Reflect', 'Set', 'SharedArrayBuffer', 'String', 'Symbol', 'Uint16Array',
  'Uint32Array', 'Uint8Array', 'Uint8ClampedArray', 'WeakMap', 'WeakSet',
]);

/** Any of these after `.from(...)` proves the chain is a PostgREST query. */
const POSTGREST_METHODS = new Set([
  'select', 'insert', 'update', 'upsert', 'delete',
  'eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'like', 'ilike', 'is', 'in',
  'contains', 'containedBy', 'rangeGt', 'rangeGte', 'rangeLt', 'rangeLte',
  'rangeAdjacent', 'overlaps', 'textSearch', 'match', 'not', 'or', 'filter',
  'order', 'limit', 'range', 'single', 'maybeSingle', 'csv', 'geojson',
  'explain', 'rollback', 'returns', 'abortSignal', 'throwOnError', 'setHeader',
]);

/** First string argument of each of these names a column of the `.from()` table. */
const COLUMN_FIRST_ARG = new Set([
  'eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'like', 'likeAllOf', 'likeAnyOf',
  'ilike', 'ilikeAllOf', 'ilikeAnyOf', 'is', 'in', 'contains', 'containedBy',
  'rangeGt', 'rangeGte', 'rangeLt', 'rangeLte', 'rangeAdjacent', 'overlaps',
  'order', 'filter', 'not',
]);

const WRITE_METHODS = new Set(['insert', 'update', 'upsert']);

// ───────────────────────── applied catalog ─────────────────────────

/**
 * Gate [43] calls `main()` at module scope, so a plain `import` of it would run
 * the whole gate (and `process.exit` out of this one). Its parsers are the
 * single source of truth for what production has, and duplicating ~400 lines of
 * PostgreSQL DDL parsing here would guarantee the two gates eventually disagree
 * — a disagreement that shows up as false positives in whichever is weaker.
 *
 * So: read its source, delete the ONE unguarded top-level `main();` call,
 * repoint its relative and package imports at resolved file URLs, and import the
 * result as an inert data: module. If the shape ever changes such that inertness
 * cannot be PROVEN, this fails closed instead of importing something that runs.
 */
export function inertGate43Source(source, vendorHref, ratchetHref, typescriptHref) {
  let out = source.replace(/^[ \t]*main\(\);?[ \t]*$/m, '');
  if (/^[ \t]*main\s*\(/m.test(out)) {
    throw new Error(
      `${GATE_43} still calls main() at module scope after stripping — refusing to import it`,
    );
  }
  const before = out;
  out = out.replace(/(['"])\.\/vendor-applied-ddl\.mjs\1/, JSON.stringify(vendorHref));
  if (out === before) {
    throw new Error(`${GATE_43} no longer imports ./vendor-applied-ddl.mjs — loader is stale`);
  }
  const withVendor = out;
  out = out.replace(
    /(['"])\.\/shrink-only-ratchet\.mjs\1/,
    JSON.stringify(ratchetHref),
  );
  if (out === withVendor) {
    throw new Error(`${GATE_43} no longer imports ./shrink-only-ratchet.mjs — loader is stale`);
  }
  const withRatchet = out;
  out = out.replace(/(['"])typescript\1/, JSON.stringify(typescriptHref));
  if (out === withRatchet) {
    throw new Error(`${GATE_43} no longer imports typescript — loader is stale`);
  }
  return out;
}

const REQUIRED_EXPORTS = [
  'definedSchemaIn',
  'definedFunctionsIn',
  'prismaModelsIn',
  'prismaTableRefsIn',
  'isScannedSourceName',
];

async function loadGate43Parsers() {
  for (const file of [GATE_43, VENDOR, RATCHET_HELPER]) {
    if (!existsSync(file)) throw new Error(`${file} is missing — the applied catalog cannot be built`);
  }
  const vendorHref = pathToFileURL(resolve(VENDOR)).href;
  const ratchetHref = pathToFileURL(resolve(RATCHET_HELPER)).href;
  const source = inertGate43Source(
    readFileSync(GATE_43, 'utf8'),
    vendorHref,
    ratchetHref,
    import.meta.resolve('typescript'),
  );
  const mod = await import(
    `data:text/javascript;base64,${Buffer.from(source, 'utf8').toString('base64')}`
  );
  const missing = REQUIRED_EXPORTS.filter((name) => typeof mod[name] !== 'function');
  if (missing.length) {
    throw new Error(`${GATE_43} no longer exports ${missing.join(', ')} — loader is stale`);
  }
  return mod;
}

/**
 * Columns that an applied migration adds through DYNAMIC DDL.
 *
 * `20260324000004` runs a DO block whose cursor selects every public table with
 * a `created_at` column and no `updated_at`, then
 * `EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS updated_at ...')`.
 * The column name and the driving column name are both static text inside the
 * block, so the RULE is readable even though the table list is not: after this
 * point, every applied table with `created_at` has `updated_at`.
 *
 * Modelling that one construct is what keeps ~16 real applied columns
 * (`fee_reminder_logs.updated_at`, `subscription_payments.updated_at`, …) from
 * being reported as pending forever. It is deliberately narrow: it fires only
 * on `ADD COLUMN IF NOT EXISTS <col>` inside `EXECUTE format(` whose enclosing
 * DO block filters `information_schema.columns` on `column_name = '<driver>'`.
 * Anything else dynamic stays unreadable, and stays a finding.
 *
 * @returns {{column: string, driver: string, index: number}[]}
 */
export function dynamicColumnBackfillsIn(sql) {
  const out = [];
  const regex =
    /EXECUTE\s+format\s*\(\s*'ALTER TABLE public\.%I ADD COLUMN IF NOT EXISTS ([a-z_][a-z0-9_]*)\b/gi;
  for (const match of sql.matchAll(regex)) {
    const blockStart = sql.lastIndexOf('DO $$', match.index);
    if (blockStart === -1) continue;
    const preamble = sql.slice(blockStart, match.index);
    if (!/information_schema\.columns/i.test(preamble)) continue;
    const driver = preamble.match(/column_name\s*=\s*'([a-z_][a-z0-9_]*)'/i);
    if (!driver) continue;
    out.push({ column: match[1].toLowerCase(), driver: driver[1].toLowerCase(), index: blockStart });
  }
  return out;
}

/**
 * Apply each backfill against the schema state AS OF the block's position, not
 * the final state. A table created AFTER the DO block never went through it, so
 * projecting the rule onto the final catalog would invent columns production
 * does not have — the exact error class this gate exists to catch.
 */
export function backfilledColumnsFor(appliedSql, definedSchemaIn) {
  const added = new Set();
  for (const backfill of dynamicColumnBackfillsIn(appliedSql)) {
    const asOf = definedSchemaIn(appliedSql.slice(0, backfill.index));
    for (const column of asOf.columns) {
      const dot = column.lastIndexOf('.');
      if (dot === -1) continue;
      if (column.slice(dot + 1) !== backfill.driver) continue;
      added.add(`${column.slice(0, dot)}.${backfill.column}`);
    }
  }
  return added;
}

// ───────────────────────── JS lexing ─────────────────────────

/**
 * Blank comment bodies and string/template BODIES while keeping the delimiters
 * and every byte offset. Identifiers inside prose comments must never become
 * schema references: three `profiles.role` findings and one `include { profiles }`
 * in the last hand sweep came from bug-history comments describing the OLD
 * broken query. Quotes survive so a literal argument is still locatable, and
 * its text is read back out of the ORIGINAL source at the same offset.
 */
export function maskJs(src) {
  const chars = [...src];
  const blank = (from, to) => {
    for (let i = from; i < to; i += 1) if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' ';
  };
  let i = 0;
  while (i < chars.length) {
    const c = chars[i];
    const d = chars[i + 1];
    if (c === '/' && d === '/') {
      const start = i;
      while (i < chars.length && chars[i] !== '\n') i += 1;
      blank(start, i);
      continue;
    }
    if (c === '/' && d === '*') {
      const start = i;
      i += 2;
      while (i < chars.length && !(chars[i] === '*' && chars[i + 1] === '/')) i += 1;
      i = Math.min(chars.length, i + 2);
      blank(start, i);
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      const quote = c;
      const start = i;
      i += 1;
      while (i < chars.length) {
        if (chars[i] === '\\') { i += 2; continue; }
        if (chars[i] === quote) break;
        i += 1;
      }
      blank(start + 1, Math.min(i, chars.length));
      i = Math.min(chars.length, i + 1);
      continue;
    }
    i += 1;
  }
  return chars.join('');
}

/** Index of the paren/brace/bracket matching the opener at `open`, or -1. */
export function matching(code, open) {
  const pairs = { '(': ')', '{': '}', '[': ']' };
  const close = pairs[code[open]];
  if (!close) return -1;
  let depth = 0;
  for (let i = open; i < code.length; i += 1) {
    if (code[i] === code[open]) depth += 1;
    else if (code[i] === close) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Top-level comma-separated ranges of an already-masked argument slice. */
function splitTopLevel(code, from, to, separator = ',') {
  const parts = [];
  let depth = 0;
  let start = from;
  for (let i = from; i < to; i += 1) {
    const c = code[i];
    if (c === '(' || c === '[' || c === '{') depth += 1;
    else if (c === ')' || c === ']' || c === '}') depth -= 1;
    else if (c === separator && depth === 0) {
      parts.push([start, i]);
      start = i + 1;
    }
  }
  parts.push([start, to]);
  return parts;
}

/**
 * The static string value of the expression in [from,to), or null. Template
 * literals with an interpolation are NOT static — `.from(`${schema}.t`)` names
 * a table this scanner cannot know, and guessing is how a gate starts lying.
 */
export function staticStringAt(src, code, from, to) {
  let i = from;
  while (i < to && /\s/.test(code[i])) i += 1;
  const quote = code[i];
  if (quote !== '"' && quote !== "'" && quote !== '`') return null;
  const end = code.indexOf(quote, i + 1);
  if (end === -1 || end >= to) return null;
  let rest = end + 1;
  while (rest < to && /\s/.test(code[rest])) rest += 1;
  if (rest !== to) return null; // concatenation or a member access, not a literal
  const raw = src.slice(i + 1, end);
  if (quote === '`' && raw.includes('${')) return null;
  return raw;
}

// ───────────────────────── resolver A: supabase-js ─────────────────────────

/** Module-level `const NAME = 'literal'` bindings, for `.from(TABLE_CONST)`. */
export function moduleStringConstants(src, code) {
  const out = new Map();
  const regex = /(?:^|\n)\s*(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*(?::\s*[^=;\n]+)?=\s*(['"`])/g;
  for (const match of code.matchAll(regex)) {
    const quoteAt = match.index + match[0].length - 1;
    const end = code.indexOf(match[2], quoteAt + 1);
    if (end === -1) continue;
    const value = src.slice(quoteAt + 1, end);
    if (match[2] === '`' && value.includes('${')) continue;
    if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) out.set(match[1], value);
  }
  return out;
}

function chainAfter(code, from) {
  const calls = [];
  let i = from;
  for (;;) {
    const head = code.slice(i, i + 240);
    const match = /^\s*\??\.\s*([A-Za-z_$][\w$]*)\s*(?:<[^<>]*>)?\s*\(/.exec(head);
    if (!match) return calls;
    const open = i + match[0].length - 1;
    const close = matching(code, open);
    if (close === -1) return calls;
    calls.push({ name: match[1], from: open + 1, to: close });
    i = close + 1;
  }
}

/** `alias:target!hint` → `target`; `col->>path` → `col`; `col::type` → `col`. */
function bareColumn(token) {
  let value = token.trim();
  if (!value) return null;
  const colon = value.lastIndexOf(':');
  if (colon !== -1) value = value.slice(colon + 1);
  value = value.split('!')[0];
  value = value.split('->')[0];
  value = value.split('::')[0];
  value = value.trim();
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(value) ? value.toLowerCase() : null;
}

/**
 * PostgREST select list → column tokens for `table`, plus embedded groups.
 *
 * The single largest false-positive source measured on this tree: 11 of 17 raw
 * column candidates in the design sweep were EMBED HEADS (`students`,
 * `subjects`, `classes`, `profiles`, …) — relation names, not columns. Both
 * halves of the fix are here: parenthesised groups are removed AND the
 * identifier immediately preceding them is removed with them.
 */
export function parseSelect(list, isAppliedTable) {
  const columns = [];
  const embeds = [];
  const walk = (text, table, depth) => {
    for (const [from, to] of splitTopLevel(text, 0, text.length)) {
      const item = text.slice(from, to).trim();
      if (!item || item === '*') continue;
      const open = item.indexOf('(');
      if (open !== -1) {
        const close = matching(item, open);
        const head = item.slice(0, open);
        const inner = close === -1 ? '' : item.slice(open + 1, close);
        const relation = bareColumn(head);
        // Resolve an embed only when its head IS an applied table name.
        // FK-named relations (`owner(name)`) are skipped, never reported.
        if (relation && isAppliedTable(relation) && depth < 4) {
          embeds.push(relation);
          walk(inner, relation, depth + 1);
        } else {
          embeds.push(relation ?? head.trim());
        }
        continue;
      }
      if (item.includes('.')) continue; // a dotted path targets an embed
      const column = bareColumn(item);
      if (column) columns.push({ table, column });
    }
  };
  walk(list, null, 0);
  return { columns, embeds };
}

/**
 * The row shape handed to `.insert/.update/.upsert/.match`, as column keys.
 *
 * Three false positives from the first real-tree run are all closed by ONE
 * rule — read keys only out of an argument that literally IS the row
 * (`{…}` or `[{…}, …]`), and only from its immediate members:
 *
 *   `.insert(buildGuardianRow(input, { tenantId, userId }))`
 *        → the arg is a CALL; its inner object is the helper's options, not the
 *          row. Reported `guardians.tenantid` / `guardians.userid`.
 *   `.upsert(rows.map(({ row }) => row), { onConflict: 'id' })`
 *        → `row` is a destructuring PATTERN, and `onConflict`/`ignoreDuplicates`
 *          live in the OPTIONS argument. Reported `notifications.row`,
 *          `notifications.onconflict`, `notifications.ignoreduplicates`.
 *   `{ passkey: await encrypt(passkey, encryptionKey) }`
 *        → `encryptionKey` sits at brace depth 1 but inside a CALL.
 *          Reported `mpesa_settings.encryptionkey`.
 *
 * `objectMembers` splits on TOP-LEVEL commas only, so paren and bracket nesting
 * can no longer promote an argument into a column. And a value like
 * `sent_at: status === 'sent' ? now : null` yields `sent_at` alone, never the
 * `now` phantom, because a member is read from the head of its own slice.
 */
export function objectRowKeys(src, code, from, to) {
  let start = from;
  while (start < to && /\s/.test(code[start])) start += 1;
  const objects = [];
  if (code[start] === '{') {
    objects.push(start);
  } else if (code[start] === '[') {
    const close = matching(code, start);
    if (close !== -1) {
      for (const [elementFrom, elementTo] of splitTopLevel(code, start + 1, close)) {
        const open = objectAt(code, elementFrom, elementTo);
        if (open !== -1) objects.push(open);
      }
    }
  } else {
    return []; // a derived row (variable, call, spread) — unresolvable, not empty
  }
  const keys = [];
  for (const open of objects) {
    for (const member of objectMembers(code, open, src)) {
      if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(member.name)) {
        keys.push({ name: member.name.toLowerCase(), index: member.index });
      }
    }
  }
  return keys;
}

/**
 * Every supabase-js `.from()` chain in one file, with a verdict per site.
 * Verdicts other than RESOLVED exist because a real site in this tree produced
 * them and an earlier draft reported it as a defect.
 */
export function supabaseChainsIn(src, isAppliedTable) {
  const code = maskJs(src);
  const constants = moduleStringConstants(src, code);
  const sites = [];
  for (const match of code.matchAll(/\??\.\s*from\s*\(/g)) {
    const open = match.index + match[0].length - 1;
    const close = matching(code, open);
    if (close === -1) continue;
    const dotAt = match.index + (match[0][0] === '?' ? 1 : 0);
    const prefix = code.slice(Math.max(0, dotAt - 120), dotAt);
    const site = { index: match.index, verdict: null, table: null, columns: [], embeds: [] };

    // `supabase.storage.from('bucket')` is object storage, not a table.
    if (/\.\s*storage\s*$/.test(prefix)) { site.verdict = 'STORAGE'; sites.push(site); continue; }

    const receiver = /([A-Za-z_$][\w$]*)\s*$/.exec(prefix);
    if (receiver && DENY_RECEIVERS.has(receiver[1])) {
      site.verdict = 'NOT_CLIENT';
      sites.push(site);
      continue;
    }

    const calls = chainAfter(code, close + 1);
    if (!calls.some((call) => POSTGREST_METHODS.has(call.name))) {
      site.verdict = 'NO_CHAIN';
      sites.push(site);
      continue;
    }

    const args = splitTopLevel(code, open + 1, close);
    let table = staticStringAt(src, code, args[0][0], args[0][1]);
    if (table === null) {
      const identifier = code.slice(args[0][0], args[0][1]).trim();
      if (constants.has(identifier)) table = constants.get(identifier);
    }
    if (table === null || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(table)) {
      site.verdict = 'DYNAMIC';
      sites.push(site);
      continue;
    }

    site.verdict = 'RESOLVED';
    site.table = table.toLowerCase();
    for (const call of calls) {
      if (call.name === 'select') {
        const first = splitTopLevel(code, call.from, call.to)[0];
        const list = staticStringAt(src, code, first[0], first[1]);
        if (list === null) continue;
        const parsed = parseSelect(list, isAppliedTable);
        site.embeds.push(...parsed.embeds);
        for (const ref of parsed.columns) {
          site.columns.push({ table: ref.table ?? site.table, column: ref.column, index: call.from });
        }
        continue;
      }
      if (COLUMN_FIRST_ARG.has(call.name)) {
        const parts = splitTopLevel(code, call.from, call.to);
        const value = staticStringAt(src, code, parts[0][0], parts[0][1]);
        if (value === null) continue;
        if (value.includes('.')) continue; // targets an embedded table
        // `.order('col', { foreignTable: 'x' })` orders the EMBED, not this table.
        const options = parts[1] ? code.slice(parts[1][0], parts[1][1]) : '';
        if (/\b(?:foreignTable|referencedTable)\b/.test(options)) continue;
        const column = bareColumn(value);
        if (column) site.columns.push({ table: site.table, column, index: parts[0][0] });
        continue;
      }
      if (WRITE_METHODS.has(call.name) || call.name === 'match') {
        // ONLY the first argument. The second is PostgREST options
        // (`{ onConflict, ignoreDuplicates, count }`), not columns.
        const [row] = splitTopLevel(code, call.from, call.to);
        for (const key of objectRowKeys(src, code, row[0], row[1])) {
          site.columns.push({ table: site.table, column: key.name, index: key.index });
        }
      }
    }
    sites.push(site);
  }
  return sites;
}

// ───────────────────────── resolver B: prisma includes ─────────────────────────

/**
 * Relation graph from schema.prisma: model → (field → target model).
 * `prismaModelsIn` deliberately DISCARDS relation fields (they are not columns
 * of the declaring model); this recovers them, which is what makes a nested
 * `include` resolvable at all.
 */
export function prismaRelationsIn(schema) {
  const blocks = [
    ...schema.matchAll(/^\s*model\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{([\s\S]*?)^\s*\}/gm),
  ];
  const modelNames = new Set(blocks.map((match) => match[1]));
  const relations = new Map();
  for (const [, model, body] of blocks) {
    const fields = new Map();
    for (const line of body.split('\n')) {
      if (/^\s*(?:\/\/|@@|$)/.test(line)) continue;
      const field = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s+([A-Za-z_][A-Za-z0-9_]*)(\?|\[\])?/);
      if (!field || !modelNames.has(field[2])) continue;
      fields.set(field[1], field[2]);
    }
    relations.set(model, fields);
  }
  return relations;
}

/** Value range of key `name` among the immediate members of an object. */
function memberValue(code, from, to, name) {
  let depth = 0;
  for (let i = from; i < to; i += 1) {
    const c = code[i];
    if (c === '{') { depth += 1; continue; }
    if (c === '}') { depth -= 1; continue; }
    if (depth !== 1 || !/[A-Za-z_$'"]/.test(c)) continue;
    const match = /^(?:['"])?([A-Za-z_$][\w$]*)(?:['"])?\s*:/.exec(code.slice(i, i + 90));
    if (!match) continue;
    let before = i - 1;
    while (before >= from && /\s/.test(code[before])) before -= 1;
    if (code[before] !== '{' && code[before] !== ',') { i += match[1].length; continue; }
    if (match[1] === name) {
      let start = i + match[0].length;
      while (start < to && /\s/.test(code[start])) start += 1;
      return { start, end: to, name: match[1] };
    }
    i += match[0].length - 1;
  }
  return null;
}

/**
 * Immediate members of an object literal, with their value ranges. Splitting on
 * TOP-LEVEL commas is what keeps an argument of a nested call
 * (`{ passkey: encrypt(passkey, encryptionKey) }`) from reading as a member.
 * Quoted keys are read out of the ORIGINAL source, since the masker has blanked
 * their bodies; `...spread` and `[computed]` keys match nothing and are skipped.
 */
function objectMembers(code, open, src = code) {
  const close = matching(code, open);
  if (close === -1) return [];
  const members = [];
  for (const [from, to] of splitTopLevel(code, open + 1, close)) {
    let i = from;
    while (i < to && /\s/.test(code[i])) i += 1;
    let name = null;
    let end = i;
    if (code[i] === '"' || code[i] === "'") {
      const quoteEnd = code.indexOf(code[i], i + 1);
      if (quoteEnd === -1 || quoteEnd >= to) continue;
      name = src.slice(i + 1, quoteEnd);
      end = quoteEnd + 1;
    } else {
      const match = /^[A-Za-z_$][\w$]*/.exec(code.slice(i, to));
      if (!match) continue;
      name = match[0];
      end = i + match[0].length;
    }
    let after = end;
    while (after < to && /\s/.test(code[after])) after += 1;
    if (code[after] === ':') members.push({ name, from: after + 1, to, index: i });
    else if (after >= to) members.push({ name, from: end, to, index: i }); // ES shorthand
  }
  return members;
}

function objectAt(code, from, to) {
  let i = from;
  while (i < to && /\s/.test(code[i])) i += 1;
  return code[i] === '{' ? i : -1;
}

/**
 * Columns implied by NESTED relation projection inside one Prisma call body.
 *
 * `include: { rel: true }` (or `rel: { where: … }` with no `select`/`omit`)
 * reads EVERY scalar of the related model. `select: { rel: true }` does the
 * same. An explicit nested `select`/`omit` narrows it, and is resolved too, so
 * the projection is the real one rather than a worst case.
 */
export function includeProjectionsIn(code, delegate, models, relations, index) {
  const refs = [];
  const seen = new Set();
  const add = (model, column, at) => {
    const target = models.get(model);
    if (!target) return;
    const name = `${target.table}.${column.toLowerCase()}`;
    if (seen.has(name)) return;
    seen.add(name);
    refs.push({ name, index: at });
  };

  const projectAll = (model, at, omit = new Set()) => {
    const target = models.get(model);
    if (!target) return;
    for (const column of target.columns) {
      if (!omit.has(column.toLowerCase())) add(model, column, at);
    }
  };

  const descend = (model, open, depth) => {
    if (depth > 6) return;
    const fields = relations.get(model) ?? new Map();
    for (const member of objectMembers(code, open)) {
      if (member.name !== 'include' && member.name !== 'select') continue;
      const childOpen = objectAt(code, member.from, member.to);
      if (childOpen === -1) continue;
      for (const child of objectMembers(code, childOpen)) {
        const targetModel = fields.get(child.name);
        if (!targetModel) continue;
        const valueOpen = objectAt(code, child.from, child.to);
        if (valueOpen === -1) {
          const literal = code.slice(child.from, child.to).trim();
          if (literal === 'true') projectAll(targetModel, index + child.index);
          continue;
        }
        const nested = objectMembers(code, valueOpen);
        const nestedSelect = nested.find((entry) => entry.name === 'select');
        const nestedOmit = nested.find((entry) => entry.name === 'omit');
        if (nestedSelect) {
          const selectOpen = objectAt(code, nestedSelect.from, nestedSelect.to);
          if (selectOpen !== -1) {
            const targetColumns = new Set(
              [...(models.get(targetModel)?.columns ?? [])].map((column) => column.toLowerCase()),
            );
            for (const picked of objectMembers(code, selectOpen)) {
              if (targetColumns.has(picked.name.toLowerCase())) {
                add(targetModel, picked.name, index + picked.index);
              }
            }
          }
        } else if (nestedOmit) {
          const omitOpen = objectAt(code, nestedOmit.from, nestedOmit.to);
          const omitted = new Set(
            omitOpen === -1
              ? []
              : objectMembers(code, omitOpen).map((entry) => entry.name.toLowerCase()),
          );
          projectAll(targetModel, index + child.index, omitted);
        } else {
          projectAll(targetModel, index + child.index);
        }
        descend(targetModel, valueOpen, depth + 1);
      }
    }
  };

  const open = objectAt(code, 0, code.length);
  if (open === -1) return refs;
  descend(delegate, open, 0);
  return refs;
}

export function prismaIncludeRefsIn(src, models, relations, prismaTableRefsIn) {
  const code = maskJs(src);
  const refs = [];
  for (const ref of prismaTableRefsIn(src, models)) {
    if (!ref.model) continue;
    const close = matching(code, ref.open);
    if (close === -1) continue;
    const body = code.slice(ref.open + 1, close);
    for (const projected of includeProjectionsIn(body, ref.model, models, relations, ref.open + 1)) {
      refs.push(projected);
    }
  }
  return { refs, delegates: prismaTableRefsIn(src, models).length };
}

/**
 * R124: `requireAppliedSchema(feature, migration, () => operation)` is the
 * canonical fail-closed boundary for a feature that genuinely needs a queued
 * migration. A missing object becomes a named 503, not an opaque 500. Only
 * honor the real helper import; a coincidentally named local function must not
 * create a detector escape hatch. The edge counterpart in
 * supabase/functions/_shared/pending-schema.ts has the same contract (the call
 * runs inside the callback; an unmapped error is rethrown, never swallowed), so
 * its import is honoured for supabase column references too.
 */
export function appliedSchemaGuardRanges(source) {
  const imported = /import\s*{[^}]*\brequireAppliedSchema\b[^}]*}\s*from\s*['"][^'"]*(?:pending-schema\.helper|_shared\/pending-schema(?:\.ts)?)['"]\s*;?/s.test(
    source,
  );
  if (!imported) return [];
  const code = maskJs(source);
  const ranges = [];
  for (const match of code.matchAll(/\brequireAppliedSchema\s*\(/g)) {
    const open = match.index + match[0].lastIndexOf('(');
    const close = matching(code, open);
    if (close !== -1) ranges.push([open, close]);
  }
  return ranges;
}

function indexInRanges(index, ranges) {
  return ranges.some(([from, to]) => index > from && index < to);
}

// ───────────────────────── walking & baseline ─────────────────────────

const SKIP_DIRS = new Set([
  'node_modules', 'dist', 'build', 'coverage', '.next', '__tests__', '__mocks__',
  'tests', 'test', '__fixtures__', 'e2e',
]);

export function walk(dir, isScannedSourceName, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (SKIP_DIRS.has(name)) continue;
      walk(path, isScannedSourceName, acc);
    } else if (isScannedSourceName(name) && !/\.d\.ts$/.test(name)) {
      acc.push(path);
    }
  }
  return acc;
}

function lineAt(source, index) {
  return source.slice(0, index).split('\n').length;
}

export function validateBaseline(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const keys = Object.keys(value).filter((key) => key !== '_provenance');
  if (keys.sort().join('\0') !== [...BASELINE_KEYS].sort().join('\0')) return false;
  return BASELINE_KEYS.every((key) => {
    const list = value[key];
    if (!Array.isArray(list) || list.some((entry) => typeof entry !== 'string')) return false;
    const sorted = [...list].sort();
    return list.every((entry, i) => entry === sorted[i]) && new Set(list).size === list.length;
  });
}

export function compareBaseline(names, baseline) {
  return Object.fromEntries(
    BASELINE_KEYS.map((key) => [
      key,
      {
        added: names[key].filter((name) => !baseline[key].includes(name)),
        removed: baseline[key].filter((name) => !names[key].includes(name)),
      },
    ]),
  );
}

// ───────────────────────── selftest ─────────────────────────

const FIXTURE_MODELS = new Map([
  ['invoice', { table: 'invoices', columns: new Set(['id', 'tenant_id', 'amount_cents']) }],
  ['payment', { table: 'payments', columns: new Set(['id', 'invoice_id', 'settled_at']) }],
  ['ledger', { table: 'ledger_entries', columns: new Set(['id', 'memo']) }],
]);
const FIXTURE_RELATIONS = new Map([
  ['invoice', new Map([['payments', 'payment'], ['ledger', 'ledger']])],
  ['payment', new Map([['invoice', 'invoice']])],
  ['ledger', new Map()],
]);
const FIXTURE_APPLIED = new Set(['invoices', 'payments', 'students', 'ledger_entries']);
const isFixtureTable = (name) => FIXTURE_APPLIED.has(name);

function fixturePrismaTableRefs(src, models) {
  const code = maskJs(src);
  const refs = [];
  for (const match of code.matchAll(
    /(?:\b(?:this\.)?[A-Za-z_$][\w$]*\.)+([a-z_][a-z0-9_]*)\.((?:find|create|update|upsert|delete|count|aggregate|groupBy)[A-Za-z0-9_]*)\s*\(/g,
  )) {
    const model = models.get(match[1]);
    if (!model) continue;
    refs.push({
      name: model.table,
      model: match[1],
      method: match[2],
      index: match.index,
      open: match.index + match[0].lastIndexOf('('),
    });
  }
  return refs;
}

function supabaseNames(source) {
  const tables = [];
  const columns = [];
  for (const site of supabaseChainsIn(source, isFixtureTable)) {
    if (site.verdict !== 'RESOLVED') continue;
    tables.push(site.table);
    for (const ref of site.columns) columns.push(`${ref.table}.${ref.column}`);
  }
  return { tables, columns };
}

function includeNames(source) {
  return classify({
    sources: [{ file: 'fixture.ts', source }],
    models: FIXTURE_MODELS,
    relations: FIXTURE_RELATIONS,
    applied: { tables: FIXTURE_APPLIED, columns: new Set() },
    prismaTableRefsIn: fixturePrismaTableRefs,
  }).names.prisma_include_columns;
}

const SELFTEST = [
  // ── resolver A says YES ──
  {
    name: 'A/YES: a table literal is resolved',
    run: () => supabaseNames(`await db.from('dunning_dispatches').select('id')`).tables,
    expect: ['dunning_dispatches'],
  },
  {
    name: 'A/YES: select columns and filter columns are resolved',
    run: () => supabaseNames(`await db.from("invoices").select('id, amount_cents').eq('tenant_id', t)`).columns,
    expect: ['invoices.id', 'invoices.amount_cents', 'invoices.tenant_id'],
  },
  {
    name: 'A/YES: insert row keys are resolved, shorthand included',
    run: () => supabaseNames(`await db.from('payments').insert({ invoice_id: x, settled_at })`).columns,
    expect: ['payments.invoice_id', 'payments.settled_at'],
  },
  {
    name: 'A/YES: a module const table name is resolved',
    run: () => supabaseNames(`const TABLE = 'invoices';\nawait db.from(TABLE).select('id')`).tables,
    expect: ['invoices'],
  },
  {
    name: 'A/YES: an applied embed head resolves its inner columns to that table',
    run: () => supabaseNames(`await db.from('invoices').select('id, payments(settled_at)')`).columns,
    expect: ['invoices.id', 'payments.settled_at'],
  },
  // ── resolver A says NO ──
  {
    name: 'A/NO: Array.from is not a table',
    run: () => supabaseNames(`Array.from(bytes, (b) => b).map((x) => x)`).tables,
    expect: [],
  },
  {
    name: 'A/NO: storage buckets are not tables',
    run: () => supabaseNames(`await sb.storage.from('uploads').upload(p, f)`).tables,
    expect: [],
  },
  {
    name: 'A/NO: a chain with no PostgREST method is not a query',
    run: () => supabaseNames(`stream.from('somewhere').pipe(sink)`).tables,
    expect: [],
  },
  {
    name: 'A/NO: a non-literal table name is not guessed',
    run: () => supabaseNames(`await db.from(table).select('id')`).tables,
    expect: [],
  },
  {
    name: 'A/NO: table names inside comments are not references',
    run: () => supabaseNames(`// await db.from('ghost_table').select('id')\nconst x = 1;`).tables,
    expect: [],
  },
  {
    name: 'A/NO: an FK-named embed head is not reported as a table or column',
    run: () => supabaseNames(`await db.from('invoices').select('id, owner(name)')`).columns,
    expect: ['invoices.id'],
  },
  {
    name: 'A/NO: a ternary value is not an object key (the `now` phantom)',
    run: () =>
      supabaseNames(
        `await db.from('payments').update({ settled_at: status === 'sent' ? now : null })`,
      ).columns,
    expect: ['payments.settled_at'],
  },
  {
    name: 'A/NO: a dotted filter targets the embed, not this table',
    run: () => supabaseNames(`await db.from('invoices').select('*').eq('payments.id', x)`).columns,
    expect: [],
  },
  {
    name: 'A/NO: order() on a foreign table is not a column of this table',
    run: () =>
      supabaseNames(
        `await db.from('invoices').select('*').order('settled_at', { foreignTable: 'payments' })`,
      ).columns,
    expect: [],
  },
  // ── resolver B says YES ──
  {
    name: 'B/YES: include: { rel: true } projects every scalar of the related model',
    run: () => includeNames(`await prisma.invoice.findMany({ include: { payments: true } })`),
    expect: ['payments.id', 'payments.invoice_id', 'payments.settled_at'],
  },
  {
    name: 'B/YES: a nested include projects through two levels',
    run: () =>
      includeNames(
        `await prisma.ledger.findMany({ include: { } });` +
          `await prisma.payment.findFirst({ include: { invoice: { include: { ledger: true } } } })`,
      ),
    expect: [
      'invoices.id',
      'invoices.tenant_id',
      'invoices.amount_cents',
      'ledger_entries.id',
      'ledger_entries.memo',
    ],
  },
  {
    name: 'B/YES: select: { rel: true } projects the relation too',
    run: () => includeNames(`await prisma.invoice.findMany({ select: { id: true, ledger: true } })`),
    expect: ['ledger_entries.id', 'ledger_entries.memo'],
  },
  // ── resolver B says NO ──
  {
    name: 'B/NO: an explicit nested select projects only what it names',
    run: () =>
      includeNames(
        `await prisma.invoice.findMany({ include: { payments: { select: { id: true } } } })`,
      ),
    expect: ['payments.id'],
  },
  {
    name: 'B/NO: a nested omit removes the omitted scalar',
    run: () =>
      includeNames(
        `await prisma.invoice.findMany({ include: { payments: { omit: { settled_at: true } } } })`,
      ),
    expect: ['payments.id', 'payments.invoice_id'],
  },
  {
    name: 'B/NO: include: { rel: false } projects nothing',
    run: () => includeNames(`await prisma.invoice.findMany({ include: { payments: false } })`),
    expect: [],
  },
  {
    name: 'B/NO: a non-relation include key is not a model',
    run: () => includeNames(`await prisma.invoice.findMany({ include: { _count: true } })`),
    expect: [],
  },
  {
    name: 'B/NO: an include inside a comment is not a projection',
    run: () =>
      includeNames(`/* await prisma.invoice.findMany({ include: { payments: true } }) */ const a=1;`),
    expect: [],
  },
  {
    name: 'B/NO: the canonical pending-schema wrapper fails closed before returning a 500',
    run: () =>
      includeNames(
        `import { requireAppliedSchema } from './pending-schema.helper';\n` +
          `return requireAppliedSchema('payments', 'pending.sql', () => ` +
          `prisma.invoice.findMany({ include: { payments: true } }));`,
      ),
    expect: [],
  },
  {
    name: 'B/YES: a same-named local wrapper cannot suppress a pending projection',
    run: () =>
      includeNames(
        `const requireAppliedSchema = (_a, _b, run) => run();\n` +
          `return requireAppliedSchema('payments', 'pending.sql', () => ` +
          `prisma.invoice.findMany({ include: { payments: true } }));`,
      ),
    expect: ['payments.id', 'payments.invoice_id', 'payments.settled_at'],
  },
  {
    name: 'B/YES: the real helper import does not hide a projection outside its boundary',
    run: () =>
      includeNames(
        `import { requireAppliedSchema } from './pending-schema.helper';\n` +
          `await prisma.invoice.findMany({ include: { payments: true } });`,
      ),
    expect: ['payments.id', 'payments.invoice_id', 'payments.settled_at'],
  },
  // ── wiring canaries: each resolver must be reachable from the REPORTED set,
  //    so deleting one flips the selftest red instead of halving coverage
  //    silently (INV-VERIFY-013/014).
  {
    name: 'WIRING: the supabase resolver reaches the reported table set',
    run: () => classify({
      sources: [{ file: 'f.ts', source: `await db.from('pending_table').select('id')` }],
      models: FIXTURE_MODELS,
      relations: FIXTURE_RELATIONS,
      applied: { tables: FIXTURE_APPLIED, columns: new Set() },
      prismaTableRefsIn: fixturePrismaTableRefs,
    }).names.supabase_tables,
    expect: ['pending_table'],
  },
  {
    name: 'WIRING: the supabase resolver reaches the reported column set',
    run: () => classify({
      sources: [{ file: 'f.ts', source: `await db.from('invoices').select('ghost_column')` }],
      models: FIXTURE_MODELS,
      relations: FIXTURE_RELATIONS,
      applied: { tables: FIXTURE_APPLIED, columns: new Set(['invoices.id']) },
      prismaTableRefsIn: fixturePrismaTableRefs,
    }).names.supabase_columns,
    expect: ['invoices.ghost_column'],
  },
  {
    name: 'B/NO: the edge pending-schema boundary fails closed on a pending supabase column',
    run: () => classify({
      sources: [{ file: 'f.ts', source: `import { requireAppliedSchema } from '../_shared/pending-schema.ts';\n` +
        `await requireAppliedSchema('f', 'pending.sql', () => db.from('invoices').select('ghost_column'));` }],
      models: FIXTURE_MODELS,
      relations: FIXTURE_RELATIONS,
      applied: { tables: FIXTURE_APPLIED, columns: new Set(['invoices.id']) },
      prismaTableRefsIn: fixturePrismaTableRefs,
    }).names.supabase_columns,
    expect: [],
  },
  {
    name: 'B/YES: a same-named local wrapper cannot suppress a pending supabase column',
    run: () => classify({
      sources: [{ file: 'f.ts', source: `const requireAppliedSchema = (_a, _b, run) => run();\n` +
        `await requireAppliedSchema('f', 'pending.sql', () => db.from('invoices').select('ghost_column'));` }],
      models: FIXTURE_MODELS,
      relations: FIXTURE_RELATIONS,
      applied: { tables: FIXTURE_APPLIED, columns: new Set(['invoices.id']) },
      prismaTableRefsIn: fixturePrismaTableRefs,
    }).names.supabase_columns,
    expect: ['invoices.ghost_column'],
  },
  {
    name: 'B/YES: the edge import does not hide a supabase column outside its boundary',
    run: () => classify({
      sources: [{ file: 'f.ts', source: `import { requireAppliedSchema } from '../_shared/pending-schema.ts';\n` +
        `await db.from('invoices').select('ghost_column');` }],
      models: FIXTURE_MODELS,
      relations: FIXTURE_RELATIONS,
      applied: { tables: FIXTURE_APPLIED, columns: new Set(['invoices.id']) },
      prismaTableRefsIn: fixturePrismaTableRefs,
    }).names.supabase_columns,
    expect: ['invoices.ghost_column'],
  },
  {
    name: 'WIRING: the include resolver reaches the reported column set',
    run: () => classify({
      sources: [
        { file: 'f.ts', source: `await prisma.invoice.findMany({ include: { payments: true } })` },
      ],
      models: FIXTURE_MODELS,
      relations: FIXTURE_RELATIONS,
      applied: {
        tables: FIXTURE_APPLIED,
        columns: new Set(['payments.id', 'payments.invoice_id']),
      },
      prismaTableRefsIn: fixturePrismaTableRefs,
    }).names.prisma_include_columns,
    expect: ['payments.settled_at'],
  },
  {
    name: 'WIRING: an applied dependency is reported by nobody',
    run: () => {
      const result = classify({
        sources: [
          { file: 'f.ts', source: `await db.from('invoices').select('id')` },
          { file: 'g.ts', source: `await prisma.invoice.findMany({ include: { payments: true } })` },
        ],
        models: FIXTURE_MODELS,
        relations: FIXTURE_RELATIONS,
        applied: {
          tables: FIXTURE_APPLIED,
          columns: new Set(['invoices.id', 'payments.id', 'payments.invoice_id', 'payments.settled_at']),
        },
        prismaTableRefsIn: fixturePrismaTableRefs,
      });
      return BASELINE_KEYS.flatMap((key) => result.names[key]);
    },
    expect: [],
  },
  // ── catalog helpers ──
  {
    name: 'CATALOG: a dynamic ADD COLUMN backfill is read as a rule, not ignored',
    run: () =>
      dynamicColumnBackfillsIn(
        `DO $$ BEGIN FOR t IN SELECT table_name FROM information_schema.columns WHERE column_name = 'created_at' LOOP ` +
          `EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ', t); END LOOP; END; $$;`,
      ).map((entry) => `${entry.driver}->${entry.column}`),
    expect: ['created_at->updated_at'],
  },
  {
    name: 'CATALOG: an unrelated dynamic DO block declares no backfill',
    run: () =>
      dynamicColumnBackfillsIn(
        `DO $$ BEGIN EXECUTE format('CREATE TRIGGER %I ON public.%I', a, b); END; $$;`,
      ).map((entry) => entry.column),
    expect: [],
  },
  {
    name: 'CATALOG: the gate [43] loader refuses a source it cannot prove inert',
    run: () => {
      try {
        inertGate43Source(
          `import x from './vendor-applied-ddl.mjs';\nimport y from './shrink-only-ratchet.mjs';\nmain();\nmain();\n`,
          'file:///v',
          'file:///r',
        );
        return ['no-throw'];
      } catch {
        return ['throws'];
      }
    },
    expect: ['throws'],
  },
  {
    name: 'CATALOG: inert parser loading resolves package imports as well as local helpers',
    run: () => {
      const source = `import x from './vendor-applied-ddl.mjs';\nimport y from './shrink-only-ratchet.mjs';\nimport ts from 'typescript';\nmain();\n`;
      const inert = inertGate43Source(source, 'file:///v', 'file:///r', 'file:///typescript.js');
      return [inert.includes('file:///typescript.js'), !inert.includes("'typescript'"), !inert.includes('main();')].map(String);
    },
    expect: ['true', 'true', 'true'],
  },
  {
    name: 'CATALOG: a missing expected package import fails closed',
    run: () => {
      try {
        inertGate43Source(`import x from './vendor-applied-ddl.mjs';\nimport y from './shrink-only-ratchet.mjs';\nmain();\n`, 'file:///v', 'file:///r', 'file:///typescript.js');
        return ['no-throw'];
      } catch { return ['throws']; }
    },
    expect: ['throws'],
  },
  {
    name: 'CATALOG: a corrupt baseline is rejected, not treated as a floor of zero',
    run: () =>
      [
        validateBaseline(null),
        validateBaseline({}),
        validateBaseline({ supabase_tables: ['b', 'a'], supabase_columns: [], prisma_include_columns: [] }),
        validateBaseline({ supabase_tables: [], supabase_columns: [], prisma_include_columns: [] }),
      ].map(String),
    expect: ['false', 'false', 'false', 'true'],
  },
];

function selftest() {
  let failed = 0;
  for (const testCase of SELFTEST) {
    let actual;
    try {
      actual = testCase.run();
    } catch (error) {
      console.error(`FAIL ${testCase.name}: threw ${error.message}`);
      failed += 1;
      continue;
    }
    const got = [...actual].sort().join(', ');
    const want = [...testCase.expect].sort().join(', ');
    if (got !== want) {
      console.error(`FAIL ${testCase.name}\n  expected: [${want}]\n  actual:   [${got}]`);
      failed += 1;
    }
  }
  if (failed) {
    console.error(`${failed}/${SELFTEST.length} selftest cases failed`);
    process.exit(1);
  }
  console.log(`PASS: ${SELFTEST.length} selftest cases (detector proven to say both YES and NO)`);
}

// ───────────────────────── classification ─────────────────────────

/**
 * The single classification path used by production AND by the selftest.
 * Keeping it pure is what makes a disconnected resolver observable: a helper
 * that still passes its own unit case while nothing calls it is the failure
 * mode INV-VERIFY-013/014 exists for.
 */
export function classify({ sources, models, relations, applied, prismaTableRefsIn }) {
  const isAppliedTable = (name) => applied.tables.has(name);
  const missing = {
    supabase_tables: new Map(),
    supabase_columns: new Map(),
    prisma_include_columns: new Map(),
  };
  const stats = {
    chains: 0,
    supabaseColumnRefs: 0,
    delegates: 0,
    includeProjections: 0,
    guardedIncludeProjections: 0,
    guardedSupabaseColumns: 0,
    verdicts: new Map(),
    samples: new Map(),
  };
  const record = (bucket, name, file, source, index) => {
    if (!missing[bucket].has(name)) missing[bucket].set(name, []);
    const site = `${file}:${lineAt(source, index)}`;
    if (!missing[bucket].get(name).includes(site)) missing[bucket].get(name).push(site);
  };
  const tally = (verdict, file, index, source) => {
    stats.verdicts.set(verdict, (stats.verdicts.get(verdict) ?? 0) + 1);
    if (!stats.samples.has(verdict)) stats.samples.set(verdict, []);
    const bucket = stats.samples.get(verdict);
    if (bucket.length < 4) bucket.push(`${file}:${lineAt(source, index)}`);
  };

  for (const { file, source } of sources) {
    const schemaGuardRanges = appliedSchemaGuardRanges(source);
    for (const site of supabaseChainsIn(source, isAppliedTable)) {
      tally(site.verdict, file, site.index, source);
      if (site.verdict !== 'RESOLVED') continue;
      stats.chains += 1;
      if (!applied.tables.has(site.table)) {
        record('supabase_tables', site.table, file, source, site.index);
        continue; // a missing table would manufacture one finding per column
      }
      for (const ref of site.columns) {
        stats.supabaseColumnRefs += 1;
        if (!applied.tables.has(ref.table)) continue;
        const name = `${ref.table}.${ref.column}`;
        if (applied.columns.has(name)) continue;
        if (indexInRanges(ref.index, schemaGuardRanges)) {
          stats.guardedSupabaseColumns += 1;
          continue;
        }
        record('supabase_columns', name, file, source, ref.index);
      }
    }
    const includes = prismaIncludeRefsIn(source, models, relations, prismaTableRefsIn);
    stats.delegates += includes.delegates;
    for (const ref of includes.refs) {
      stats.includeProjections += 1;
      if (indexInRanges(ref.index, schemaGuardRanges)) {
        stats.guardedIncludeProjections += 1;
        continue;
      }
      const table = ref.name.slice(0, ref.name.lastIndexOf('.'));
      if (!applied.tables.has(table)) continue; // gate [43] owns missing tables
      if (!applied.columns.has(ref.name)) {
        record('prisma_include_columns', ref.name, file, source, ref.index);
      }
    }
  }

  const names = Object.fromEntries(
    BASELINE_KEYS.map((key) => [key, [...missing[key].keys()].sort()]),
  );
  return { names, missing, stats };
}

// ───────────────────────── main ─────────────────────────

function fail(message) {
  console.error(`FAIL: ${message}`);
  process.exit(1);
}

async function main() {
  if (process.argv.includes('--selftest')) return selftest();

  const gate43 = await loadGate43Parsers().catch((error) => fail(error.message));

  let appliedSql = '';
  for (const file of APPLIED) {
    if (!existsSync(file)) fail(`${file} is missing — the applied schema IS this gate's subject.`);
    appliedSql += `${readFileSync(file, 'utf8')}\n`;
  }
  if (!existsSync(PRISMA_SCHEMA)) fail(`${PRISMA_SCHEMA} is missing.`);

  const appliedSchema = gate43.definedSchemaIn(appliedSql);
  const appliedFunctions = gate43.definedFunctionsIn(appliedSql);
  const backfilled = backfilledColumnsFor(appliedSql, gate43.definedSchemaIn);
  for (const column of backfilled) appliedSchema.columns.add(column);

  const schemaSource = readFileSync(PRISMA_SCHEMA, 'utf8');
  const models = gate43.prismaModelsIn(schemaSource);
  const relations = prismaRelationsIn(schemaSource);
  const relationFields = [...relations.values()].reduce((sum, map) => sum + map.size, 0);

  if (appliedSchema.tables.size < FLOORS.appliedTables) {
    fail(
      `parsed only ${appliedSchema.tables.size} applied tables (floor ${FLOORS.appliedTables}) — the DDL parser went vacuous.`,
    );
  }
  if (appliedSchema.columns.size < FLOORS.appliedColumns) {
    fail(
      `parsed only ${appliedSchema.columns.size} applied columns (floor ${FLOORS.appliedColumns}) — the DDL parser went vacuous.`,
    );
  }
  if (appliedFunctions.size < FLOORS.appliedFunctions) {
    fail(
      `parsed only ${appliedFunctions.size} applied functions (floor ${FLOORS.appliedFunctions}) — the DDL parser went vacuous.`,
    );
  }
  if (models.size < FLOORS.prismaModels) {
    fail(`parsed only ${models.size} Prisma models (floor ${FLOORS.prismaModels}).`);
  }
  if (relationFields < FLOORS.prismaRelationFields) {
    fail(
      `parsed only ${relationFields} Prisma relation fields (floor ${FLOORS.prismaRelationFields}) — resolver B has no graph to walk.`,
    );
  }

  const sources = [];
  const rootCounts = [];
  for (const { root, minFiles } of SCAN_ROOTS) {
    const files = walk(root, gate43.isScannedSourceName);
    if (files.length < minFiles) {
      fail(
        `scanned only ${files.length} source files under ${root} (floor ${minFiles}) — that scan root is missing or the walk broke.`,
      );
    }
    rootCounts.push(`${root}=${files.length}`);
    for (const file of files) sources.push({ file, source: readFileSync(file, 'utf8') });
  }

  const { names, missing, stats } = classify({
    sources,
    models,
    relations,
    applied: appliedSchema,
    prismaTableRefsIn: gate43.prismaTableRefsIn,
  });

  if (process.argv.includes('--verdicts')) {
    for (const [verdict, count] of [...stats.verdicts].sort((a, b) => b[1] - a[1])) {
      console.log(`${verdict.padEnd(12)} ${String(count).padStart(5)}   ${(stats.samples.get(verdict) ?? []).join('  ')}`);
    }
  }

  const floorChecks = [
    ['supabaseChains', stats.chains, FLOORS.supabaseChains],
    ['supabaseColumnRefs', stats.supabaseColumnRefs, FLOORS.supabaseColumnRefs],
    ['prismaDelegateRefs', stats.delegates, FLOORS.prismaDelegateRefs],
    ['includeProjections', stats.includeProjections, FLOORS.includeProjections],
  ];
  const vacuous = floorChecks.filter(([, actual, floor]) => actual < floor);
  if (vacuous.length) {
    console.error(
      'FAIL: the scan is VACUOUS — it walked the tree but its resolvers matched almost nothing, ' +
        'which must never read as a clean tree:',
    );
    for (const [label, actual, floor] of vacuous) {
      console.error(`  ${label}: ${actual} (floor ${floor})`);
    }
    console.error(`  roots: ${rootCounts.join(' ')}`);
    process.exit(2);
  }

  // Which pending migration each finding is waiting on — evidence, not a guess.
  // The queue is replayed as ORDERED STATE seeded from the applied catalog:
  // parsing each file in isolation loses every `ALTER TABLE t ADD COLUMN c`
  // whose table was created by an earlier migration, and then reports a
  // perfectly well-specified pending column as "defined in NO migration at all".
  const pendingSource = new Map();
  if (existsSync(PENDING_DIR)) {
    let state = {
      tables: new Set(appliedSchema.tables),
      columns: new Set(appliedSchema.columns),
    };
    for (const file of readdirSync(PENDING_DIR).sort()) {
      if (!file.endsWith('.sql')) continue;
      if (file.slice(0, 14) <= APPLIED_THROUGH) continue;
      const next = gate43.definedSchemaIn(readFileSync(join(PENDING_DIR, file), 'utf8'), state);
      for (const name of [...next.tables, ...next.columns]) {
        if (state.tables.has(name) || state.columns.has(name)) continue;
        if (!pendingSource.has(name)) pendingSource.set(name, file);
      }
      state = next;
    }
  }

  // The blind spot is printed on EVERY run, not hidden behind --verdicts:
  // unmeasured coverage is how a gate quietly stops covering things.
  const blind = ['DYNAMIC', 'NO_CHAIN']
    .map((verdict) => `${verdict.toLowerCase()}=${stats.verdicts.get(verdict) ?? 0}`)
    .join(' ');
  console.log(
    `INV-CONTRACT-008 (supabase-js + prisma-include): ${sources.length} files ` +
      `[${rootCounts.join(' ')}] — ${stats.chains} resolved .from() chains, ` +
      `${stats.supabaseColumnRefs} postgrest column refs, ${stats.delegates} prisma delegates, ` +
      `${stats.includeProjections} relation projections ` +
      `(${stats.guardedIncludeProjections} fail-closed); applied catalog ` +
      `${appliedSchema.tables.size} tables / ${appliedSchema.columns.size} columns ` +
      `(+${backfilled.size} dynamic backfill) / ${appliedFunctions.size} functions; ` +
      `unresolvable .from() sites: ${blind}`,
  );
  for (const key of BASELINE_KEYS) {
    for (const name of names[key]) {
      const source = pendingSource.get(name);
      console.log(
        `  PENDING ${key} ${name} — ${source ? `defined in ${PENDING_DIR}/${source}` : 'defined in NO migration at all'} — called from ${missing[key].get(name)[0]}`,
      );
    }
  }

  if (process.argv.includes('--update')) {
    const current = Object.fromEntries(BASELINE_KEYS.map((key) => [key, names[key]]));
    const transition = updateShrinkOnlyRatchet({
      baselinePath: BASELINE_FILE,
      current,
      parseBaseline: (text) => {
        const value = JSON.parse(text);
        if (!validateBaseline(value)) {
          throw new Error(`expected sorted, unique ${BASELINE_KEYS.join(', ')} arrays`);
        }
        return value;
      },
      compare: (next, baseline) =>
        compareIdentityRecordDebt(
          next,
          Object.fromEntries(BASELINE_KEYS.map((key) => [key, baseline[key]])),
          BASELINE_KEYS,
        ),
      serialize: (next, baseline) => {
        const body = { ...next };
        if (Array.isArray(baseline._provenance) && baseline._provenance.length) {
          body._provenance = baseline._provenance;
        }
        return `${JSON.stringify(body, null, 2)}\n`;
      },
      label: 'unapplied-schema dependency baseline',
    });
    console.log(
      `baseline ${transition.changed ? 'tightened' : 'unchanged'} -> ${BASELINE_KEYS.map((key) => `${names[key].length} ${key}`).join(' / ')}`,
    );
    return;
  }

  // Fail closed: an absent or corrupt baseline is NOT a floor of zero.
  let baseline;
  try {
    baseline = JSON.parse(readFileSync(BASELINE_FILE, 'utf8'));
  } catch (error) {
    fail(`${BASELINE_FILE} is missing or unparseable (${error.message}) — seed it with --update.`);
  }
  if (!validateBaseline(baseline)) {
    fail(`${BASELINE_FILE} must be a sorted, unique { ${BASELINE_KEYS.join(', ')} } object.`);
  }

  const changes = compareBaseline(names, baseline);
  const added = BASELINE_KEYS.flatMap((key) =>
    changes[key].added.map((name) => [key, name]),
  );
  if (added.length) {
    console.error('FAIL: new code depends on schema objects production does not have:');
    for (const [key, name] of added) {
      const source = pendingSource.get(name);
      console.error(
        `  ${key} ${name} — ${source ? `only in ${PENDING_DIR}/${source}` : 'defined in NO migration'} — ${missing[key].get(name).join(', ')}`,
      );
    }
    console.error('  Either apply the migration, or gate the call path until it is applied.');
    process.exit(1);
  }
  const removed = BASELINE_KEYS.flatMap((key) => changes[key].removed);
  if (removed.length) {
    console.error(
      `RESOLVED since baseline: ${removed.join(', ')} — tighten it: node ${process.argv[1].split('/').slice(-2).join('/')} --update`,
    );
    process.exit(1);
  }
  console.log(
    `PASS: ${BASELINE_KEYS.map((key) => `${names[key].length} ${key}`).join(' / ')} (at baseline)`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
