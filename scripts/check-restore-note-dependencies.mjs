#!/usr/bin/env node
/**
 * Gate [73] restore notes (INV-TENANCY-030, feature 14 FR-007): prove that every restore or
 * forward-recovery note in scripts/migration-review-declarations.json names the later
 * migrations an operator must revert first, gives a removal order that the database accepts,
 * and states the rows and data the reversal puts at risk.
 *
 * The objects a note acts on are the identifiers in its prose that the creating file itself
 * creates or changes (tables, functions, triggers, indexes, constraints, policies and added
 * columns written table.column). For each of them the later migrations that depend on it are
 * derived from the chain, never from the note:
 *
 *   - a later file names the object (table, function, trigger, index, constraint, policy);
 *   - a later statement on the same table names an added column, or a later foreign key
 *     references that table through the column;
 *   - a later foreign key references the exact column set of a unique index or constraint the
 *     note removes (the key it depends on, even when the key is never named).
 *
 * Rules (each failure names the file):
 *   R1 every derived later migration is named in the note's "Revert first" sentence, and the
 *      note says "No later migration mentions these objects" only when none exists;
 *   R2 the list is complete: no "and N more" truncation, no name that is not a later file;
 *   R3 order: a column or foreign key on an earlier table that references a new table, and a
 *      trigger on an earlier table that runs a new function, are removed before that table or
 *      function; a new table that references a key on an earlier table is removed before the key;
 *   R4 a note that puts back a narrower CHECK, UNIQUE or NOT NULL names the rows that block it;
 *   R5 a note that removes columns or tables holding written values says to export them first.
 *
 * Usage:
 *   node scripts/check-restore-note-dependencies.mjs            # report every note's derived list
 *   node scripts/check-restore-note-dependencies.mjs --check    # exit 1 on any rule failure
 *   node scripts/check-restore-note-dependencies.mjs --write --check   # regenerate the revert-first
 *        lists in the declarations file from the chain, then check; follow with
 *        node scripts/add-migration-review-declarations.mjs to write the comments
 *   node scripts/check-restore-note-dependencies.mjs --check --declarations <file> --migrations-dir <dir>
 */
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { splitStatements, stripComments, parseQName } from './check-migration-rls.mjs';
import { readMigrationDir } from './check-migration-review.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DECLARATIONS_FILE = 'scripts/migration-review-declarations.json';
const MIGRATIONS_DIR = 'supabase/migrations';

const IDENT = String.raw`(?:"(?:[^"]|"")+"|[A-Za-z_][A-Za-z0-9_$]*)`;
const QNAME = String.raw`${IDENT}(?:\s*\.\s*${IDENT})?`;
const MIGRATION_TOKEN = /\b\d{14}_[a-z0-9_]+\b/g;

const nameOf = (text) => parseQName(text).name;
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const word = (name) => new RegExp(`(?<![A-Za-z0-9_$])"?${escape(name)}"?(?![A-Za-z0-9_$])`, 'i');

function balanced(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    const c = text[i];
    if (c === "'" || c === '"') {
      const q = c;
      i += 1;
      while (i < text.length && !(text[i] === q && text[i + 1] !== q)) i += text[i] === q ? 2 : 1;
    } else if (c === '(') depth += 1;
    else if (c === ')') { depth -= 1; if (depth === 0) return text.slice(open + 1, i); }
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
    } else if (c === '(') { depth += 1; buf += c; } else if (c === ')') { depth -= 1; buf += c; } else if (c === ',' && depth === 0) { items.push(buf.trim()); buf = ''; } else buf += c;
  }
  if (buf.trim()) items.push(buf.trim());
  return items;
}

const cols = (text) => splitTopLevel(text).map((c) => c.trim().replace(/^"|"$/g, '').toLowerCase().split(/\s+/)[0]);
const sameSet = (a, b) => a.length === b.length && [...a].sort().join(',') === [...b].sort().join(',');

/** Foreign keys of one item of a CREATE TABLE body or one ALTER TABLE action. */
function foreignKeysOf(item, fromTable) {
  const out = [];
  const table = item.match(new RegExp(String.raw`^(?:constraint\s+(${IDENT})\s+)?foreign\s+key\s*\(([^)]*)\)\s*references\s+(${QNAME})\s*(?:\(([^)]*)\))?`, 'i'));
  if (table) {
    out.push({ name: table[1] ? nameOf(table[1]) : null, fromTable, cols: cols(table[2]), refTable: nameOf(table[3]), refCols: table[4] ? cols(table[4]) : ['id'] });
    return out;
  }
  const col = item.match(new RegExp(String.raw`^(${IDENT})\s[\s\S]*?\breferences\s+(${QNAME})\s*(?:\(([^)]*)\))?`, 'i'));
  if (col && !/^(?:constraint|primary|unique|check|exclude)\b/i.test(item)) {
    out.push({ name: null, fromTable, cols: [nameOf(col[1])], refTable: nameOf(col[2]), refCols: col[3] ? cols(col[3]) : ['id'] });
  }
  return out;
}

/** What one migration creates or changes, read from its statements. */
export function factsOf(sql) {
  const f = { tables: new Set(), functions: new Set(), triggers: [], indexes: [], constraints: [], columns: [], policies: [], fks: [], statements: [] };
  for (const raw of splitStatements(stripComments(sql))) {
    const s = raw.trim();
    f.statements.push(s);
    let m;
    if ((m = s.match(new RegExp(String.raw`^create\s+(?:unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?(${QNAME})\s*\(`, 'i')))) {
      const t = nameOf(m[1]);
      f.tables.add(t);
      for (const item of splitTopLevel(balanced(s, s.indexOf('(', m.index + m[0].length - 1)))) {
        f.fks.push(...foreignKeysOf(item, t));
        const k = item.match(new RegExp(String.raw`^constraint\s+(${IDENT})\s+(unique|primary\s+key|check|foreign\s+key|exclude)`, 'i'));
        if (k) f.constraints.push({ name: nameOf(k[1]), table: t, kind: k[2].toLowerCase() });
      }
    } else if ((m = s.match(new RegExp(String.raw`^create\s+(?:or\s+replace\s+)?function\s+(${QNAME})\s*\(`, 'i')))) {
      f.functions.add(nameOf(m[1]));
    } else if ((m = s.match(new RegExp(String.raw`^create\s+(?:or\s+replace\s+)?(?:constraint\s+)?trigger\s+(${IDENT})\s[\s\S]*?\bon\s+(${QNAME})[\s\S]*?\bexecute\s+(?:function|procedure)\s+(${QNAME})\s*\(`, 'i')))) {
      f.triggers.push({ name: nameOf(m[1]), table: nameOf(m[2]), fn: nameOf(m[3]) });
    } else if ((m = s.match(new RegExp(String.raw`^create\s+(unique\s+)?index\s+(?:concurrently\s+)?(?:if\s+not\s+exists\s+)?(${IDENT})\s+on\s+(?:only\s+)?(${QNAME})\s*(?:using\s+\w+\s*)?\(`, 'i')))) {
      const open = s.indexOf('(', m.index + m[0].length - 1);
      f.indexes.push({ name: nameOf(m[2]), table: nameOf(m[3]), unique: Boolean(m[1]), cols: cols(balanced(s, open)), partial: /\)\s*where\b/i.test(s.slice(open)) });
    } else if ((m = s.match(new RegExp(String.raw`^create\s+policy\s+(${IDENT})\s+on\s+(${QNAME})`, 'i')))) {
      f.policies.push({ name: nameOf(m[1]), table: nameOf(m[2]) });
    } else if ((m = s.match(new RegExp(String.raw`^alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(${QNAME})\s+`, 'i')))) {
      const t = nameOf(m[1]);
      for (const action of splitTopLevel(s.slice(m[0].length))) {
        let a;
        if ((a = action.match(new RegExp(String.raw`^add\s+column\s+(?:if\s+not\s+exists\s+)?(${IDENT})\s`, 'i')))) {
          const c = nameOf(a[1]);
          f.columns.push({ table: t, col: c });
          for (const fk of foreignKeysOf(action.replace(/^add\s+column\s+(?:if\s+not\s+exists\s+)?/i, ''), t)) f.fks.push(fk);
        } else if ((a = action.match(new RegExp(String.raw`^add\s+(constraint\s+(${IDENT})\s+)?(unique|primary\s+key|check|foreign\s+key|exclude)\b`, 'i')))) {
          const kind = a[3].toLowerCase().replace(/\s+/g, ' ');
          const rest = action.replace(/^add\s+/i, '');
          if (kind === 'foreign key') f.fks.push(...foreignKeysOf(rest, t));
          const u = kind === 'unique' || kind === 'primary key' ? rest.match(/(?:unique|primary\s+key)\s*(?:nulls\s+(?:not\s+)?distinct\s*)?\(([^)]*)\)/i) : null;
          f.constraints.push({ name: a[2] ? nameOf(a[2]) : null, table: t, kind, cols: u ? cols(u[1]) : null });
        } else if ((a = action.match(new RegExp(String.raw`^alter\s+(?:column\s+)?(${IDENT})\s`, 'i')))) {
          f.columns.push({ table: t, col: nameOf(a[1]), altered: true });
        }
      }
    }
  }
  return f;
}

/** The subject table of a statement, when it is about one table. */
function subjectOf(s) {
  const forms = [
    String.raw`^alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(${QNAME})`,
    String.raw`^create\s+(?:unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?(${QNAME})`,
    String.raw`^create\s+(?:unique\s+)?index\s+(?:concurrently\s+)?(?:if\s+not\s+exists\s+)?${IDENT}\s+on\s+(?:only\s+)?(${QNAME})`,
  ];
  for (const re of forms) { const m = s.match(new RegExp(re, 'i')); if (m) return nameOf(m[1]); }
  return null;
}

/** Split a note into sentences; sentences that only describe a no-op are not reversal steps. */
export function noteSentences(lines) {
  return lines.join(' ').split(/(?<=[.])\s+(?=[A-Z])/).filter(Boolean);
}

/** Identifiers in note prose: `name`, `table.column`, `fn()`. */
function tokens(text) {
  const out = [];
  for (const m of text.matchAll(/(?<![A-Za-z0-9_.])([a-z_][a-z0-9_]*(?:\.[a-z_][a-z0-9_]*)?)(\(\))?/g)) out.push({ token: m[1], at: m.index, call: Boolean(m[2]) });
  return out;
}

/**
 * The objects one note acts on. `at` is the position of the first mention inside the reversal
 * steps (from the sentence that opens the reversal), which is the order an operator follows.
 */
export function noteObjects(lines, facts) {
  const steps = noteSentences(lines).filter((s) => !/\bno-op\b/i.test(s) && !/^Revert first\b/.test(s) && !/^No later migration\b/.test(s));
  const opens = steps.findIndex((s) => /^Reversal is\b|\bis the reversal\b|\bReversal is a new migration\b/.test(s));
  const reversal = (opens >= 0 ? steps.slice(opens) : steps).join(' ');
  const firstAt = new Map();
  for (const { token, at, call } of tokens(reversal)) {
    const key = call ? `${token}()` : token;
    if (!firstAt.has(key)) firstAt.set(key, at);
    if (call && !firstAt.has(token)) firstAt.set(token, at);
  }
  const text = steps.join(' ');
  const objects = new Map();
  const add = (key, obj) => { if (!objects.has(key)) objects.set(key, { ...obj, at: firstAt.get(key) ?? (key.endsWith('()') ? firstAt.get(key.slice(0, -2)) : undefined) }); };
  const names = new Map();
  for (const t of facts.tables) names.set(t, { kind: 'table', name: t });
  for (const tr of facts.triggers) names.set(tr.name, { kind: 'trigger', name: tr.name, table: tr.table, fn: tr.fn });
  for (const ix of facts.indexes) names.set(ix.name, { ...ix, kind: 'index' });
  for (const k of facts.constraints) if (k.name) names.set(k.name, { ...k, kind: 'constraint', constraintKind: k.kind });
  for (const p of facts.policies) if (!names.has(p.name)) names.set(p.name, { ...p, kind: 'policy' });
  const columns = new Map(facts.columns.map((c) => [`${c.table}.${c.col}`, { kind: 'column', table: c.table, name: c.col }]));
  for (const { token, call } of tokens(text)) {
    if (token.includes('.')) { if (columns.has(token)) add(token, columns.get(token)); continue; }
    const fn = facts.functions.has(token) && (call || !names.has(token));
    if (fn) add(`${token}()`, { kind: 'function', name: token });
    else if (names.has(token)) add(token, names.get(token));
  }
  return objects;
}

const NOT_ALIAS = /^(?:where|on|set|join|left|right|inner|outer|full|cross|using|group|order|limit|returning|values|select|for|as|and|or|union|except|intersect|having|window|when|then|else|end|default|add|alter|drop|enable|disable|force|no|owner|rename|to|is|in|not)$/i;

/**
 * Does one statement of a later file read or write column `c` of table `t`? A statement on that
 * table (ALTER, CREATE INDEX/POLICY/TRIGGER ... ON t) counts on a co-mention; a statement on
 * another table counts only through a foreign key onto `t` that names `c`; any other statement
 * (function body, INSERT, UPDATE, view, COMMENT) counts when it qualifies `c` by `t` or by an
 * alias of `t`, lists `c` for INSERT INTO t / UPDATE t SET, or is the function a trigger on `t`
 * runs and reads NEW.c or OLD.c.
 */
function statementUsesColumn(s, t, c, later, triggerTables) {
  const T = word(t);
  const C = word(c);
  if (!T.test(s) && !/^create\s+(?:or\s+replace\s+)?function\b/i.test(s)) return false;
  if (!C.test(s)) return false;
  const subject = subjectOf(s);
  if (subject === t) return true;
  if (subject !== null) return later.facts.fks.some((fk) => fk.refTable === t && fk.refCols.includes(c) && T.test(s));
  const ec = escape(c);
  const et = escape(t);
  const fn = s.match(new RegExp(String.raw`^create\s+(?:or\s+replace\s+)?function\s+(${QNAME})\s*\(`, 'i'));
  if (fn && (triggerTables.get(nameOf(fn[1])) ?? new Set()).has(t) && new RegExp(String.raw`\b(?:new|old)\s*\.\s*"?${ec}\b`, 'i').test(s)) return true;
  if (!T.test(s)) return false;
  if (new RegExp(String.raw`(?<![A-Za-z0-9_$])"?${et}"?\s*\.\s*"?${ec}"?(?![A-Za-z0-9_$])`, 'i').test(s)) return true;
  for (const m of s.matchAll(new RegExp(String.raw`(?<![A-Za-z0-9_$])(?:"?public"?\s*\.\s*)?"?${et}"?\s+(?:as\s+)?([a-z_][a-z0-9_]*)`, 'gi'))) {
    if (!NOT_ALIAS.test(m[1]) && new RegExp(String.raw`(?<![A-Za-z0-9_$])${escape(m[1])}\s*\.\s*"?${ec}"?(?![A-Za-z0-9_$])`, 'i').test(s)) return true;
  }
  const ins = s.match(new RegExp(String.raw`\binsert\s+into\s+(?:"?public"?\s*\.\s*)?"?${et}"?\s*\(([^)]*)\)`, 'i'));
  if (ins && cols(ins[1]).includes(c)) return true;
  if (new RegExp(String.raw`\bupdate\s+(?:only\s+)?(?:"?public"?\s*\.\s*)?"?${et}"?\b[\s\S]*?\bset\b[\s\S]*?(?<![A-Za-z0-9_$.])"?${ec}"?\s*=`, 'i').test(s)) return true;
  return new RegExp(String.raw`\bcomment\s+on\s+column\s+(?:"?public"?\s*\.\s*)?"?${et}"?\s*\.\s*"?${ec}\b`, 'i').test(s);
}

/** Later migrations that depend on one object. */
function dependsOn(obj, later, triggerTables) {
  if (obj.kind === 'column') return later.facts.statements.some((s) => statementUsesColumn(s, obj.table, obj.name, later, triggerTables));
  if (word(obj.name).test(later.stripped)) return true;
  const key = (obj.kind === 'index' && obj.unique && !obj.partial) || (obj.kind === 'constraint' && obj.cols);
  if (key) return later.facts.fks.some((fk) => fk.refTable === obj.table && sameSet(fk.refCols, obj.cols));
  return false;
}

/** Derived revert-first list for every note, plus rule failures. */
export function analyse(json, files) {
  const chain = files.map((f) => ({ name: f.name, stem: f.name.replace(/\.sql$/, ''), facts: factsOf(f.sql), stripped: stripComments(f.sql) }));
  const index = new Map(chain.map((c, i) => [c.name, i]));
  const stems = new Set(chain.map((c) => c.stem));
  const triggerTables = new Map();
  for (const c of chain) for (const tr of c.facts.triggers) { if (!triggerTables.has(tr.fn)) triggerTables.set(tr.fn, new Set()); triggerTables.get(tr.fn).add(tr.table); }
  const results = [];
  for (const [file, note] of Object.entries(json.restore ?? {})) {
    const problems = [];
    const i = index.get(file);
    if (i === undefined) { results.push({ file, required: [], problems: [`${file}: no such migration`] }); continue; }
    const own = chain[i];
    const objects = noteObjects(note.lines, own.facts);
    const required = new Map();
    for (const later of chain.slice(i + 1)) {
      for (const obj of objects.values()) {
        if (dependsOn(obj, later, triggerTables)) { if (!required.has(later.stem)) required.set(later.stem, []); required.get(later.stem).push(obj.name); }
      }
    }
    const sentences = noteSentences(note.lines);
    const listed = new Set(sentences.filter((s) => /\brevert(?:ed)? first\b/i.test(s)).flatMap((s) => s.match(MIGRATION_TOKEN) ?? []));
    const text = sentences.join(' ');
    // R1 / R2
    for (const [stem, objs] of required) if (!listed.has(stem)) problems.push(`R1 ${file}: revert first ${stem} (it depends on ${[...new Set(objs)].join(', ')})`);
    if (required.size && /No later migration (?:mentions|depends on) these objects/.test(text)) problems.push(`R1 ${file}: says no later migration depends on these objects, but ${required.size} do`);
    if (/\band \d+ more\b/.test(text)) problems.push(`R2 ${file}: the revert-first list is truncated ("and N more")`);
    for (const stem of listed) {
      if (!stems.has(stem)) problems.push(`R2 ${file}: revert-first names ${stem}, which is not a migration`);
      else if (index.get(`${stem}.sql`) <= i) problems.push(`R2 ${file}: revert-first names ${stem}, which is not later`);
    }
    // R3 order (positions within the reversal steps)
    const pos = (name) => objects.get(name)?.at;
    const newTables = own.facts.tables;
    for (const fk of own.facts.fks) {
      if (newTables.has(fk.fromTable) && newTables.has(fk.refTable) && fk.fromTable !== fk.refTable) {
        const from = pos(fk.fromTable);
        const to = pos(fk.refTable);
        const cut = fk.name ? pos(fk.name) : undefined;
        if (from !== undefined && to !== undefined && from > to && !(cut !== undefined && cut < to)) problems.push(`R3 ${file}: table ${fk.fromTable} references ${fk.refTable} but is removed after it`);
      }
      if (!newTables.has(fk.fromTable) && newTables.has(fk.refTable)) {
        const dep = Math.min(...[fk.name, ...fk.cols.map((c) => `${fk.fromTable}.${c}`)].filter(Boolean).map(pos).filter((p) => p !== undefined));
        const target = pos(fk.refTable);
        if (target !== undefined && Number.isFinite(dep) && dep > target) problems.push(`R3 ${file}: ${fk.fromTable}.${fk.cols.join(',')} references ${fk.refTable} but is removed after it`);
      }
      if (newTables.has(fk.fromTable) && !newTables.has(fk.refTable)) {
        for (const obj of objects.values()) {
          const isKey = (obj.kind === 'index' && obj.unique) || (obj.kind === 'constraint' && obj.cols);
          if (isKey && obj.table === fk.refTable && sameSet(obj.cols, fk.refCols) && pos(fk.fromTable) !== undefined && pos(fk.fromTable) > obj.at) {
            problems.push(`R3 ${file}: ${fk.fromTable} references key ${obj.name} but is removed after it`);
          }
        }
      }
    }
    for (const tr of own.facts.triggers) {
      if (!newTables.has(tr.table) && own.facts.functions.has(tr.fn) && pos(`${tr.fn}()`) !== undefined && pos(tr.name) !== undefined && pos(tr.name) > pos(`${tr.fn}()`)) {
        problems.push(`R3 ${file}: trigger ${tr.name} on ${tr.table} runs ${tr.fn}() but is removed after it`);
      }
    }
    // R4 narrower restores name the rows that block them
    for (const m of text.matchAll(/(?:put back the earlier definition of constraint|re-add constraint|re-add|rebuild index|put back the earlier index) ([a-z]+_[a-z0-9_]*)/g)) {
      const blocks = sentences.some((s) => s.includes(m[1]) && /\b(?:fails?|violate|blocks?)\b/.test(s) && /\brows?\b/i.test(s));
      if (!blocks) problems.push(`R4 ${file}: puts back ${m[1]} without naming the rows that would block it`);
    }
    for (const m of text.matchAll(/make ([a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*) required again/g)) {
      const blocks = sentences.some((s) => s.includes(m[1]) && /\bnull\b/.test(s) && /\brows?\b/i.test(s));
      if (!blocks) problems.push(`R4 ${file}: makes ${m[1]} required without naming the null rows`);
    }
    // R5 data loss is stated with an export step
    const removesColumns = /\bremove column\b|\bremov\w*\b[^.]*\bcolumns?\s+[a-z_]+\.[a-z_]+/.test(text);
    if (removesColumns && !sentences.some((s) => /\bexport\b/i.test(s) && /\bcolumns?\b/.test(s))) problems.push(`R5 ${file}: removes columns but never says to export their values first`);
    const removesTables = [...objects.values()].some((o) => o.kind === 'table');
    if (removesTables && !sentences.some((s) => /\bexport\b/i.test(s) && /\b(?:rows?|tables?)\b/.test(s))) problems.push(`R5 ${file}: removes tables but never says to export their rows first`);
    results.push({ file, required: [...required.keys()], listed: [...listed], problems });
  }
  return results;
}

const REVERT_FIRST_LIST = /(\bRevert first\b[^()]*\()([^)]*)(\))/;
const NO_LATER = /No later migration (?:mentions|depends on) these objects\./;

/**
 * Regenerate the revert-first lists from the chain (never by hand): every derived later
 * migration that a note does not yet name is added to its "Revert first" sentence, and a note
 * that says no later migration depends on its objects gets a "Revert first, newest first"
 * sentence instead. Names already listed stay; a list keeps its order (oldest first when it was
 * written oldest first, newest first otherwise). Returns the notes changed.
 */
export function updateRevertFirst(json, files) {
  const changed = [];
  for (const r of analyse(json, files)) {
    const missing = r.required.filter((stem) => !(r.listed ?? []).includes(stem));
    if (!missing.length) continue;
    const note = json.restore[r.file];
    const at = note.lines.findIndex((l) => REVERT_FIRST_LIST.test(l));
    if (at >= 0) {
      note.lines[at] = note.lines[at].replace(REVERT_FIRST_LIST, (_, head, list, tail) => {
        const old = list.match(MIGRATION_TOKEN) ?? [];
        const ascending = old.length > 1 && old.every((s, k) => k === 0 || old[k - 1] < s);
        const merged = [...new Set([...old, ...missing])].sort();
        return `${head}${(ascending ? merged : merged.reverse()).join(', ')}${tail}`;
      });
    } else {
      const k = note.lines.findIndex((l) => NO_LATER.test(l));
      const sentence = `Revert first, newest first, the later migrations that depend on these objects (${[...missing].sort().reverse().join(', ')}).`;
      if (k >= 0) note.lines[k] = note.lines[k].replace(NO_LATER, sentence);
      else note.lines.splice(1, 0, sentence);
    }
    changed.push(r.file);
  }
  return changed;
}

function argValue(argv, flag) { const k = argv.indexOf(flag); return k >= 0 ? argv[k + 1] : undefined; }

export function main(argv = process.argv.slice(2), log = console.log) {
  const declarationsPath = resolve(argValue(argv, '--declarations') ?? join(REPO_ROOT, DECLARATIONS_FILE));
  const json = JSON.parse(readFileSync(declarationsPath, 'utf8'));
  const files = readMigrationDir(resolve(argValue(argv, '--migrations-dir') ?? join(REPO_ROOT, MIGRATIONS_DIR)));
  if (argv.includes('--write')) {
    const changed = updateRevertFirst(json, files);
    writeFileSync(declarationsPath, `${JSON.stringify(json, null, 2)}\n`);
    log(`WROTE: revert-first lists regenerated in ${changed.length} notes`);
  }
  const results = analyse(json, files);
  const problems = results.flatMap((r) => r.problems);
  if (!argv.includes('--check')) for (const r of results) log(`${r.file}: revert first ${r.required.length ? r.required.join(', ') : '(none)'}`);
  for (const p of problems) log(`  ${p}`);
  log(`${problems.length ? 'FAIL' : 'PASS'}: restore-note dependencies - ${results.length} notes, ${problems.length} problems`);
  return problems.length ? 1 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main());
