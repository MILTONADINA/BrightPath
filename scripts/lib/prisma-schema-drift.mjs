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
import { readFileSync } from 'node:fs';
import { extractAttrs, stripAttrs, indexKey, normOpts, squash } from './prisma-attr-parse.mjs';

const FIELD = /^(\w+)\s+(Unsupported\("[^"]*"\)|[\w.]+)(\[\]|\?)?\s*(.*)$/;
const norm = (s) => s.replace(/\s+/g, ' ').trim();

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

// Identify a model by "<schema>.<table>" (auth.users and public.users coexist).
const tableName = (model) => {
  const mm = model.idx.map((i) => i.match(/^@@map\("([^"]+)"\)/)).find(Boolean);
  const sc = model.idx.map((i) => i.match(/^@@schema\("([^"]+)"\)/)).find(Boolean);
  return `${sc ? sc[1] : 'public'}.${mm ? mm[1] : model.name}`;
};

function fkKey(model, f, side) {
  const r = f.attrs.match(/@relation\((.*)\)/);
  if (!r || !/fields:/.test(r[1])) return null;
  const fields = r[1].match(/fields:\s*\[([^\]]*)\]/)?.[1].replace(/\s/g, '');
  const refs = r[1].match(/references:\s*\[([^\]]*)\]/)?.[1].replace(/\s/g, '');
  // Prisma omits onDelete when it equals the default (SetNull if optional, else
  // Restrict); NoAction and Restrict both block the delete, so fold them.
  let del = r[1].match(/onDelete:\s*(\w+)/)?.[1] ?? (f.mod === '?' ? 'SetNull' : 'Restrict');
  if (del === 'NoAction') del = 'Restrict';
  const upd = r[1].match(/onUpdate:\s*(\w+)/)?.[1] ?? 'default';
  const target = side.models.has(f.type) ? tableName(side.models.get(f.type)) : f.type;
  return { key: `${tableName(model)}(${fields})->${target}(${refs})`, act: `del=${del} upd=${upd}` };
}

// Index identity is the definition (names are not compared), so N indexes with one
// definition are N entries: the first keeps the plain key, copy k>=2 is `<key> (copy k)`.
function addIdx(out, key) {
  const n = (out.idxCount.get(key) ?? 0) + 1;
  out.idxCount.set(key, n);
  out.idx.add(n === 1 ? key : `${key} (copy ${n})`);
}

function facts(side) {
  const out = { ignored: new Map(), models: new Set(), cols: new Map(), fks: new Map(), fkActs: new Map(), idx: new Set(), idxCount: new Map(), enums: new Map() };
  for (const [n, m] of side.models) {
    const t = tableName(m);
    out.models.add(t);
    // @@ignore hides a whole model from the Prisma client: a flip either way is drift.
    out.ignored.set(t, m.idx.some((i) => /^@@ignore\b/.test(i)) ? '@@ignore' : '');
    for (const [fn, f] of m.fields) {
      const fk = fkKey(m, f, side);
      if (fk) {
        (out.fkActs.get(fk.key) ?? out.fkActs.set(fk.key, []).get(fk.key)).push(fk.act);
        continue;
      }
      if (side.models.has(f.type)) continue; // back-relation field, not a column
      const attrs = stripAttrs(f.attrs, ['relation', 'unique', 'id']);
      out.cols.set(`${t}.${fn}`, norm(`${f.type}${f.mod} ${attrs}`));
      // field-level @id/@unique carry their own sort/length/ops/clustered options
      for (const a of extractAttrs(f.attrs)) {
        if (a.name !== 'id' && a.name !== 'unique') continue;
        const o = normOpts(a.args);
        addIdx(out, `${t} @@${a.name === 'id' ? 'id' : 'unique'}([${fn}${o ? `(${o})` : ''}])`);
      }
    }
    for (const i of m.idx) {
      if (/^@@(map|schema|ignore)\b/.test(i)) continue;
      const a = extractAttrs(i)[0];
      // every model-level attribute with arguments is keyed; an unknown one is kept verbatim
      addIdx(out, `${t} ${a && /^@@/.test(a.raw) ? indexKey(a.name, a.args) : i}`);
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

export function diff(expectedText, actualText) {
  const E = facts(parse(expectedText));
  const A = facts(parse(actualText));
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
  cmp('fk', E.fks, A.fks);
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
  const pos = args.filter((a, i) => !a.startsWith('--') && !(allowIdx >= 0 && i === allowIdx + 1) && !(rIdx >= 0 && i === rIdx + 1));
  const { forward, reverse } = diff(readFileSync(pos[0], 'utf8'), readFileSync(pos[1], 'utf8'));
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
  process.exit(blocking.length || stale.length || unpinned.length || newReverse.length || staleReverse.length ? 1 : 0);
}
