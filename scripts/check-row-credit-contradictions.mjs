#!/usr/bin/env node
/**
 * Row-credit contradiction gate (INV-VERIFY-201).
 *
 * A requirement row of features/feature-NN-*.md is credited when a test TITLE
 * names the row label (FR-012, US-21.5, SC-003, NFR-004) together with the
 * feature's requirement id (BP-...-NNN) or feature number. A title containing
 * NOT_PROVEN says the opposite: the test exists, the row is not credited.
 * Both may not stand at once on one surface (backend jest, portal vitest,
 * Flutter test). This checker reports, per surface:
 *
 *   (a) a crediting title that encloses, or is enclosed by, a NOT_PROVEN title
 *       naming the same row label;
 *   (b) a crediting title and a NOT_PROVEN title elsewhere on the same surface
 *       (another file, or a non-nested title of the same file) naming the same
 *       ROW KEY: same label AND the same requirement id or feature number. A row
 *       label alone never joins two rows (FR-012 exists in many features).
 *
 * Titles are read statically: string literals, string concatenation, Dart
 * adjacent strings and template literals whose interpolations are bare names
 * of string constants declared once in the same file. Anything else is
 * UNRESOLVED and reported, never guessed.
 *
 * Reviewed exceptions live in scripts/row-credit-contradictions.reviewed.json;
 * an entry that no longer matches a real contradiction is an error.
 *
 * Usage: node scripts/check-row-credit-contradictions.mjs [--root DIR] [--reviewed FILE] [--json] [--unresolved]
 *   --unresolved lists every UNRESOLVED title (the count is always printed).
 * Exit: 0 clean; 1 unreviewed contradiction, stale reviewed entry or empty walk; 2 usage.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const REVIEWED_RELATIVE_PATH = 'scripts/row-credit-contradictions.reviewed.json';

export const SURFACES = [
  { surface: 'backend', dir: 'backend/src', lang: 'ts', match: (f) => f.endsWith('.spec.ts') },
  {
    surface: 'portal',
    dir: 'apps/portal/src',
    lang: 'ts',
    match: (f) => f.endsWith('.test.ts') || f.endsWith('.test.tsx'),
  },
  {
    surface: 'flutter',
    dir: 'apps/flutter/test',
    lang: 'dart',
    match: (f) => f.endsWith('_test.dart'),
  },
];

const TS_CALLS = new Set(['describe', 'it', 'test']);
const DART_CALLS = new Set(['group', 'test', 'testWidgets']);
const TS_TABLE_MODIFIERS = new Set(['each', 'for', 'skipIf', 'runIf']);
const REGEX_PRECEDING_KEYWORDS = new Set([
  'return',
  'typeof',
  'case',
  'do',
  'else',
  'in',
  'of',
  'new',
  'delete',
  'void',
  'throw',
  'instanceof',
  'yield',
  'await',
]);

// ---------------------------------------------------------------- tokenizer

const isIdStart = (c) => /[A-Za-z_$]/.test(c);
const isIdPart = (c) => /[A-Za-z0-9_$]/.test(c);

function decodeEscape(src, i) {
  const c = src[i + 1];
  const map = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' };
  if (c === 'u' && src[i + 2] === '{') {
    const end = src.indexOf('}', i + 3);
    return [String.fromCodePoint(parseInt(src.slice(i + 3, end), 16)), end + 1];
  }
  if (c === 'u') return [String.fromCharCode(parseInt(src.slice(i + 2, i + 6), 16)), i + 6];
  if (c === 'x') return [String.fromCharCode(parseInt(src.slice(i + 2, i + 4), 16)), i + 4];
  if (c === '\n') return ['', i + 2];
  return [c in map ? map[c] : c, i + 2];
}

/**
 * Tokenizes TypeScript or Dart far enough to find calls and their string
 * arguments. Returns tokens {t, v, line, parts?, exprs?}; t is one of
 * id | num | str | tpl | p (punctuation).
 */
export function tokenize(src, lang) {
  const toks = [];
  let i = 0;
  let line = 1;
  const n = src.length;
  const countLines = (a, b) => {
    for (let k = a; k < b; k++) if (src[k] === '\n') line++;
  };
  const prevSig = () => toks[toks.length - 1];

  // Returns [endIndex, rawExpr] for an interpolation starting after '${'.
  const scanBalanced = (start) => {
    let depth = 1;
    let k = start;
    while (k < n && depth > 0) {
      const c = src[k];
      if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (c === "'" || c === '"' || c === '`') {
        const q = c;
        k++;
        while (k < n && src[k] !== q) k += src[k] === '\\' ? 2 : 1;
      }
      if (depth > 0) k++;
    }
    return [k + 1, src.slice(start, k)];
  };

  const scanJsTemplate = (start) => {
    const parts = [''];
    const exprs = [];
    let k = start + 1;
    while (k < n && src[k] !== '`') {
      if (src[k] === '\\') {
        const [v, next] = decodeEscape(src, k);
        parts[parts.length - 1] += v;
        k = next;
      } else if (src[k] === '$' && src[k + 1] === '{') {
        const [end, raw] = scanBalanced(k + 2);
        exprs.push(raw.trim());
        parts.push('');
        k = end;
      } else {
        parts[parts.length - 1] += src[k];
        k++;
      }
    }
    return [k + 1, parts, exprs];
  };

  const scanDartString = (start, raw) => {
    const q = src[start];
    const triple = src.slice(start, start + 3) === q.repeat(3);
    const close = triple ? q.repeat(3) : q;
    let k = start + close.length;
    const parts = [''];
    const exprs = [];
    while (k < n && src.slice(k, k + close.length) !== close) {
      if (!raw && src[k] === '\\') {
        const [v, next] = decodeEscape(src, k);
        parts[parts.length - 1] += v;
        k = next;
      } else if (!raw && src[k] === '$' && src[k + 1] === '{') {
        const [end, expr] = scanBalanced(k + 2);
        exprs.push(expr.trim());
        parts.push('');
        k = end;
      } else if (!raw && src[k] === '$' && isIdStart(src[k + 1] ?? '')) {
        let e = k + 1;
        while (e < n && /[A-Za-z0-9_]/.test(src[e])) e++;
        exprs.push(src.slice(k + 1, e));
        parts.push('');
        k = e;
      } else {
        parts[parts.length - 1] += src[k];
        k++;
      }
    }
    return [k + close.length, parts, exprs];
  };

  while (i < n) {
    const c = src[i];
    if (c === '\n') {
      line++;
      i++;
      continue;
    }
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (c === '/' && src[i + 1] === '/') {
      while (i < n && src[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      let depth = 1;
      let k = i + 2;
      while (k < n && depth > 0) {
        if (lang === 'dart' && src[k] === '/' && src[k + 1] === '*') {
          depth++;
          k += 2;
        } else if (src[k] === '*' && src[k + 1] === '/') {
          depth--;
          k += 2;
        } else k++;
      }
      countLines(i, k);
      i = k;
      continue;
    }
    const startLine = line;
    if (
      lang === 'dart' &&
      (c === "'" ||
        c === '"' ||
        ((c === 'r' || c === 'R') && (src[i + 1] === "'" || src[i + 1] === '"')))
    ) {
      const raw = c === 'r' || c === 'R';
      const [end, parts, exprs] = scanDartString(raw ? i + 1 : i, raw);
      countLines(i, end);
      toks.push(
        exprs.length
          ? { t: 'tpl', parts, exprs, line: startLine }
          : { t: 'str', v: parts[0], line: startLine }
      );
      i = end;
      continue;
    }
    if (lang === 'ts' && (c === "'" || c === '"')) {
      let k = i + 1;
      let v = '';
      while (k < n && src[k] !== c && src[k] !== '\n') {
        if (src[k] === '\\') {
          const [d, next] = decodeEscape(src, k);
          v += d;
          k = next;
        } else v += src[k++];
      }
      countLines(i, k + 1);
      toks.push({ t: 'str', v, line: startLine });
      i = k + 1;
      continue;
    }
    if (lang === 'ts' && c === '`') {
      const [end, parts, exprs] = scanJsTemplate(i);
      countLines(i, end);
      toks.push(
        exprs.length
          ? { t: 'tpl', parts, exprs, line: startLine }
          : { t: 'str', v: parts[0], line: startLine }
      );
      i = end;
      continue;
    }
    if (lang === 'ts' && c === '/') {
      const p = prevSig();
      const divides =
        p &&
        ((p.t === 'id' && !REGEX_PRECEDING_KEYWORDS.has(p.v)) ||
          p.t === 'num' ||
          p.t === 'str' ||
          p.t === 'tpl' ||
          (p.t === 'p' && (p.v === ')' || p.v === ']' || p.v === '}')));
      if (!divides) {
        let k = i + 1;
        let inClass = false;
        while (k < n && src[k] !== '\n') {
          if (src[k] === '\\') k += 2;
          else if (src[k] === '[') ((inClass = true), k++);
          else if (src[k] === ']') ((inClass = false), k++);
          else if (src[k] === '/' && !inClass) break;
          else k++;
        }
        k++;
        while (k < n && isIdPart(src[k])) k++;
        toks.push({ t: 'regex', v: src.slice(i, k), line: startLine });
        i = k;
        continue;
      }
    }
    if (isIdStart(c)) {
      let k = i + 1;
      while (k < n && isIdPart(src[k])) k++;
      toks.push({ t: 'id', v: src.slice(i, k), line: startLine });
      i = k;
      continue;
    }
    if (/[0-9]/.test(c)) {
      let k = i + 1;
      while (k < n && /[0-9A-Za-z_.]/.test(src[k])) k++;
      toks.push({ t: 'num', v: src.slice(i, k), line: startLine });
      i = k;
      continue;
    }
    toks.push({ t: 'p', v: c, line: startLine });
    i++;
  }
  return toks;
}

function matchParens(toks) {
  const match = new Map();
  const stack = [];
  toks.forEach((tok, idx) => {
    if (tok.t !== 'p') return;
    if (tok.v === '(' || tok.v === '[' || tok.v === '{') stack.push(idx);
    else if (tok.v === ')' || tok.v === ']' || tok.v === '}') {
      const open = stack.pop();
      if (open !== undefined) match.set(open, idx);
    }
  });
  return match;
}

// --------------------------------------------------------- static resolution

const UNRESOLVED = Symbol('unresolved');

/** Resolves a token slice as a string expression, or UNRESOLVED. */
function resolveExpr(toks, consts, lang, seen = new Set()) {
  if (!toks.length) return UNRESOLVED;
  let out = '';
  let expectOperand = true;
  for (const tok of toks) {
    if (!expectOperand && tok.t === 'p' && tok.v === '+') {
      expectOperand = true;
      continue;
    }
    if (!expectOperand && !(lang === 'dart' && (tok.t === 'str' || tok.t === 'tpl')))
      return UNRESOLVED;
    if (tok.t === 'str') out += tok.v;
    else if (tok.t === 'tpl') {
      let s = tok.parts[0];
      for (let k = 0; k < tok.exprs.length; k++) {
        const v = resolveName(tok.exprs[k], consts, lang, seen);
        if (v === UNRESOLVED) return UNRESOLVED;
        s += v + tok.parts[k + 1];
      }
      out += s;
    } else if (tok.t === 'id') {
      const v = resolveName(tok.v, consts, lang, seen);
      if (v === UNRESOLVED) return UNRESOLVED;
      out += v;
    } else return UNRESOLVED;
    expectOperand = false;
  }
  return expectOperand ? UNRESOLVED : out;
}

function resolveName(name, consts, lang, seen) {
  if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name)) return UNRESOLVED;
  const decl = consts.get(name);
  if (!decl || seen.has(name)) return UNRESOLVED;
  const next = new Set(seen).add(name);
  return resolveExpr(decl, consts, lang, next);
}

/** name -> initializer tokens, for names declared exactly once as a constant. */
function collectConsts(toks, match, lang) {
  const consts = new Map();
  const dup = new Set();
  for (let i = 0; i < toks.length; i++) {
    const tok = toks[i];
    if (tok.t !== 'id' || !(tok.v === 'const' || (lang === 'dart' && tok.v === 'final'))) continue;
    let k = i + 1;
    if (lang === 'dart' && toks[k]?.t === 'id' && toks[k + 1]?.t === 'id') k++; // explicit type
    const name = toks[k];
    if (name?.t !== 'id') continue;
    k++;
    if (lang === 'ts' && toks[k]?.v === ':') {
      if (toks[k + 1]?.v !== 'string') continue;
      k += 2;
    }
    if (!(toks[k]?.t === 'p' && toks[k].v === '=')) continue;
    k++;
    const start = k;
    while (k < toks.length) {
      const tk = toks[k];
      if (
        tk.t === 'p' &&
        (tk.v === ';' || tk.v === ',' || tk.v === ')' || tk.v === ']' || tk.v === '}')
      )
        break;
      if (tk.t === 'p' && (tk.v === '(' || tk.v === '[' || tk.v === '{')) {
        k = (match.get(k) ?? k) + 1;
        continue;
      }
      if (
        lang === 'ts' &&
        k > start &&
        tk.line > toks[k - 1].line &&
        toks[k - 1].v !== '+' &&
        tk.v !== '+'
      )
        break;
      k++;
    }
    let init = toks.slice(start, k);
    if (lang === 'ts' && init.length >= 2 && init.at(-2).v === 'as' && init.at(-1).v === 'const')
      init = init.slice(0, -2);
    if (consts.has(name.v)) dup.add(name.v);
    consts.set(name.v, init);
  }
  for (const d of dup) consts.delete(d);
  return consts;
}

/** A readable, line-free rendering of a title expression's tokens. */
export function renderSource(toks) {
  return toks
    .map((t) => {
      if (t.t === 'str') return JSON.stringify(t.v);
      if (t.t === 'tpl')
        return (
          '`' +
          t.parts.map((p, i) => p + (i < t.exprs.length ? '${' + t.exprs[i] + '}' : '')).join('') +
          '`'
        );
      return t.v;
    })
    .join(' ');
}

/**
 * Extracts test titles with their nesting. Each title:
 * {line, title (string|null when UNRESOLVED), source, open, close, parent}.
 */
export function extractTitles(src, lang) {
  const toks = tokenize(src, lang);
  const match = matchParens(toks);
  const consts = collectConsts(toks, match, lang);
  const calls = lang === 'dart' ? DART_CALLS : TS_CALLS;
  const titles = [];
  for (let i = 0; i < toks.length; i++) {
    const tok = toks[i];
    if (tok.t !== 'id' || !calls.has(tok.v)) continue;
    const prev = toks[i - 1];
    if (prev && prev.t === 'p' && prev.v === '.') continue;
    if (prev && prev.t === 'id' && !['await', 'return', 'void', 'else', 'async'].includes(prev.v))
      continue;
    if (lang === 'dart' && prev?.t === 'id' && prev.v === 'void') continue;
    let k = i + 1;
    const chain = [];
    while (lang === 'ts' && toks[k]?.v === '.' && toks[k + 1]?.t === 'id') {
      chain.push(toks[k + 1].v);
      k += 2;
    }
    if (chain.some((m) => TS_TABLE_MODIFIERS.has(m))) {
      if (toks[k]?.t === 'tpl' || toks[k]?.t === 'str') k++;
      else if (toks[k]?.v === '(') k = match.get(k) + 1;
      else continue;
    }
    if (!(toks[k]?.t === 'p' && toks[k].v === '(')) continue;
    const open = k;
    const close = match.get(open);
    if (close === undefined) continue;
    let e = open + 1;
    while (e < close && !(toks[e].t === 'p' && toks[e].v === ',')) {
      if (toks[e].t === 'p' && (toks[e].v === '(' || toks[e].v === '[' || toks[e].v === '{'))
        e = match.get(e) + 1;
      else e++;
    }
    const resolved = resolveExpr(toks.slice(open + 1, e), consts, lang);
    titles.push({
      line: tok.line,
      call: tok.v,
      title: resolved === UNRESOLVED ? null : resolved,
      source: renderSource(toks.slice(open + 1, e)),
      open,
      close,
    });
  }
  // nesting by call-span containment
  const stack = [];
  for (const t of titles) {
    while (stack.length && stack.at(-1).close < t.open) stack.pop();
    t.parent = stack.length ? stack.at(-1) : null;
    stack.push(t);
  }
  return titles;
}

// ------------------------------------------------------------ row semantics

const LABEL_RE = /(?<![A-Za-z0-9-])(?:FR|US|SC|NFR)-\d+(?:\.\d+)?(?![\d.]*\d)/g;
const REQ_ID_RE = /(?<![A-Za-z0-9-])BP-[A-Z0-9]+(?:-[A-Z0-9]+)*-\d{3}(?![A-Za-z0-9])/g;
const FEATURE_RE = /\bfeature[-_ ]?(\d{1,3})(?!\d)/gi;

export const labelsOf = (s) => new Set(s.match(LABEL_RE) ?? []);
export const reqIdsOf = (s) => new Set(s.match(REQ_ID_RE) ?? []);
export const featuresOf = (s) => new Set([...s.matchAll(FEATURE_RE)].map((m) => Number(m[1])));
export const isNotProven = (s) => s.includes('NOT_PROVEN');

/** BP requirement id -> feature number, only where exactly one feature file names it. */
export function loadRequirementFeatures(root) {
  const dir = join(root, 'features');
  const seen = new Map();
  if (!existsSync(dir)) return new Map();
  for (const f of readdirSync(dir)) {
    const m = /^feature-(\d+)-.*\.md$/.exec(f);
    if (!m) continue;
    for (const id of reqIdsOf(readFileSync(join(dir, f), 'utf8'))) {
      if (!seen.has(id)) seen.set(id, new Set());
      seen.get(id).add(Number(m[1]));
    }
  }
  const unique = new Map();
  for (const [id, set] of seen) if (set.size === 1) unique.set(id, [...set][0]);
  return unique;
}

function ancestry(t) {
  const out = [];
  for (let p = t.parent; p; p = p.parent) out.push(p);
  return out;
}

/**
 * Feature numbers a label belongs to in a title context: "feature NN" in the
 * title chain or file name, the NN of a US-NN.M label, and the one feature
 * whose spec file names a cited requirement id.
 */
function featureSet(label, ids, feats, fileFeats, reqFeatures) {
  const all = new Set([...feats, ...fileFeats]);
  const us = /^US-(\d+)\./.exec(label);
  if (us) all.add(Number(us[1]));
  for (const id of ids) if (reqFeatures.has(id)) all.add(reqFeatures.get(id));
  return all;
}

/**
 * Row keys two claims of one label share. A shared requirement id or feature
 * number joins them, unless both claims are pinned to features and those
 * features differ: one requirement id cited by two features' rows is two rows.
 */
export function sharedRowKeys(a, b) {
  if (a.features.size && b.features.size && ![...a.features].some((f) => b.features.has(f)))
    return [];
  return [...a.keys].filter((k) => b.keys.has(k)).sort();
}

/** Classifies one file's titles into crediting and NOT_PROVEN row claims. */
export function claimsOf(file, titles, reqFeatures = new Map()) {
  const fileFeats = featuresOf(basename(file));
  const claims = [];
  for (const t of titles) {
    if (t.title === null) continue;
    const context = [t, ...ancestry(t)].map((a) => a.title ?? '').join(' ');
    const ids = reqIdsOf(context);
    const feats = featuresOf(context);
    const notProven = isNotProven(t.title);
    for (const label of labelsOf(t.title)) {
      const crediting = !notProven && (ids.size > 0 || feats.size > 0);
      if (!crediting && !notProven) continue;
      claims.push({
        file,
        line: t.line,
        node: t,
        label,
        kind: notProven ? 'NOT_PROVEN' : 'CREDIT',
        ...(() => {
          const features = featureSet(label, ids, feats, fileFeats, reqFeatures);
          const keys = new Set([
            ...[...ids].map((id) => `id:${id}`),
            ...[...features].map((f) => `feature:${f}`),
          ]);
          return { features, keys };
        })(),
      });
    }
  }
  return claims;
}

const related = (a, b) => ancestry(a).includes(b) || ancestry(b).includes(a);

/** All contradictions among claims of ONE surface. */
export function findContradictions(claims, { ruleA = true, ruleB = true } = {}) {
  const out = new Map();
  const credits = claims.filter((c) => c.kind === 'CREDIT');
  const nps = claims.filter((c) => c.kind === 'NOT_PROVEN');
  for (const c of credits) {
    for (const np of nps) {
      if (np.label !== c.label) continue;
      let rule = null;
      let keys = [];
      if (c.file === np.file && related(c.node, np.node)) {
        if (ruleA) {
          rule = 'a';
          keys = [...c.keys].sort();
        }
      } else if (ruleB) {
        keys = sharedRowKeys(c, np);
        if (keys.length) rule = 'b';
      }
      if (!rule) continue;
      const id = `${rule}|${c.file}:${c.line}|${np.file}:${np.line}|${c.label}`;
      out.set(id, {
        rule,
        label: c.label,
        keys,
        crediting: { file: c.file, line: c.line, title: c.node.title },
        not_proven: { file: np.file, line: np.line, title: np.node.title },
      });
    }
  }
  return [...out.values()];
}

// ----------------------------------------------------------------- reviewed

const ENTRY_FIELDS = [
  'crediting_file',
  'crediting_title',
  'not_proven_file',
  'not_proven_title',
  'row_label',
  'row_key',
  'reason',
];
const UNRESOLVED_FIELDS = ['surface', 'file', 'source', 'reason'];
// Fields an entry may carry besides its required strings: `count` (required,
// validated below) and the informational `lines` of a reviewed pair.
const OPTIONAL_FIELDS = {
  'reviewed entry': ['count', 'lines'],
  'reviewed unresolved title': ['count'],
};

/**
 * Every entry must carry only known fields (a misspelt field would otherwise be
 * silently ignored), and no two entries may hold the same identity: one
 * identity is one entry whose `count` says how many live items it holds.
 */
function checkFields(list, fields, what, errors) {
  const known = new Set([...fields, ...OPTIONAL_FIELDS[what]]);
  const identities = new Map();
  list.forEach((e, i) => {
    if (e === null || typeof e !== 'object' || Array.isArray(e)) {
      errors.push(`${what} ${i}: not an object`);
      return;
    }
    for (const f of Object.keys(e))
      if (!known.has(f)) errors.push(`${what} ${i}: unknown field ${f}`);
    for (const f of fields)
      if (typeof e[f] !== 'string' || !e[f].trim()) errors.push(`${what} ${i}: missing ${f}`);
    const id = JSON.stringify(fields.filter((f) => f !== 'reason').map((f) => e[f]));
    if (identities.has(id))
      errors.push(
        `${what} ${i}: duplicates ${what} ${identities.get(id)}; raise its count instead`
      );
    else identities.set(id, i);
    if (typeof e.reason === 'string' && e.reason.trim().length < 40)
      errors.push(`${what} ${i}: reason too short`);
    if (!Number.isInteger(e.count) || e.count < 1)
      errors.push(`${what} ${i}: count must be a positive integer`);
  });
}

/**
 * Reviewed contradictions are held per TEST TITLE PAIR (crediting title and
 * NOT_PROVEN title, files, row label, row key, exact occurrence count), and
 * reviewed UNRESOLVED titles per title source text (file, expression, count).
 */
export function loadReviewed(path) {
  if (!existsSync(path))
    return { entries: [], unresolved: [], errors: [`reviewed file missing: ${path}`] };
  const doc = JSON.parse(readFileSync(path, 'utf8'));
  const errors = [];
  const entries = Array.isArray(doc.entries) ? doc.entries : [];
  if (!Array.isArray(doc.entries)) errors.push('reviewed file has no entries array');
  const unresolved = Array.isArray(doc.unresolved) ? doc.unresolved : [];
  if (!Array.isArray(doc.unresolved)) errors.push('reviewed file has no unresolved array');
  checkFields(entries, ENTRY_FIELDS, 'reviewed entry', errors);
  checkFields(unresolved, UNRESOLVED_FIELDS, 'reviewed unresolved title', errors);
  const objects = (list) => list.filter((e) => e !== null && typeof e === 'object');
  return { entries: objects(entries), unresolved: objects(unresolved), errors };
}

const entryMatches = (e, c) =>
  e.crediting_file === c.crediting.file &&
  e.crediting_title === c.crediting.title &&
  e.not_proven_file === c.not_proven.file &&
  e.not_proven_title === c.not_proven.title &&
  e.row_label === c.label &&
  c.keys.includes(e.row_key);

/**
 * Splits contradictions into reviewed/unreviewed and finds stale entries. An
 * entry covers exactly `count` live contradictions with its title pair: a new
 * test with an already-reviewed title pair (count exceeded) is unreviewed, and
 * an entry matching fewer than `count` is stale.
 */
export function applyReviewed(contradictions, entries) {
  const used = new Map(entries.map((e) => [e, 0]));
  const unreviewed = [];
  for (const c of contradictions) {
    const e = entries.find((x) => entryMatches(x, c) && used.get(x) < (x.count ?? 1));
    if (e) used.set(e, used.get(e) + 1);
    else unreviewed.push(c);
  }
  const stale = entries.filter((e) => used.get(e) !== (e.count ?? 1));
  return { unreviewed, reviewed: contradictions.length - unreviewed.length, stale };
}

/**
 * UNRESOLVED titles fail unless reviewed: each reviewed entry holds `count`
 * titles with the exact surface, file and source expression. Extra titles are
 * unreviewed; an entry with fewer live titles than its count is stale.
 */
export function applyReviewedUnresolved(unresolved, entries) {
  const used = new Map(entries.map((e) => [e, 0]));
  const unreviewed = [];
  for (const u of unresolved) {
    const e = entries.find(
      (x) =>
        x.surface === u.surface &&
        x.file === u.file &&
        x.source === u.source &&
        used.get(x) < (x.count ?? 1)
    );
    if (e) used.set(e, used.get(e) + 1);
    else unreviewed.push(u);
  }
  const stale = entries.filter((e) => used.get(e) !== (e.count ?? 1));
  return { unreviewed, stale };
}

// --------------------------------------------------------------------- walk

function walk(dir, match, out = []) {
  if (!existsSync(dir)) return out;
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name.startsWith('.')) continue;
    const p = join(dir, ent.name);
    if (ent.isDirectory()) walk(p, match, out);
    else if (ent.isFile() && match(ent.name)) out.push(p);
  }
  return out;
}

export function scanTree(root, options = {}) {
  const reqFeatures = loadRequirementFeatures(root);
  const contradictions = [];
  const unresolved = [];
  let files = 0;
  for (const s of SURFACES) {
    const claims = [];
    for (const abs of walk(join(root, s.dir), s.match).sort()) {
      files++;
      const file = relative(root, abs).split(sep).join('/');
      const titles = extractTitles(readFileSync(abs, 'utf8'), s.lang);
      for (const t of titles)
        if (t.title === null)
          unresolved.push({ surface: s.surface, file, line: t.line, source: t.source });
      claims.push(...claimsOf(file, titles, reqFeatures));
    }
    for (const c of findContradictions(claims, options))
      contradictions.push({ surface: s.surface, ...c });
  }
  return { files, contradictions, unresolved };
}

export function main(argv = process.argv.slice(2), log = console.log, err = console.error) {
  let root = DEFAULT_ROOT;
  let reviewedPath = null;
  let json = false;
  let listUnresolved = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--root') root = resolve(argv[++i] ?? '');
    else if (argv[i] === '--reviewed') reviewedPath = resolve(argv[++i] ?? '');
    else if (argv[i] === '--json') json = true;
    else if (argv[i] === '--unresolved') listUnresolved = true;
    else {
      err(
        `usage: check-row-credit-contradictions.mjs [--root DIR] [--reviewed FILE] [--json] [--unresolved]`
      );
      return 2;
    }
  }
  reviewedPath ??= join(root, REVIEWED_RELATIVE_PATH);
  const { files, contradictions, unresolved } = scanTree(root);
  const { entries, unresolved: heldUnresolved, errors } = loadReviewed(reviewedPath);
  const { unreviewed, reviewed, stale } = applyReviewed(contradictions, entries);
  const unres = applyReviewedUnresolved(unresolved, heldUnresolved);
  if (json)
    log(
      JSON.stringify(
        {
          files,
          contradictions,
          unresolved,
          unreviewed,
          stale,
          unresolvedUnreviewed: unres.unreviewed,
          unresolvedStale: unres.stale,
          errors,
        },
        null,
        2
      )
    );
  if (listUnresolved)
    for (const u of unresolved)
      log(
        `UNRESOLVED ${u.surface} ${u.file}:${u.line} (title not statically resolvable; not classified)`
      );
  for (const c of unreviewed) {
    log(
      `CONTRADICTION (${c.rule}) ${c.surface} ${c.label} [${c.keys.join(', ')}]: ` +
        `credits ${c.crediting.file}:${c.crediting.line} <-> NOT_PROVEN ${c.not_proven.file}:${c.not_proven.line}`
    );
  }
  for (const s of stale) {
    log(
      `STALE reviewed entry: ${s.row_label} ${s.row_key} ${s.crediting_file} '${s.crediting_title}' <-> ${s.not_proven_file} '${s.not_proven_title}' does not match exactly ${s.count ?? 1} live contradiction(s)`
    );
  }
  for (const u of unres.unreviewed)
    log(
      `UNRESOLVED UNREVIEWED ${u.surface} ${u.file}:${u.line} ${u.source} (a title must be a static string; or hold it in the reviewed file with a reason)`
    );
  for (const u of unres.stale)
    log(
      `STALE reviewed unresolved title: ${u.surface} ${u.file} ${u.source} does not match exactly ${u.count ?? 1} live title(s)`
    );
  for (const e of errors) log(`ERROR ${e}`);
  const empty = files === 0;
  if (empty) log('ERROR no test files scanned: the walk is empty, failing closed');
  log(
    `row-credit contradictions: ${files} files, ${contradictions.length} contradictions ` +
      `(${reviewed} reviewed, ${unreviewed.length} unreviewed), ${stale.length} stale reviewed entries, ${unresolved.length} unresolved titles ` +
      `(${unresolved.length - unres.unreviewed.length} reviewed, ${unres.unreviewed.length} unreviewed, ${unres.stale.length} stale)`
  );
  return unreviewed.length ||
    stale.length ||
    unres.unreviewed.length ||
    unres.stale.length ||
    errors.length ||
    empty
    ? 1
    : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
