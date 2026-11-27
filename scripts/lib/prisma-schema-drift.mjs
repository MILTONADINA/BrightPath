#!/usr/bin/env node
// Structural diff of two Prisma schemas: models, columns, enums, FKs, indexes.
//
//   node scripts/lib/prisma-schema-drift.mjs <expected.prisma> <actual.prisma> [--allow <file>] [--json]
//
// expected = backend/prisma/schema.prisma (introspected from hosted DB)
// actual   = `prisma db pull` of a database rebuilt from supabase/migrations
//
// FORWARD drift  = expected has it, actual lacks it or differs  -> gate failure
// REVERSE drift  = actual has it, expected lacks it             -> columns/FKs/indexes/enums
//                  report only; an extra TABLE is blocking unless listed in
//                  --reverse-allow <file> (one "extra_table <schema.table>" per line,
//                  a ratchet: a listed table that no longer drifts is STALE-REVERSE).
// --allow file: one entry per line (# comments) naming documented forward items that
// must not fail the gate. Missing-* entries are "<kind> <object>"; *_mismatch entries
// also pin the values: "<kind> <object> expected=[<e>] actual=[<a>]", so a later,
// different change to an allowed column is NOT hidden. A bare
// "<kind> <object>" mismatch entry is BLOCKING (reported as UNPINNED-ALLOW with the
// pin to use): copy the values from the FORWARD line of a real replay.
// --set-null-columns file: one "<rebuilt fk id>\t<column,list>" line per constraint with a
// PostgreSQL column-list SET NULL / SET DEFAULT action (pg_constraint.confdelsetcols). It is
// the only evidence that a wider rebuilt FK nulls only the declared columns; without it a
// SET NULL / SET DEFAULT scoped FK never folds (see nullingConfined).
// --fk-actions file: one "<rebuilt fk id>\t<confdeltype>\t<confupdtype>" line per FK
// (pg_constraint), the rebuilt side's real referential actions. `prisma db pull` cannot
// always carry ON DELETE RESTRICT: for an optional composite relation it prints no onDelete
// at all (measured: alumni(tenant_id, organization_id) -> organizations(tenant_id, id) has
// ON DELETE RESTRICT and introspects with no onDelete), and the optional-relation default is
// SetNull, so a RESTRICT-vs-SET NULL mismatch is invisible in the projection. With this file
// EVERY rebuilt FK's actions come from the catalog and the declared side is compared as
// Prisma understands it (optional -> SetNull, required -> Restrict, onUpdate -> Cascade). A
// rebuilt FK with no catalog line is unverified, which never equals a declared action: the
// gate fails closed.
import { readFileSync } from 'node:fs';
import { extractAttrs, stripAttrs, indexKey, normOpts, squash, collapse } from './prisma-attr-parse.mjs';

const FIELD = /^(\w+)\s+(Unsupported\("[^"]*"\)|[\w.]+)(\[\]|\?)?\s*(.*)$/;
const norm = collapse;

// Prisma's PostgreSQL type mapping makes `String` = `text` and `Json` = `jsonb` by
// default (prisma.io/docs/orm/overview/databases/postgresql, "Type mappings Prisma to
// PostgreSQL"). A native type that spells out that default is not part of a column's
// identity: `String @db.Text` and the bare `String` that `prisma db pull` prints today
// are the same database column. Only the DEFAULT is folded, so `@db.VarChar(255)`,
// `@db.Char(3)`, `@db.Json` (json, not jsonb) and every other native type stay drift.
const DEFAULT_NATIVE = { String: 'Text', Json: 'JsonB' };
// `@updatedAt` is applied by Prisma Client on write and has no DDL at all: no
// introspection can ever report it, so it is not a database fact.
const CLIENT_ONLY_ATTRS = ['relation', 'unique', 'id', 'updatedAt', 'map'];

// Remove a trailing `// comment`, ignoring `//` inside a quoted string (e.g. a
// default of "http://...").
export function stripComment(raw) {
  let q = false;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (c === '"' && raw[i - 1] !== '\\') q = !q;
    else if (!q && c === '/' && raw[i + 1] === '/') return raw.slice(0, i);
  }
  return raw;
}

export const allowKey = (d) =>
  d.expected !== undefined ? `${d.kind} ${d.object} expected=[${d.expected}] actual=[${d.actual}]` : `${d.kind} ${d.object}`;

export function parse(text) {
  const models = new Map();
  const enums = new Map();
  let cur = null;
  for (const raw of text.split('\n')) {
    const line = stripComment(raw).trim();
    if (!line) continue;
    let m;
    if ((m = line.match(/^(model|view|enum)\s+(\w+)\s*\{$/))) {
      cur = { kind: m[1], name: m[2], fields: new Map(), idx: [], values: [] };
      continue;
    }
    if (line === '}') {
      if (cur) (cur.kind === 'enum' ? enums : models).set(cur.name, cur);
      cur = null;
      continue;
    }
    if (!cur) continue;
    if (cur.kind === 'enum') {
      if (line.startsWith('@@')) cur.idx.push(norm(line));
      else cur.values.push(norm(line)); // `NAME` or `NAME @map("db")`: the map is the DB value
      continue;
    }
    if (line.startsWith('@@')) {
      cur.idx.push(norm(line));
      continue;
    }
    if ((m = line.match(FIELD))) {
      cur.fields.set(m[1], { type: m[2], mod: m[3] || '', attrs: norm(m[4]) });
    }
  }
  return { models, enums };
}

// pg_constraint.confdeltype / confupdtype letters. The catalog is the only trustworthy
// source for a rebuilt FK's action (see the --fk-actions note above).
export const FK_ACTION = { a: 'NoAction', r: 'Restrict', c: 'Cascade', n: 'SetNull', d: 'SetDefault' };
// A rebuilt FK with no catalog line: it never compares equal to a declared action, so the
// gate fails closed rather than falling back to the projection this evidence replaces.
const UNVERIFIED = 'unverified';

// The action string both sides compare. The DECLARED side is what schema.prisma states,
// with Prisma's own defaults: onDelete SetNull for an optional relation and Restrict for a
// required one, onUpdate Cascade. The PROJECTED form is only for unit specs that diff two
// schemas with no database evidence; there NoAction is folded into Restrict, since the
// projection cannot tell them apart for a nullable FK.
const declaredAction = (args, optional) => {
  const del = args.match(/onDelete:\s*(\w+)/)?.[1] ?? (optional ? 'SetNull' : 'Restrict');
  const upd = args.match(/onUpdate:\s*(\w+)/)?.[1] ?? 'Cascade';
  return `del=${del} upd=${upd}`;
};
const projectedAction = (args, optional) => {
  let del = args.match(/onDelete:\s*(\w+)/)?.[1] ?? (optional ? 'SetNull' : 'Restrict');
  if (del === 'NoAction') del = 'Restrict';
  const upd = args.match(/onUpdate:\s*(\w+)/)?.[1] ?? 'default';
  return `del=${del} upd=${upd}`;
};

// Identify a model by "<schema>.<table>" (auth.users and public.users coexist).
const tableName = (model) => {
  const mm = model.idx.map((i) => i.match(/^@@map\("([^"]+)"\)/)).find(Boolean);
  const sc = model.idx.map((i) => i.match(/^@@schema\("([^"]+)"\)/)).find(Boolean);
  return `${sc ? sc[1] : 'public'}.${mm ? mm[1] : model.name}`;
};

// A field-level `@map("db_column")` renames the Prisma field only: the database column
// keeps the mapped name, so every column, index and foreign key the diff compares must
// be keyed by the DATABASE name (the rebuilt side is introspected, so it only ever
// names the real column). Without this, a renamed field reads as one missing column
// plus one missing index plus one missing FK.
const mapName = (attrs) => attrs.match(/(?:^|\s)@map\("([^"]+)"\)/)?.[1];

const dbFieldNames = (models) => {
  const out = new Map();
  for (const [name, m] of models) {
    const f2db = new Map();
    for (const [fn, f] of m.fields) f2db.set(fn, mapName(f.attrs) ?? fn);
    out.set(name, f2db);
  }
  return out;
};
const dbCols = (f2db, list) => list.split(',').filter(Boolean).map((c) => f2db.get(c) ?? c).join(',');

function fkKey(model, f, side, f2db, dbmaps) {
  const r = f.attrs.match(/@relation\((.*)\)/);
  if (!r || !/fields:/.test(r[1])) return null;
  const fields = r[1].match(/fields:\s*\[([^\]]*)\]/)?.[1].replace(/\s/g, '');
  const refs = r[1].match(/references:\s*\[([^\]]*)\]/)?.[1].replace(/\s/g, '');
  const target = side.models.has(f.type) ? tableName(side.models.get(f.type)) : f.type;
  const targetCols = dbmaps.get(f.type) ? dbCols(dbmaps.get(f.type), refs) : refs;
  return {
    key: `${tableName(model)}(${dbCols(f2db, fields)})->${target}(${targetCols})`,
    args: r[1],
    optional: f.mod === '?',
  };
}

// Index identity is the definition (names are not compared), so N indexes with one
// definition are N entries: the first keeps the plain key, copy k>=2 is `<key> (copy k)`.
function addIdx(out, key) {
  const n = (out.idxCount.get(key) ?? 0) + 1;
  out.idxCount.set(key, n);
  out.idx.add(n === 1 ? key : `${key} (copy ${n})`);
}

// A column's identity is its DATABASE type: the bare default native type is folded
// (see DEFAULT_NATIVE) and client-only attributes are dropped (see CLIENT_ONLY_ATTRS).
// Only a parsed TOP-LEVEL attribute is removed: an attribute spelling that appears inside
// a quoted default (`@default("@db.Text")`, `dbgenerated("'@db.Text'::text")`) is a value
// and stays compared verbatim.
function columnFacts(type, mod, attrs) {
  const base = type.replace(/\[\]$/, '');
  const def = DEFAULT_NATIVE[base];
  const dropped = def ? [...CLIENT_ONLY_ATTRS, `db.${def}`] : CLIENT_ONLY_ATTRS;
  return norm(`${type}${mod} ${stripAttrs(attrs, dropped)}`);
}

// mode: 'declared'  -> the side is schema.prisma; its action is what it states (Prisma defaults)
//       'catalog'   -> the side is the rebuilt schema; its action is the pg_constraint letter
//                      for that FK (catalogue Map<fk id, string[]>, one entry per constraint)
//       'projected' -> schema-vs-schema only (unit specs): no database evidence
function facts(side, mode = 'projected', catalogue = null) {
  const out = { ignored: new Map(), models: new Set(), cols: new Map(), nullable: new Map(), fks: new Map(), fkActs: new Map(), idx: new Set(), idxCount: new Map(), enums: new Map() };
  const dbmaps = dbFieldNames(side.models);
  // A rebuilt FK id with several constraints (duplicate FKs) consumes the catalog's action
  // list in order; the per-key sort below makes the assignment order irrelevant.
  const consumed = new Map();
  for (const [n, m] of side.models) {
    const t = tableName(m);
    const f2db = dbmaps.get(n);
    out.models.add(t);
    // @@ignore hides a whole model from the Prisma client: a flip either way is drift.
    out.ignored.set(t, m.idx.some((i) => /^@@ignore\b/.test(i)) ? '@@ignore' : '');
    for (const [fn, f] of m.fields) {
      const fk = fkKey(m, f, side, f2db, dbmaps);
      if (fk) {
        let act;
        if (mode === 'declared') act = declaredAction(fk.args, fk.optional);
        else if (mode === 'catalog') {
          const i = consumed.get(fk.key) ?? 0;
          consumed.set(fk.key, i + 1);
          act = (catalogue.get(fk.key) ?? [])[i] ?? UNVERIFIED;
        } else act = projectedAction(fk.args, fk.optional);
        (out.fkActs.get(fk.key) ?? out.fkActs.set(fk.key, []).get(fk.key)).push(act);
        continue;
      }
      if (side.models.has(f.type)) continue; // back-relation field, not a column
      const attrs = f.attrs;
      out.cols.set(`${t}.${f2db.get(fn)}`, columnFacts(f.type, f.mod, attrs));
      // Nullability is not part of the column FACT string comparison alone; the scoped-FK
      // fold needs it, because PostgreSQL MATCH SIMPLE enforces a composite FK only when
      // every child column is non-null.
      out.nullable.set(`${t}.${f2db.get(fn)}`, f.mod === '?');
      // field-level @id/@unique carry their own sort/length/ops/clustered options
      for (const a of extractAttrs(f.attrs)) {
        if (a.name !== 'id' && a.name !== 'unique') continue;
        const o = normOpts(a.args);
        addIdx(out, `${t} @@${a.name === 'id' ? 'id' : 'unique'}([${f2db.get(fn)}${o ? `(${o})` : ''}])`);
      }
    }
    for (const i of m.idx) {
      if (/^@@(map|schema|ignore)\b/.test(i)) continue;
      const a = extractAttrs(i)[0];
      // every model-level attribute with arguments is keyed; an unknown one is kept verbatim
      addIdx(out, `${t} ${a && /^@@/.test(a.raw) ? indexKey(a.name, a.args, f2db) : i}`);
    }
  }
  for (const [n, e] of side.enums) {
    // DB identity of the enum type (@@map/@@schema) plus every value with its @map
    const mp = e.idx.map((i) => i.match(/^@@map\("([^"]+)"\)/)).find(Boolean);
    const sc = e.idx.map((i) => i.match(/^@@schema\("([^"]+)"\)/)).find(Boolean);
    out.enums.set(n, `${sc ? sc[1] : 'public'}.${mp ? mp[1] : n}: ${[...e.values].map(squash).sort().join(',')}`);
  }
  // FK multiplicity: N FKs with one definition are N entries (first keeps the plain key,
  // copy k>=2 is `<key> (copy k)`). Actions are sorted per key so declaration order is irrelevant.
  for (const [key, acts] of out.fkActs) {
    acts.sort().forEach((act, i) => out.fks.set(i === 0 ? key : `${key} (copy ${i + 1})`, act));
  }
  return out;
}

// FK identity. `public.t(c1,c2)->public.p(id,tenant)` in the two directions:
//   - the rebuilt side states a SCOPED form of the declared FK (same child table, same
//     target table, same actions, and the declared column lists are contained in the
//     rebuilt ones, with EVERY extra child column NON-NULL). PostgreSQL MATCH SIMPLE
//     skips the referential check for a row with any NULL FK column, so an extra NULLABLE
//     column would let the rebuilt constraint admit a row the declared one refuses. Only
//     when every extra child column is NOT NULL does the rebuilt constraint enforce what
//     schema.prisma states; the extra trailing columns then only add the tenant/
//     organization scope predicate. Prisma cannot express that form when the child's FK
//     column is unique and the relation is one-to-one (validate: "A one-to-one relation
//     must use unique fields on the defining side"), which is the shape backend code
//     includes.
//   - the declared side stating MORE columns than the rebuilt side can hold is drift.
// A SET NULL / SET DEFAULT action is NOT part of the scope predicate: PostgreSQL nulls
// EVERY referencing column of the constraint, so widening class_section_id -> classes(id)
// to (class_section_id, tenant_id) -> classes(id, tenant_id) while keeping SetNull makes a
// parent delete null the NOT NULL tenant_id and fail, a delete the declared FK permits.
// PostgreSQL confines the nulling only in the column-list form
// `ON DELETE SET NULL (class_section_id)`, and `prisma db pull` DISCARDS that list (both
// forms introspect to the same `onDelete: SetNull` relation), so a nulling fold is admitted
// only on catalog evidence naming exactly the declared columns (nullingConfined).
// A different target, a different action or a different declared column still drifts.
const FK_KEY = /^([\w.]+)\(([^)]*)\)->([\w.]+)\(([^)]*)\)$/;
const parseFk = (key) => {
  const m = key.replace(/ \(copy \d+\)$/, '').match(FK_KEY);
  return m && { child: m[1], cols: m[2].split(','), target: m[3], refs: m[4].split(',') };
};
// Every (child column, referenced column) PAIR the declared FK states must also be a pair
// of the rebuilt constraint, at the same ordinal (a composite FK checks each pair
// positionally); the rebuilt constraint must state strictly more pairs. Returns the
// rebuilt-side positions that are NOT part of the declared pairs, or null when the
// declared pairs are not all present.
const extraPairs = (e, a) => {
  if (a.cols.length <= e.cols.length || a.cols.length !== a.refs.length || e.cols.length !== e.refs.length) return null;
  const used = new Set();
  const contained = e.cols.every((ec, i) => {
    const j = a.cols.findIndex((ac, idx) => !used.has(idx) && ac === ec && a.refs[idx] === e.refs[i]);
    if (j < 0) return false;
    used.add(j);
    return true;
  });
  if (!contained) return null;
  return a.cols.map((_, i) => i).filter((i) => !used.has(i));
};
// PostgreSQL's referential actions that write child columns to NULL / to their default on a
// parent delete or update. Neither is confined to the declared columns unless the DDL adds
// a column list, and PostgreSQL allows one only for ON DELETE ("a column list with SET
// DEFAULT is only supported for ON DELETE actions"), so an ON UPDATE nulling action can
// never be folded: the wider constraint always touches the scope column too.
const NULLING = new Set(['SetNull', 'SetDefault']);
const fkId = (p) => `${p.child}(${p.cols.join(',')})->${p.target}(${p.refs.join(',')})`;
const nullingActions = (act) =>
  Object.fromEntries(act.split(' ').map((p) => p.split('=')));

// `prisma db pull` cannot carry the column list: `ON DELETE SET NULL` and
// `ON DELETE SET NULL (class_section_id)` introspect to the SAME `onDelete: SetNull`
// relation (measured with the pinned Prisma 7.10.0 against a scratch PostgreSQL 17), so the
// projection can never prove that a wider constraint nulls only the declared columns. The
// database catalog can (pg_constraint.confdelsetcols) and scripts/check-migration-replay.sh
// passes it as `evidence` (rebuilt FK id -> the column lists its constraints name). A
// nulling fold is admitted only when one such list names EXACTLY the declared child
// columns; anything else -- no evidence, an extra scope column, an ON UPDATE action -- fails
// closed to missing_fk.
const nullingConfined = (e, a, act, evidence) => {
  const { del, upd } = nullingActions(act);
  if (!NULLING.has(del) && !NULLING.has(upd)) return true;
  if (NULLING.has(upd)) return false;
  const want = [...e.cols].sort().join(',');
  return (evidence.get(fkId(a)) ?? []).some((cols) => [...cols].sort().join(',') === want);
};

// The rebuilt constraint states the declared FK's column pairs plus scope columns, and every
// extra child column is NOT NULL, so the wider constraint enforces what the declaration
// states. The referential ACTION is deliberately not part of this structural test: a
// different action on an otherwise scoped constraint is an action mismatch, and the caller
// reports it with the catalog's action rather than as a bare missing FK.
const isScopedCandidate = (declared, rebuilt, nullable) => {
  const e = parseFk(declared);
  const a = parseFk(rebuilt);
  if (!e || !a || e.child !== a.child || e.target !== a.target) return { ok: false };
  const extra = extraPairs(e, a);
  // Unknown nullability fails closed: the fold is only allowed on proven NOT NULL columns.
  if (extra === null || !extra.every((i) => nullable.get(`${a.child}.${a.cols[i]}`) === false)) return { ok: false };
  return { ok: true, e, a };
};

// opts.setNullColumns: Map<rebuilt FK id, string[][]> of the column lists PostgreSQL
// column-list SET NULL / SET DEFAULT constraints name (catalog evidence; see
// nullingConfined). Omitted = no evidence, so every nulling scoped fold fails closed.
// opts.fkActions: Map<rebuilt FK id, string[]> of `del=<name> upd=<name>` action strings read
// from pg_constraint (see the --fk-actions note at the top). When present, EVERY rebuilt FK's
// action comes from it and a missing line is UNVERIFIED drift; when absent the comparator
// falls back to the two-schema projection (unit specs only).
export function diff(expectedText, actualText, opts = {}) {
  const evidence = opts.setNullColumns ?? new Map();
  const catalogue = opts.fkActions ?? null;
  const E = facts(parse(expectedText), catalogue ? 'declared' : 'projected', catalogue);
  const A = facts(parse(actualText), catalogue ? 'catalog' : 'projected', catalogue);
  const fwd = [];
  const rev = [];
  const cmp = (kind, eMap, aMap, eqFn = (a, b) => a === b) => {
    for (const [k, v] of eMap) {
      if (!aMap.has(k)) fwd.push({ kind: `missing_${kind}`, object: k });
      else if (!eqFn(v, aMap.get(k))) fwd.push({ kind: `${kind}_mismatch`, object: k, expected: v, actual: aMap.get(k) });
    }
    for (const k of aMap.keys()) if (!eMap.has(k)) rev.push({ kind: `extra_${kind}`, object: k });
  };
  const asMap = (set) => new Map([...set].map((x) => [x, x]));
  cmp('table', asMap(E.models), asMap(A.models));
  for (const [t, v] of E.ignored) {
    if (A.ignored.has(t) && A.ignored.get(t) !== v) {
      fwd.push({ kind: 'ignore_mismatch', object: t, expected: v || '(not ignored)', actual: A.ignored.get(t) || '(not ignored)' });
    }
  }
  cmp('column', E.cols, A.cols);
  cmp('enum', E.enums, A.enums);
  const consumed = new Set();
  for (const [k, v] of E.fks) {
    if (A.fks.has(k)) {
      if (A.fks.get(k) !== v) fwd.push({ kind: 'fk_mismatch', object: k, expected: v, actual: A.fks.get(k) });
      continue;
    }
    let scoped = null;
    for (const ak of A.fks.keys()) {
      if (consumed.has(ak)) continue;
      const cand = isScopedCandidate(k, ak, A.nullable);
      if (cand.ok) { scoped = { key: ak, ...cand }; break; }
    }
    if (scoped) {
      // The catalog states a different action on the scoped constraint: that difference IS
      // the drift, so report it with the real action (a nulling fold cannot apply anyway).
      const actualAct = A.fks.get(scoped.key);
      if (actualAct !== v) {
        consumed.add(scoped.key);
        fwd.push({ kind: 'fk_mismatch', object: k, expected: v, actual: actualAct });
      } else if (nullingConfined(scoped.e, scoped.a, v, evidence)) consumed.add(scoped.key);
      else fwd.push({ kind: 'missing_fk', object: k });
    } else fwd.push({ kind: 'missing_fk', object: k });
  }
  for (const k of A.fks.keys()) if (!E.fks.has(k) && !consumed.has(k)) rev.push({ kind: 'extra_fk', object: k });
  cmp('index', asMap(E.idx), asMap(A.idx));
  return { forward: fwd, reverse: rev };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const flag = (f) => args.includes(f);
  const allowIdx = args.indexOf('--allow');
  const allow = new Set();
  if (allowIdx >= 0) {
    for (const l of readFileSync(args[allowIdx + 1], 'utf8').split('\n')) {
      const t = l.replace(/#.*$/, '').trim();
      if (t) allow.add(norm(t));
    }
  }
  const rIdx = args.indexOf('--reverse-allow');
  const rAllow = new Set();
  if (rIdx >= 0) {
    for (const l of readFileSync(args[rIdx + 1], 'utf8').split('\n')) {
      const t = l.replace(/#.*$/, '').trim();
      if (t) rAllow.add(norm(t));
    }
  }
  // Database evidence for the SET NULL / SET DEFAULT fold rule: one
  // `<rebuilt FK id>\t<confined column list>` line per column-list constraint (the catalog
  // is the only source -- prisma db pull drops the list). Absent or empty = no evidence.
  const snIdx = args.indexOf('--set-null-columns');
  const setNullColumns = new Map();
  if (snIdx >= 0) {
    for (const l of readFileSync(args[snIdx + 1], 'utf8').split('\n')) {
      const [fk, cols] = l.split('\t');
      if (!fk || !cols) continue;
      const k = norm(fk);
      if (!setNullColumns.has(k)) setNullColumns.set(k, []);
      setNullColumns.get(k).push(cols.split(','));
    }
  }
  // Database evidence for FK actions: one `<rebuilt FK id>\t<confdeltype>\t<confupdtype>`
  // line per FK. Passing the flag at all (even with an empty file) switches the rebuilt side
  // to the catalog: a FK with no line is unverified, never a projection guess. A letter the
  // map does not know stays an untranslatable name, so it can never match a declared action.
  const faIdx = args.indexOf('--fk-actions');
  const fkActions = faIdx >= 0 ? new Map() : null;
  if (fkActions) {
    const name = (code) => FK_ACTION[code] ?? `?(conf${code})`;
    for (const l of readFileSync(args[faIdx + 1], 'utf8').split('\n')) {
      const [fk, del, upd] = l.split('\t');
      if (!fk || !del || !upd) continue;
      const k = norm(fk);
      if (!fkActions.has(k)) fkActions.set(k, []);
      fkActions.get(k).push(`del=${name(del.trim())} upd=${name(upd.trim())}`);
    }
  }
  const pos = args.filter(
    (a, i) =>
      !a.startsWith('--') &&
      !(allowIdx >= 0 && i === allowIdx + 1) &&
      !(rIdx >= 0 && i === rIdx + 1) &&
      !(snIdx >= 0 && i === snIdx + 1) &&
      !(faIdx >= 0 && i === faIdx + 1),
  );
  const { forward, reverse } = diff(readFileSync(pos[0], 'utf8'), readFileSync(pos[1], 'utf8'), { setNullColumns, fkActions });
  const bareKey = (d) => `${d.kind} ${d.object}`;
  const unpinned = forward.filter((d) => d.expected !== undefined && !allow.has(allowKey(d)) && allow.has(bareKey(d)));
  // A bare entry no longer allows anything: it would hide a later, different change.
  const isAllowed = (d) => allow.has(allowKey(d));
  const blocking = forward.filter((d) => !isAllowed(d));
  const rKey = (d) => `${d.kind} ${d.object}`;
  const newReverse = reverse.filter((d) => d.kind === 'extra_table' && !rAllow.has(rKey(d)));
  const rLive = new Set(reverse.map(rKey));
  const staleReverse = [...rAllow].filter((a) => !rLive.has(a));
  if (flag('--json')) console.log(JSON.stringify({ forward, reverse, blocking }, null, 1));
  else {
    for (const d of forward) console.log(`FORWARD ${d.kind} ${d.object}${d.expected ? `  expected=[${d.expected}] actual=[${d.actual}]` : ''}${isAllowed(d) ? '  (allowed)' : ''}`);
    for (const d of reverse) console.log(`REVERSE ${d.kind} ${d.object}${newReverse.includes(d) ? '  (NEW: table has no Prisma model)' : ''}`);
  }
  for (const s of staleReverse) console.log(`STALE-REVERSE ${s}  (no longer drifts: remove it from the reverse-allow file)`);
  // Ratchet: an allowlist entry that no longer drifts must be deleted.
  const live = new Set(forward.flatMap((d) => (unpinned.includes(d) ? [bareKey(d)] : [allowKey(d)])));
  const stale = [...allow].filter((a) => !live.has(a));
  for (const s of stale) console.log(`STALE-ALLOW ${s}  (no longer drifts: remove it from the allow file)`);
  for (const d of unpinned) console.log(`UNPINNED-ALLOW ${bareKey(d)}  (pin: ${allowKey(d)})`);
  console.log(`drift: forward=${forward.length} blocking=${blocking.length} reverse=${reverse.length} stale_allow=${stale.length} unpinned_allow=${unpinned.length} new_reverse_tables=${newReverse.length} stale_reverse=${staleReverse.length}`);
  // NOT process.exit(): with stdout on a pipe (the gate pipes this through awk) Node's
  // writes are asynchronous and process.exit() discards whatever is still queued -- measured
  // here as 1743 of 6682 lines delivered -- which hid STALE-ALLOW and the summary line from
  // the gate's own output. process.exitCode lets Node flush first and keeps the same status.
  process.exitCode = blocking.length || stale.length || unpinned.length || newReverse.length || staleReverse.length ? 1 : 0;
}
