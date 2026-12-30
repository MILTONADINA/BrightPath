#!/usr/bin/env node
// INV-VERIFY-038-SHRINK-ONLY: CLI mutations are proved by
// scripts/check-skip-ratchet.test.mjs.
/**
 * Skip ratchet (INV-VERIFY-075, masterpiece scorecard row A13).
 *
 * The number of skipped tests may not rise, `.only` is never allowed, and every
 * skip must carry a ledger identifier. The clause names no marker form, so the
 * form is fixed here: a comment `skip-ledger: <id>` on the line of the skip or
 * the line directly above it, where <id> is an entry id in the binding-finding
 * ledger (`ledger[].id` of scripts/masterpiece/state.json, the file gate [66]
 * reads). A marker naming an id that is not in the ledger does not count.
 *
 * Counting is done on tokens, never on raw text: TypeScript's AST for
 * ts/tsx/js/mjs, and string/comment-aware tokenizers for Python and Dart. A
 * word inside a string or a comment is not a skip; a skip split across lines is.
 * `.todo` is counted as a skip (the clause is silent, and a todo is a test that
 * does not run), reported under its own kind.
 *
 * Baseline: scripts/.skip-ratchet-baseline.json holds per-surface totals and a
 * per-file inventory. It may only shrink: `--update` lowers it through the
 * shared shrink-only helper (scripts/shrink-only-ratchet.mjs), which refuses to
 * raise any count or add any per-file entry; a count below the baseline fails
 * until it is lowered, so a removed skip cannot be traded for a new one in the
 * same file.
 *
 * Fails closed: no tests walked on a surface, a missing baseline or ledger, or
 * a file that does not parse is a FAIL, never a pass.
 *
 * Usage:
 *   node scripts/check-skip-ratchet.mjs            check
 *   node scripts/check-skip-ratchet.mjs --update   lower the baseline
 *   node scripts/check-skip-ratchet.mjs --selftest prove the detector can fail
 *
 * `--selftest` (INV-VERIFY-001, preflight G6.2) builds a throwaway repository
 * in a temp dir with its own ledger and an in-memory baseline, writes hostile test files the
 * ratchet MUST reject (a new skip of every counted form, `.only`, a count above
 * the baseline, a vanished marker, an unparseable file, a shrunken corpus) and
 * clean files it must accept, and exits non-zero on any misclassification. It
 * never reads or writes the real baseline or ledger.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { compareIdentityDebt, updateShrinkOnlyRatchet } from './shrink-only-ratchet.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const BASELINE_PATH = 'scripts/.skip-ratchet-baseline.json';
export const LEDGER_PATH = 'scripts/masterpiece/state.json';

/** A surface that walks fewer test files than this is a moved tree, not a clean one. */
export const MIN_FILES = Object.freeze({
  backend: 1000,
  portal: 500,
  flutter: 100,
  'dart-sdk': 10,
  shared: 1,
  'supabase-functions': 30,
  scripts: 150,
});
export const MIN_TOTAL_FILES = 2000;

const JS_TEST = /[._-](?:spec|test)\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
const PY_TEST = /(?:^|\/)test_[^/]*\.py$/;
const DART_TEST = /_test\.dart$/;
// Generated output, decided from the repository layout: dependency and tool
// caches anywhere, and dist/build/coverage only as a direct child of a package
// root (a Vite/Nest/Flutter/Dart build). The same names deeper down are source
// folders (`backend/src/build/`) and their tests run.
const SKIPPED_DIR = /(?:^|\/)(?:node_modules|\.dart_tool|\.next)\//;
const PACKAGE_OUTPUT_DIR = /^(?:backend|apps\/[^/]+|packages\/[^/]+|packages\/dart-sdk\/mobile)\/(?:dist|build|coverage)\//;

export function isTestFile(path) {
  if (SKIPPED_DIR.test(path) || PACKAGE_OUTPUT_DIR.test(path)) return false;
  return JS_TEST.test(path) || PY_TEST.test(path) || DART_TEST.test(path);
}

export function surfaceOf(path) {
  if (path.startsWith('backend/')) return 'backend';
  if (path.startsWith('apps/portal/')) return 'portal';
  if (path.startsWith('apps/marketing/')) return 'marketing';
  if (path.startsWith('apps/flutter/')) return 'flutter';
  if (path.startsWith('packages/dart-sdk/')) return 'dart-sdk';
  if (path.startsWith('packages/shared/')) return 'shared';
  if (path.startsWith('supabase/functions/')) return 'supabase-functions';
  if (path.startsWith('supabase/')) return 'supabase-other';
  if (path.startsWith('scripts/')) return 'scripts';
  return 'other';
}

const MARKER = /skip-ledger:\s*([A-Za-z0-9_.-]+)/;

function markerId(commentText) {
  const m = MARKER.exec(commentText);
  return m ? m[1] : null;
}

/* ------------------------------------------------------------------ JS/TS */

const TEST_ROOT = /^(?:it|test|describe|suite|context|specify|bench|t|ctx|tc|[A-Za-z]*[Tt]est)$/;
const JS_NAMES = new Map([
  ['skip', 'skip'],
  ['skipIf', 'skip'],
  ['fixme', 'skip'],
  ['only', 'only'],
  ['todo', 'todo'],
]);

/** Jest/Jasmine focus markers: every other test silently does not run. */
const FOCUS_CALL = /^(?:fit|fdescribe|ftest)$/;

function chainRoot(node) {
  let r = node;
  while (
    ts.isPropertyAccessExpression(r) ||
    ts.isCallExpression(r) ||
    ts.isElementAccessExpression(r) ||
    ts.isNonNullExpression(r) ||
    ts.isParenthesizedExpression(r)
  ) {
    r = r.expression;
  }
  return r;
}

function isTestRoot(root, aliases) {
  if (root.kind === ts.SyntaxKind.ThisKeyword) return true;
  return ts.isIdentifier(root) && (TEST_ROOT.test(root.text) || (aliases?.roots.has(root.text) ?? false));
}

/**
 * Pass 1: names bound to a test registrar (`const t2 = it`, `const t3 = test.describe`)
 * and names bound to a skip/only/fixme form (`const x = it.skip`, `const { skip, only: o } = it`).
 * A later call of such a name is counted like the form it aliases.
 */
function collectAliases(sf) {
  const roots = new Set();
  const forms = new Map();
  const none = { roots, forms };
  (function visit(n) {
    if (ts.isVariableDeclaration(n) && n.initializer) {
      const init = n.initializer;
      const pure = (e) => ts.isIdentifier(e) || (ts.isPropertyAccessExpression(e) && pure(e.expression));
      if (ts.isIdentifier(n.name) && pure(init) && isTestRoot(chainRoot(init), none)) {
        const last = ts.isPropertyAccessExpression(init) ? init.name.text : null;
        if (last && JS_NAMES.has(last)) forms.set(n.name.text, JS_NAMES.get(last));
        else roots.add(n.name.text);
      } else if (ts.isObjectBindingPattern(n.name) && pure(init) && isTestRoot(chainRoot(init), none)) {
        for (const el of n.name.elements) {
          const prop = el.propertyName ?? el.name;
          if (!ts.isIdentifier(prop) || !ts.isIdentifier(el.name) || !JS_NAMES.has(prop.text)) continue;
          forms.set(el.name.text, JS_NAMES.get(prop.text));
        }
      }
    }
    ts.forEachChild(n, visit);
  })(sf);
  return none;
}

/** `Deno.test(...)` has root `Deno`; treat it as a test registrar. */
function isDenoTest(callee) {
  return (
    ts.isPropertyAccessExpression(callee) &&
    ts.isIdentifier(callee.expression) &&
    callee.expression.text === 'Deno' &&
    callee.name.text === 'test'
  );
}

function isInertValue(init) {
  return (
    init.kind === ts.SyntaxKind.FalseKeyword ||
    init.kind === ts.SyntaxKind.NullKeyword ||
    (ts.isIdentifier(init) && init.text === 'undefined')
  );
}

/**
 * A marker binds to exactly one skip: a trailing comment marks only the skip on
 * its own line; a standalone comment (no code on its line) also marks the skip
 * on the line directly below. `claim` hands each marker to the first skip only.
 */
function markerLookup() {
  const own = new Map();
  const above = new Map();
  return {
    add(first, last, id, key, standalone) {
      for (let l = first; l <= last; l += 1) own.set(l, { id, key });
      if (standalone) above.set(last, { id, key });
    },
    find(line) { return own.get(line) ?? above.get(line - 1) ?? null; },
  };
}

function claimMarkers(sites) {
  const claimed = new Set();
  for (const s of sites) {
    if (s.marker === null || s.marker === undefined) { s.id = null; continue; }
    if (claimed.has(s.marker.key)) { s.id = null; continue; }
    claimed.add(s.marker.key);
    s.id = s.marker.id;
  }
  return sites;
}

function collectJsComments(sf, text) {
  const byLine = markerLookup();
  const seen = new Set();
  const add = (ranges) => {
    for (const c of ranges ?? []) {
      if (seen.has(c.pos)) continue;
      seen.add(c.pos);
      const id = markerId(text.slice(c.pos, c.end));
      if (id === null) continue;
      const first = sf.getLineAndCharacterOfPosition(c.pos).line;
      const last = sf.getLineAndCharacterOfPosition(c.end).line;
      const lineStart = sf.getPositionOfLineAndCharacter(first, 0);
      byLine.add(first, last, id, c.pos, /^\s*$/.test(text.slice(lineStart, c.pos)));
    }
  };
  (function visit(n) {
    add(ts.getLeadingCommentRanges(text, n.getFullStart()));
    add(ts.getTrailingCommentRanges(text, n.getEnd()));
    ts.forEachChild(n, visit);
  })(sf);
  return byLine;
}

export function scanJs(path, text, ledger) {
  const kind = path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
  const diagnostics = sf.parseDiagnostics ?? [];
  if (diagnostics.length > 0) {
    const d = diagnostics[0];
    const where = sf.getLineAndCharacterOfPosition(d.start ?? 0).line + 1;
    throw new Error(`${path}:${where}: parse error: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`);
  }
  const comments = collectJsComments(sf, text);
  const aliases = collectAliases(sf);
  const sites = [];
  const record = (node, type, at) => {
    const line = sf.getLineAndCharacterOfPosition(at ?? node.getStart(sf)).line;
    sites.push({ type, line: line + 1, marker: comments.find(line) });
  };
  (function visit(n) {
    if (ts.isPropertyAccessExpression(n) && JS_NAMES.has(n.name.text) && isTestRoot(chainRoot(n), aliases)) {
      record(n, JS_NAMES.get(n.name.text), n.name.getStart(sf));
    } else if (ts.isElementAccessExpression(n) && ts.isStringLiteralLike(n.argumentExpression)) {
      const type = JS_NAMES.get(n.argumentExpression.text);
      if (type && isTestRoot(chainRoot(n), aliases)) record(n, type);
    } else if (ts.isBindingElement(n) && ts.isIdentifier(n.name) && aliases.forms.has(n.name.text) && ts.isObjectBindingPattern(n.parent)) {
      record(n, aliases.forms.get(n.name.text));
    } else if (ts.isIdentifier(n) && /^x(?:it|describe|test)$/.test(n.text) && ts.isCallExpression(n.parent) && n.parent.expression === n) {
      record(n, 'skip');
    } else if (ts.isIdentifier(n) && FOCUS_CALL.test(n.text) && ts.isCallExpression(n.parent) && n.parent.expression === n) {
      record(n, 'only');
    } else if (ts.isIdentifier(n) && aliases.forms.has(n.text) && ts.isCallExpression(n.parent) && n.parent.expression === n) {
      record(n, aliases.forms.get(n.text));
    } else if (ts.isCallExpression(n)) {
      const callee = n.expression;
      const registrar = isTestRoot(chainRoot(callee), aliases) || isDenoTest(callee);
      if (registrar) {
        for (const arg of n.arguments) {
          if (!ts.isObjectLiteralExpression(arg)) continue;
          for (const p of arg.properties) {
            const name = p.name && (ts.isIdentifier(p.name) || ts.isStringLiteralLike(p.name)) ? p.name.text : null;
            if (!ts.isPropertyAssignment(p) && !ts.isShorthandPropertyAssignment(p)) continue;
            if (name !== 'skip' && name !== 'ignore') continue;
            if (ts.isPropertyAssignment(p) && isInertValue(p.initializer)) continue;
            record(p, 'skip');
          }
        }
      }
    }
    ts.forEachChild(n, visit);
  })(sf);
  return claimMarkers(sites).map((s) => finalize(s, ledger));
}

function finalize(site, ledger) {
  const valid = site.type === 'only' ? false : site.id !== null && ledger.has(site.id);
  return { type: site.type, line: site.line, marked: valid, id: site.id };
}

/* ----------------------------------------------------------------- Python */

function pyTokens(text) {
  const out = [];
  let i = 0;
  let line = 1;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    if (c === '\n') { line += 1; i += 1; continue; }
    if (c === '#') {
      let j = i;
      while (j < n && text[j] !== '\n') j += 1;
      out.push({ k: 'comment', v: text.slice(i, j), line });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_]/.test(text[j])) j += 1;
      const word = text.slice(i, j);
      if (j < n && (text[j] === '"' || text[j] === "'") && /^(?:[rRbBuUfF]{1,2})$/.test(word)) { i = j; continue; }
      out.push({ k: 'name', v: word, line });
      i = j;
      continue;
    }
    if (c === '"' || c === "'") {
      const triple = text.startsWith(c.repeat(3), i);
      const q = triple ? c.repeat(3) : c;
      let j = i + q.length;
      while (j < n && !text.startsWith(q, j)) {
        if (text[j] === '\\') j += 1;
        if (text[j] === '\n') { line += 1; if (!triple) break; }
        j += 1;
      }
      out.push({ k: 'string', v: '', line });
      i = j + q.length;
      continue;
    }
    if (!/\s/.test(c)) out.push({ k: 'op', v: c, line });
    i += 1;
  }
  return out;
}

export function scanPython(path, text, ledger) {
  const toks = pyTokens(text);
  const commentIds = markerLookup();
  toks.forEach((t, idx) => {
    if (t.k !== 'comment') return;
    const id = markerId(t.v);
    if (id) commentIds.add(t.line, t.line, id, `${t.line}:${idx}`, !(toks[idx - 1] && toks[idx - 1].line === t.line));
  });
  const sites = [];
  const SKIP = /^(?:skip|skipIf|skipUnless|skipTest|skipif)$/;
  for (let i = 0; i < toks.length; i += 1) {
    const t = toks[i];
    if (t.k !== 'name') continue;
    const prev = toks[i - 1];
    const next = toks[i + 1];
    const afterDot = prev && prev.k === 'op' && prev.v === '.';
    const afterAt = prev && prev.k === 'op' && prev.v === '@';
    const called = next && next.k === 'op' && next.v === '(';
    let hit = false;
    if (SKIP.test(t.v) && (afterDot || afterAt) && (called || (afterDot && /^skip(?:if)?$/.test(t.v) && toks[i - 2]?.v === 'mark'))) hit = true;
    if (t.v === 'SkipTest' && prev && prev.k === 'name' && prev.v === 'raise') hit = true;
    if (!hit) continue;
    sites.push({ type: 'skip', line: t.line, marker: commentIds.find(t.line) });
  }
  return claimMarkers(sites).map((s) => finalize(s, ledger));
}

/* ------------------------------------------------------------------- Dart */

function dartTokens(text) {
  const out = [];
  let i = 0;
  let line = 1;
  const n = text.length;
  const skipString = (start) => {
    // returns index after the string literal starting at `start` (quote char)
    const q = text[start];
    const triple = text.startsWith(q.repeat(3), start);
    const delim = triple ? q.repeat(3) : q;
    const raw = start > 0 && /[rR]/.test(text[start - 1]);
    let j = start + delim.length;
    while (j < n && !text.startsWith(delim, j)) {
      if (text[j] === '\n') { line += 1; if (!triple) break; }
      if (!raw && text[j] === '\\') { j += 2; continue; }
      if (!raw && text[j] === '$' && text[j + 1] === '{') {
        let depth = 1;
        j += 2;
        while (j < n && depth > 0) {
          if (text[j] === '"' || text[j] === "'") { j = skipString(j); continue; }
          if (text[j] === '{') depth += 1;
          if (text[j] === '}') depth -= 1;
          if (text[j] === '\n') line += 1;
          j += 1;
        }
        continue;
      }
      j += 1;
    }
    return j + delim.length;
  };
  while (i < n) {
    const c = text[i];
    if (c === '\n') { line += 1; i += 1; continue; }
    if (c === '/' && text[i + 1] === '/') {
      let j = i;
      while (j < n && text[j] !== '\n') j += 1;
      out.push({ k: 'comment', v: text.slice(i, j), line });
      i = j;
      continue;
    }
    if (c === '/' && text[i + 1] === '*') {
      let depth = 1;
      let j = i + 2;
      const startLine = line;
      while (j < n && depth > 0) {
        if (text.startsWith('/*', j)) { depth += 1; j += 2; continue; }
        if (text.startsWith('*/', j)) { depth -= 1; j += 2; continue; }
        if (text[j] === '\n') line += 1;
        j += 1;
      }
      out.push({ k: 'comment', v: text.slice(i, j), line: startLine });
      i = j;
      continue;
    }
    if (c === '"' || c === "'") {
      out.push({ k: 'string', v: '', line });
      i = skipString(i);
      continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_$]/.test(text[j])) j += 1;
      const word = text.slice(i, j);
      if ((word === 'r' || word === 'R') && (text[j] === '"' || text[j] === "'")) { i = j; continue; }
      out.push({ k: 'name', v: word, line });
      i = j;
      continue;
    }
    if (!/\s/.test(c)) out.push({ k: 'op', v: c, line });
    i += 1;
  }
  return out;
}

export function scanDart(path, text, ledger) {
  const toks = dartTokens(text);
  const commentIds = markerLookup();
  toks.forEach((t, idx) => {
    if (t.k !== 'comment') return;
    const id = markerId(t.v);
    if (id) commentIds.add(t.line, t.line + (t.v.match(/\n/g)?.length ?? 0), id, `${t.line}:${idx}`, !(toks[idx - 1] && toks[idx - 1].line === t.line));
  });
  const sites = [];
  for (let i = 0; i < toks.length; i += 1) {
    const t = toks[i];
    if (t.k !== 'name') continue;
    const prev = toks[i - 1];
    const next = toks[i + 1];
    let hit = false;
    if (t.v === 'skip' && next && next.k === 'op' && next.v === ':') {
      const val = toks[i + 2];
      hit = !(val && val.k === 'name' && (val.v === 'false' || val.v === 'null'));
    }
    if (t.v === 'Skip' && prev && prev.k === 'op' && prev.v === '@') hit = true;
    if (!hit) continue;
    sites.push({ type: 'skip', line: t.line, marker: commentIds.find(t.line) });
  }
  return claimMarkers(sites).map((s) => finalize(s, ledger));
}

/* ------------------------------------------------------------- scan/check */

export function scanFile(path, text, ledger) {
  if (DART_TEST.test(path)) return scanDart(path, text, ledger);
  if (PY_TEST.test(path)) return scanPython(path, text, ledger);
  return scanJs(path, text, ledger);
}

/** Pure: returns { files: {path: {surface, skips, unmarked, only, todo, sites}}, scanned: {surface: n}, errors }. */
export function scan(root, paths, ledger) {
  const files = {};
  const scanned = {};
  const errors = [];
  for (const path of paths) {
    if (!isTestFile(path)) continue;
    const surface = surfaceOf(path);
    scanned[surface] = (scanned[surface] ?? 0) + 1;
    let sites;
    try {
      sites = scanFile(path, readFileSync(join(root, path), 'utf8'), ledger);
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
      continue;
    }
    if (sites.length === 0) continue;
    const only = sites.filter((s) => s.type === 'only');
    const counted = sites.filter((s) => s.type !== 'only');
    files[path] = {
      surface,
      skips: counted.length,
      todo: counted.filter((s) => s.type === 'todo').length,
      unmarked: counted.filter((s) => !s.marked).length,
      only: only.length,
      sites,
    };
  }
  return { files, scanned, errors };
}

export function surfaceTotals(files) {
  const totals = {};
  for (const [, f] of Object.entries(files)) {
    const t = (totals[f.surface] ??= { skips: 0, unmarked: 0 });
    t.skips += f.skips;
    t.unmarked += f.unmarked;
  }
  return totals;
}

export function readLedgerIds(root) {
  const p = join(root, LEDGER_PATH);
  if (!existsSync(p)) throw new Error(`ledger file missing: ${LEDGER_PATH}`);
  const state = JSON.parse(readFileSync(p, 'utf8'));
  if (!Array.isArray(state.ledger)) throw new Error(`${LEDGER_PATH}: no ledger array`);
  const ids = new Set(state.ledger.map((e) => e && e.id).filter((id) => typeof id === 'string' && id));
  if (ids.size === 0) throw new Error(`${LEDGER_PATH}: ledger has no entries`);
  return ids;
}

export function readBaseline(root) {
  const p = join(root, BASELINE_PATH);
  if (!existsSync(p)) throw new Error(`baseline missing: ${BASELINE_PATH}`);
  const b = JSON.parse(readFileSync(p, 'utf8'));
  if (!b || typeof b.files !== 'object' || typeof b.surfaces !== 'object') throw new Error(`${BASELINE_PATH}: malformed`);
  return b;
}

/** Floors: every surface in MIN_FILES must have walked at least that many test files. */
export function floorFailures(scanned, minFiles = MIN_FILES, minTotal = MIN_TOTAL_FILES) {
  const out = [];
  let total = 0;
  for (const v of Object.values(scanned)) total += v;
  if (total < minTotal) out.push(`scanned only ${total} test files (floor ${minTotal})`);
  for (const [surface, min] of Object.entries(minFiles)) {
    const got = scanned[surface] ?? 0;
    if (got < min) out.push(`${surface}: scanned only ${got} test files (floor ${min})`);
  }
  return out;
}

/** Compare a scan with the baseline; returns failure strings (empty = pass). */
export function compare(result, baseline) {
  const fails = [];
  for (const e of result.errors) fails.push(`unparseable: ${e}`);
  const bFiles = baseline.files;
  for (const [path, f] of Object.entries(result.files)) {
    if (f.only > 0) fails.push(`${path}: ${f.only} .only() call(s); zero allowed`);
    const b = bFiles[path];
    if (!b) {
      if (f.skips > 0) fails.push(`${path}: ${f.skips} skip(s) in a file with no baseline entry (new skip)`);
      continue;
    }
    if (f.skips > b.skips) fails.push(`${path}: skips ${f.skips} > baseline ${b.skips}`);
    if (f.unmarked > b.unmarked) fails.push(`${path}: unmarked skips ${f.unmarked} > baseline ${b.unmarked} (add "skip-ledger: <id>" naming a ledger entry)`);
    if (f.skips < b.skips || f.unmarked < b.unmarked) {
      fails.push(`${path}: below baseline (skips ${f.skips}<${b.skips} or unmarked ${f.unmarked}<${b.unmarked}); run --update to lower it`);
    }
  }
  for (const [path, b] of Object.entries(bFiles)) {
    if (!result.files[path] && (b.skips > 0 || b.unmarked > 0)) {
      fails.push(`${path}: baseline lists ${b.skips} skip(s) but the file has none or is gone; run --update to lower it`);
    }
  }
  const now = surfaceTotals(result.files);
  const bSurf = {};
  for (const [, b] of Object.entries(bFiles)) {
    const t = (bSurf[b.surface] ??= { skips: 0, unmarked: 0 });
    t.skips += b.skips;
    t.unmarked += b.unmarked;
  }
  for (const surface of new Set([...Object.keys(now), ...Object.keys(baseline.surfaces), ...Object.keys(bSurf)])) {
    const base = baseline.surfaces[surface] ?? { skips: 0, unmarked: 0 };
    const cur = now[surface] ?? { skips: 0, unmarked: 0 };
    const inv = bSurf[surface] ?? { skips: 0, unmarked: 0 };
    if (inv.skips !== base.skips || inv.unmarked !== base.unmarked) {
      fails.push(`${surface}: baseline surface totals (${base.skips}/${base.unmarked}) disagree with its file inventory (${inv.skips}/${inv.unmarked})`);
    }
    if (cur.skips > base.skips) fails.push(`${surface}: ${cur.skips} skips > baseline ${base.skips}`);
  }
  return fails;
}

export function buildBaseline(result, provenance) {
  const files = {};
  for (const path of Object.keys(result.files).sort()) {
    const f = result.files[path];
    files[path] = { surface: f.surface, skips: f.skips, unmarked: f.unmarked };
  }
  const surfaces = {};
  for (const [s, t] of Object.entries(surfaceTotals(result.files)).sort(([a], [b]) => a.localeCompare(b))) surfaces[s] = t;
  return { _provenance: provenance, surfaces, files };
}

/** Lower-only merge: never raises a count, never adds a file. Returns { baseline, raised }. */
export function lower(result, baseline) {
  const raised = [];
  const files = {};
  for (const [path, f] of Object.entries(result.files)) {
    const b = baseline.files[path];
    if (f.only > 0) raised.push(`${path}: .only() present`);
    if (!b) { if (f.skips > 0) raised.push(`${path}: new skips`); continue; }
    if (f.skips > b.skips || f.unmarked > b.unmarked) { raised.push(`${path}: count would rise`); continue; }
    if (f.skips > 0) files[path] = { surface: f.surface, skips: f.skips, unmarked: f.unmarked };
  }
  const surfaces = {};
  for (const [s, t] of Object.entries(surfaceTotals(files))) surfaces[s] = t;
  return { baseline: { _provenance: baseline._provenance, surfaces, files }, raised };
}

/**
 * The ratchet's debt as identities for the shared helper: one identity per
 * counted value (`skips:<file>`, `unmarked:<file>`, `surface-skips:<surface>`,
 * `surface-unmarked:<surface>`), valued by its count. A count that rises or an
 * identity that appears (a new per-file entry or surface) is growth.
 */
export function debtOf(files, surfaces) {
  const debt = new Map();
  const put = (identity, count) => { if (count > 0) debt.set(identity, count); };
  for (const [path, f] of Object.entries(files)) {
    if (!(f.skips > 0)) continue;
    put(`skips:${path}`, f.skips);
    put(`unmarked:${path}`, f.unmarked);
  }
  for (const [surface, t] of Object.entries(surfaces)) {
    put(`surface-skips:${surface}`, t.skips);
    put(`surface-unmarked:${surface}`, t.unmarked);
  }
  return debt;
}

function parseBaselineDebt(text) {
  const b = JSON.parse(text);
  if (!b || typeof b.files !== 'object' || typeof b.surfaces !== 'object') throw new Error('malformed');
  return debtOf(b.files, b.surfaces);
}

/**
 * `--update`: the only baseline writer, and it is the shared shrink-only
 * transition. Growth of any count, a new per-file entry or a new surface is
 * refused by scripts/shrink-only-ratchet.mjs, not here.
 */
export function updateBaseline(root, result) {
  const baselinePath = join(root, BASELINE_PATH);
  const current = debtOf(
    Object.fromEntries(Object.entries(result.files).filter(([, f]) => f.skips > 0)),
    surfaceTotals(result.files),
  );
  return updateShrinkOnlyRatchet({
    baselinePath,
    current,
    parseBaseline: parseBaselineDebt,
    compare: compareIdentityDebt,
    serialize: (_current, _reviewed, original) => {
      const { baseline } = lower(result, JSON.parse(original));
      return `${JSON.stringify(baseline, null, 2)}\n`;
    },
    label: BASELINE_PATH,
  });
}

/* --------------------------------------------------------------- selftest */

const ST_LEDGER_ID = 'SELFTEST-LEDGER-1';
const ST_CLEAN = {
  'backend/src/a.spec.ts': "it('runs', () => { expect(1).toBe(1); });\n",
  'apps/flutter/test/a_test.dart': "void main() { test('runs', () { expect(1, 1); }); }\n",
  'scripts/tests/test_a.py': 'def test_runs():\n    assert True\n',
  'supabase/functions/x/a.test.ts': "Deno.test('runs', () => {});\n",
};
const ST_ONE_SKIP = { 'backend/src/a.spec.ts': { surface: 'backend', skips: 1, unmarked: 0 } };
const ST_ONE_SKIP_SURF = { backend: { skips: 1, unmarked: 0 } };

/** Each case: files layered over ST_CLEAN, an optional temp baseline, the expected verdict. */
export const SELFTEST_CASES = [
  // MUST reject — a new skip of every counted form, in a file with no baseline entry.
  { name: 'new it.skip', reject: /new skip/, files: { 'backend/src/a.spec.ts': "it.skip('off', () => {});\n" } },
  { name: 'new describe.skip', reject: /new skip/, files: { 'backend/src/a.spec.ts': "describe.skip('off', () => { it('x', () => {}); });\n" } },
  { name: 'new xit', reject: /new skip/, files: { 'backend/src/a.spec.ts': "xit('off', () => {});\n" } },
  { name: 'new xdescribe', reject: /new skip/, files: { 'apps/portal/src/a.test.tsx': "xdescribe('off', () => {});\n" } },
  { name: 'new test.skipIf', reject: /new skip/, files: { 'apps/portal/src/a.test.ts': "test.skipIf(true)('off', () => {});\n" } },
  { name: 'new it.todo', reject: /new skip/, files: { 'backend/src/a.spec.ts': "it.todo('later');\n" } },
  { name: 'skip split across lines', reject: /new skip/, files: { 'backend/src/a.spec.ts': "it\n  .skip('off', () => {});\n" } },
  { name: 'aliased skip form', reject: /new skip/, files: { 'backend/src/a.spec.ts': "const later = it.skip;\nlater('off', () => {});\n" } },
  { name: 'JS { skip: true } option', reject: /new skip/, files: { 'scripts/a.test.mjs': "test('off', { skip: true }, () => {});\n" } },
  { name: 'Deno { ignore: true } option', reject: /new skip/, files: { 'supabase/functions/x/a.test.ts': "Deno.test({ name: 'off', ignore: true, fn() {} });\n" } },
  { name: 'test.only', reject: /\.only\(\) call/, files: { 'backend/src/a.spec.ts': "test.only('focus', () => {});\n" } },
  { name: 'describe.only', reject: /\.only\(\) call/, files: { 'apps/portal/src/a.test.ts': "describe.only('focus', () => {});\n" } },
  { name: 'fit focus call', reject: /\.only\(\) call/, files: { 'backend/src/a.spec.ts': "fit('focus', () => {});\n" } },
  { name: 'Flutter skip: true', reject: /new skip/, files: { 'apps/flutter/test/a_test.dart': "void main() { test('off', () {}, skip: true); }\n" } },
  { name: 'Flutter skip: reason string', reject: /new skip/, files: { 'apps/flutter/test/a_test.dart': "void main() { testWidgets('off', (t) async {}, skip: 'flaky'); }\n" } },
  { name: 'Dart @Skip annotation', reject: /new skip/, files: { 'packages/dart-sdk/test/a_test.dart': "@Skip('off')\nlibrary;\nvoid main() {}\n" } },
  { name: 'pytest.mark.skip', reject: /new skip/, files: { 'scripts/tests/test_a.py': '@pytest.mark.skip\ndef test_off():\n    pass\n' } },
  { name: 'unittest.skip', reject: /new skip/, files: { 'scripts/tests/test_a.py': "@unittest.skip('off')\ndef test_off():\n    pass\n" } },
  // MUST reject — counts against a temp baseline.
  {
    name: 'per-file count above baseline', reject: /skips 2 > baseline 1/,
    files: { 'backend/src/a.spec.ts': `// skip-ledger: ${ST_LEDGER_ID}\nit.skip('a', () => {});\n// skip-ledger: ${ST_LEDGER_ID}\nit.skip('b', () => {});\n` },
    baseline: { files: ST_ONE_SKIP, surfaces: ST_ONE_SKIP_SURF },
  },
  {
    name: 'surface total above baseline', reject: /backend: 2 skips > baseline 1/,
    files: { 'backend/src/a.spec.ts': `it.skip('a', () => {}); // skip-ledger: ${ST_LEDGER_ID}\n`, 'backend/src/b.spec.ts': `it.skip('b', () => {}); // skip-ledger: ${ST_LEDGER_ID}\n` },
    baseline: { files: { ...ST_ONE_SKIP, 'backend/src/b.spec.ts': { surface: 'backend', skips: 1, unmarked: 0 } }, surfaces: ST_ONE_SKIP_SURF },
  },
  {
    name: 'ledger marker removed (unmarked rises)', reject: /unmarked skips 1 > baseline 0/,
    files: { 'backend/src/a.spec.ts': "it.skip('a', () => {});\n" },
    baseline: { files: ST_ONE_SKIP, surfaces: ST_ONE_SKIP_SURF },
  },
  {
    name: 'marker naming an id absent from the ledger', reject: /unmarked skips 1 > baseline 0/,
    files: { 'backend/src/a.spec.ts': "// skip-ledger: NOT-IN-LEDGER\nit.skip('a', () => {});\n" },
    baseline: { files: ST_ONE_SKIP, surfaces: ST_ONE_SKIP_SURF },
  },
  {
    name: 'baselined skip removed without lowering the baseline', reject: /has none or is gone/,
    files: {}, baseline: { files: ST_ONE_SKIP, surfaces: ST_ONE_SKIP_SURF },
  },
  {
    name: 'count below baseline (no trading a removed skip)', reject: /below baseline/,
    files: { 'backend/src/a.spec.ts': `it.skip('a', () => {}); // skip-ledger: ${ST_LEDGER_ID}\n` },
    baseline: { files: { 'backend/src/a.spec.ts': { surface: 'backend', skips: 2, unmarked: 0 } }, surfaces: { backend: { skips: 2, unmarked: 0 } } },
  },
  { name: 'unparseable test file', reject: /unparseable/, files: { 'backend/src/a.spec.ts': "it('broken', () => {\n" } },
  { name: 'shrunken corpus under the real floors', reject: /floor/, realFloors: true, files: {} },
  // MUST accept — clean code and words that only look like skips.
  { name: 'clean corpus, empty baseline', files: {} },
  { name: 'skip words inside strings and comments', files: { 'backend/src/a.spec.ts': "// it.skip('x') test.only\nit('mentions it.skip and xit(', () => { const s = 'describe.skip'; });\n" } },
  { name: 'inert JS skip option', files: { 'scripts/a.test.mjs': "test('runs', { skip: false }, () => {});\n" } },
  { name: 'inert Flutter skip values', files: { 'apps/flutter/test/a_test.dart': "void main() { test('a', () {}, skip: false); test('b', () {}, skip: null); }\n" } },
  { name: 'Dart skip word in a string', files: { 'apps/flutter/test/a_test.dart': "void main() { test('skip: true @Skip', () {}); }\n" } },
  { name: 'Python skip word in a comment/string', files: { 'scripts/tests/test_a.py': "# pytest.mark.skip\ndef test_runs():\n    assert 'unittest.skip(' != ''\n" } },
  { name: 'non-test source file is not scanned', files: { 'backend/src/helper.ts': "it.skip('not a test file', () => {});\n" } },
  {
    name: 'baselined marked skip at exactly the baseline',
    files: { 'backend/src/a.spec.ts': `// skip-ledger: ${ST_LEDGER_ID}\nit.skip('a', () => {});\n` },
    baseline: { files: ST_ONE_SKIP, surfaces: ST_ONE_SKIP_SURF },
  },
];

const ST_FLOORS = Object.freeze({ backend: 1, flutter: 1, scripts: 1, 'supabase-functions': 1 });

/** Runs one case in its own temp repository; returns the failure strings the ratchet reports. */
function runSelftestCase(testCase) {
  const root = mkdtempSync(join(tmpdir(), 'skip-selftest-fixture-'));
  try {
    const files = { ...ST_CLEAN, ...testCase.files };
    const write = (path, text) => {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text);
    };
    for (const [path, text] of Object.entries(files)) write(path, text);
    write(LEDGER_PATH, JSON.stringify({ ledger: [{ id: ST_LEDGER_ID }] }));
    // The temp baseline stays in memory: this script's only baseline writer is the shared shrink-only guard.
    const baseline = { _provenance: 'selftest', ...(testCase.baseline ?? { files: {}, surfaces: {} }) };
    const result = scan(root, Object.keys(files), readLedgerIds(root));
    const floors = testCase.realFloors ? floorFailures(result.scanned) : floorFailures(result.scanned, ST_FLOORS, 4);
    return [...floors, ...compare(result, baseline)];
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

export function selftest(cases = SELFTEST_CASES) {
  const problems = [];
  for (const testCase of cases) {
    let fails;
    try {
      fails = runSelftestCase(testCase);
    } catch (e) {
      problems.push(`${testCase.name}: threw ${e instanceof Error ? e.message : e}`);
      continue;
    }
    if (testCase.reject) {
      if (fails.length === 0) problems.push(`${testCase.name}: ACCEPTED but must be rejected`);
      else if (!fails.some((f) => testCase.reject.test(f))) {
        problems.push(`${testCase.name}: rejected for the wrong reason (want ${testCase.reject}): ${fails.join(' | ')}`);
      }
    } else if (fails.length > 0) {
      problems.push(`${testCase.name}: REJECTED but must be accepted: ${fails.join(' | ')}`);
    }
  }
  return problems;
}

function gitFiles(root) {
  const out = execFileSync('git', ['ls-files', '-z'], { cwd: root, maxBuffer: 1 << 28 }).toString();
  return out.split('\0').filter(Boolean);
}

function report(result) {
  const totals = surfaceTotals(result.files);
  const surfaces = new Set([...Object.keys(result.scanned), ...Object.keys(totals)]);
  for (const s of [...surfaces].sort()) {
    const t = totals[s] ?? { skips: 0, unmarked: 0 };
    console.log(`  ${s}: ${result.scanned[s] ?? 0} test files, ${t.skips} skipped, ${t.unmarked} unmarked`);
  }
  let skips = 0;
  let unmarked = 0;
  for (const t of Object.values(totals)) { skips += t.skips; unmarked += t.unmarked; }
  console.log(`  TOTAL: ${skips} skipped, ${unmarked} unmarked (no valid skip-ledger id)`);
}

function main(argv) {
  if (argv.includes('--selftest')) {
    const problems = selftest();
    if (problems.length > 0) {
      console.error('FAIL: skip-ratchet selftest failed —');
      for (const p of problems) console.error(`  - ${p}`);
      return 1;
    }
    const rejects = SELFTEST_CASES.filter((c) => c.reject).length;
    console.log(`PASS: skip-ratchet selftest — ${SELFTEST_CASES.length} cases (${rejects} rejected, ${SELFTEST_CASES.length - rejects} accepted) classified correctly`);
    return 0;
  }
  const root = REPO_ROOT;
  const mode = argv[0] ?? 'check';
  let ledger;
  let result;
  try {
    ledger = readLedgerIds(root);
    result = scan(root, gitFiles(root), ledger);
  } catch (e) {
    console.error(`FAIL: ${e instanceof Error ? e.message : e}`);
    return 1;
  }
  report(result);
  const floors = floorFailures(result.scanned);
  if (floors.length > 0) { for (const f of floors) console.error(`FAIL: ${f}`); return 1; }
  let baseline;
  try { baseline = readBaseline(root); } catch (e) { console.error(`FAIL: ${e instanceof Error ? e.message : e}`); return 1; }
  if (mode === '--update') {
    if (result.errors.length > 0) { for (const e of result.errors) console.error(`FAIL: unparseable: ${e}`); return 1; }
    const onlyFiles = Object.entries(result.files).filter(([, f]) => f.only > 0);
    if (onlyFiles.length > 0) { for (const [p] of onlyFiles) console.error(`FAIL: ${p}: .only() present`); return 1; }
    try {
      const transition = updateBaseline(root, result);
      console.log(`${transition.changed ? 'lowered' : 'unchanged'} ${BASELINE_PATH}`);
    } catch (e) { console.error(`FAIL: ${e instanceof Error ? e.message : e}`); return 1; }
    return 0;
  }
  const fails = compare(result, baseline);
  if (fails.length > 0) { for (const f of fails) console.error(`FAIL: ${f}`); return 1; }
  console.log('PASS');
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
