#!/usr/bin/env node
/**
 * INV-TRUTH-006 — a completeness fix MUST NOT become an unbounded
 * materialisation.
 *
 * The clause's falsification condition is fully syntactic: "a `for(;;)` cursor
 * loop accumulating rows into memory with no ceiling, reachable from a
 * caller-widened range". R121 produced exactly that shape by hand — the
 * INV-TRUTH-004 sweep replaced attendance-trends' 10,000-row cap with an
 * unbounded pager over a 365-day tenant-wide read — and nothing mechanically
 * forbade it. This is that mechanism.
 *
 * WHAT IT DOES. Every condition-less loop (`for(;;)`, `for (let n = 0;; ...)`,
 * `while (true)`, `do { … } while (…)`) across backend/src, apps/portal/src,
 * apps/flutter/lib and supabase/functions is brace-matched and classified:
 *
 *   NOT_A_PAGER  nothing is awaited in the loop's own body — a pure compute
 *                spin (`send-email-otp`'s rejection sampler)
 *   RETRY        awaits, but writes into no collection at all: the seven
 *                serializable-`$transaction` retry helpers, and the streaming
 *                drains that keep only scalar counters
 *   PER_PAGE     every collection it writes into is DECLARED INSIDE the body,
 *                so the memory is released each iteration
 *   CYCLE_GUARD  the only outer collection is a `seen…`/`used…`/`visited…` Set —
 *                bounded by page count, not by row count
 *   TOP_N        the accumulator is re-bounded in the same statement that grows
 *                it (`top = top.concat(page).sort(cmp).slice(0, limit)`)
 *   ALLOWED      carries an explicit `inv-truth-006-allow:` marker
 *   CEILING      accumulates, and a ceiling THROWS before the next page lands
 *   TRIM         accumulates, and the ceiling truncates instead of throwing
 *   UNBOUNDED    accumulates into an outer collection with no ceiling at all
 *
 * The last two are the findings. NOT_A_PAGER, RETRY, CYCLE_GUARD and TOP_N each
 * exist because a real site in this repo has that shape and an earlier draft of
 * this scanner called it a defect. A gate that cannot tell an outage from a
 * retry produces noise, and a noisy gate gets weakened — which is the failure
 * this file exists to prevent. PER_PAGE and ALLOWED match nothing in the tree
 * today; they are covered by --selftest and exist so a streaming drain or an
 * annotated domain-bounded pager has somewhere to land.
 *
 * TWO RATCHETS, NOT ONE. `trim` is counted separately and is equally frozen,
 * because the cheap way to make `unbounded` fall is to bolt on a silent
 * `rows.length = CAP` — which trades the outage back for the wrong answer
 * INV-TRUTH-004 already forbids. Neither number may rise.
 *
 * WHAT IT DOES NOT DO. It does not judge whether an uncapped pager is bounded
 * in practice by domain size (one class roster) or unbounded in practice by
 * tenant size or a caller-supplied date range (a tenant-wide audit trail).
 * That ranking is human work. The clause does not need it: it requires EVERY
 * exhaustive pager to carry a ceiling that errors, so a domain-bounded pager is
 * cheap to either cap or annotate, and the annotation is what records WHY the
 * set is bounded. It also does not follow a ceiling through a wrapper it cannot
 * see by name — a pager fed by a bounded loader whose helper is named neither
 * `assert*` nor guarded inline reads as UNBOUNDED and must be annotated.
 *
 * Usage:
 *   node scripts/scan-unbounded-materialization.mjs            # gate
 *   node scripts/scan-unbounded-materialization.mjs --list     # gate + sites
 *   node scripts/scan-unbounded-materialization.mjs --update   # tighten
 *   node scripts/scan-unbounded-materialization.mjs --selftest # prove it fires
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';

const BASELINE = 'scripts/.unbounded-materialization-baseline';
const ALLOW_MARKER = 'inv-truth-006-allow';

/* ------------------------------------------------------------------ *
 * Surfaces
 * ------------------------------------------------------------------ */

/**
 * Floors are set ~15-20% under the measured tree so ordinary churn never trips
 * them but a broken glob, a renamed directory or a moved surface does. A scan
 * that opened nothing must never print "clean" — that exact failure hid three
 * gates in this repo for their entire life.
 */
export const SURFACES = [
  { name: 'backend', root: 'backend/src', exts: ['.ts'], floor: 1800 },
  { name: 'portal', root: 'apps/portal/src', exts: ['.ts', '.tsx'], floor: 2200 },
  { name: 'flutter', root: 'apps/flutter/lib', exts: ['.dart'], floor: 300 },
  { name: 'edge', root: 'supabase/functions', exts: ['.ts'], floor: 180 },
];

const MIN_LOOPS = 60;
const MIN_PAGERS = 25;

/**
 * Known-guarded pagers. If any of these stops classifying as a ceilinged
 * accumulating pager the detector itself is broken, and a falling finding count
 * would be a lie rather than an improvement.
 */
export const CONTROL_SET = [
  // helper-call ceiling, backend
  { file: 'backend/src/grades/grades-complete-read.helper.ts', verdict: 'CEILING' },
  { file: 'backend/src/exams/exams-completeness.service.ts', verdict: 'CEILING' },
  // page loader is an INJECTED CALLBACK — these two are what proved the
  // read-verb name list wrong; they must never fall back to "not a pager".
  { file: 'backend/src/gdpr/gdpr-complete-read.helper.ts', verdict: 'CEILING' },
  { file: 'backend/src/sync/sync-pull.util.ts', verdict: 'CEILING' },
  // inline `if (rows.length > cap) throw`, portal + flutter + edge
  { file: 'apps/portal/src/lib/api/bounded-rows.ts', verdict: 'CEILING' },
  { file: 'supabase/functions/_shared/paginated-read.ts', verdict: 'CEILING' },
  {
    file: 'apps/flutter/lib/features/security/data/security_log_pager.dart',
    verdict: 'CEILING',
  },
  {
    file: 'apps/flutter/lib/features/clinic/data/clinic_visit_paged_loader.dart',
    verdict: 'CEILING',
  },
];

export function isSourceFile(path) {
  if (/(?:^|\/)(?:node_modules|dist|build|coverage|\.dart_tool|\.next|__tests__|__mocks__|tests)\//.test(path)) {
    return false;
  }
  if (/\.d\.ts$/.test(path)) return false;
  if (/[._-](?:test|spec)\.(?:ts|tsx|dart|js)$/.test(path)) return false;
  return true;
}

function listSurfaceFiles(surface) {
  const expr = surface.exts.map((e) => `-name '*${e}'`).join(' -o ');
  return execSync(`find ${surface.root} -type f \\( ${expr} \\)`, {
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  })
    .trim()
    .split('\n')
    .filter(Boolean)
    .filter(isSourceFile)
    .sort();
}

/* ------------------------------------------------------------------ *
 * Lexing
 * ------------------------------------------------------------------ */

/**
 * Blank comments and string bodies so their contents can never be read as code.
 * Length is preserved, so every index into the result still addresses the
 * original source. `dart` adds triple-quoted strings, which would otherwise
 * open and close on their own first two quotes and leave the body live.
 */
export function blank(src, dart = false) {
  const out = src.split('');
  let i = 0;
  const put = (n) => {
    for (let k = 0; k < n && i + k < src.length; k += 1) {
      if (src[i + k] !== '\n') out[i + k] = ' ';
    }
  };
  while (i < src.length) {
    const c = src[i];
    const d = src[i + 1];
    if (c === '/' && d === '/') {
      while (i < src.length && src[i] !== '\n') { out[i] = ' '; i += 1; }
      continue;
    }
    if (c === '/' && d === '*') {
      put(2);
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) { put(1); i += 1; }
      put(2);
      i += 2;
      continue;
    }
    if (dart && (c === '"' || c === "'") && src[i + 1] === c && src[i + 2] === c) {
      const q = c.repeat(3);
      const end = src.indexOf(q, i + 3);
      const stop = end === -1 ? src.length : end + 3;
      while (i < stop) { put(1); i += 1; }
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      const quote = c;
      i += 1;
      while (i < src.length) {
        if (src[i] === '\\') { put(2); i += 2; continue; }
        if (src[i] === quote) { i += 1; break; }
        if (src[i] === '\n' && quote !== '`') break;
        put(1);
        i += 1;
      }
      continue;
    }
    i += 1;
  }
  return out.join('');
}

function matchDelim(code, open, openCh, closeCh) {
  let depth = 0;
  for (let i = open; i < code.length; i += 1) {
    if (code[i] === openCh) depth += 1;
    else if (code[i] === closeCh) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

const matchParen = (code, at) => matchDelim(code, at, '(', ')');
const matchBrace = (code, at) => matchDelim(code, at, '{', '}');

function splitTopLevel(text, sep) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === '(' || c === '[' || c === '{' || c === '<') depth += 1;
    else if (c === ')' || c === ']' || c === '}' || c === '>') depth -= 1;
    else if (c === sep && depth === 0) { parts.push(text.slice(start, i)); start = i + 1; }
  }
  parts.push(text.slice(start));
  return parts;
}

const lineOf = (code, at) => code.slice(0, at).split('\n').length;

/* ------------------------------------------------------------------ *
 * Loop discovery
 * ------------------------------------------------------------------ */

/**
 * Every loop whose termination is decided by the DATA rather than by the
 * header: no condition clause at all, `while (true)`, or a `do` block.
 * A `for (const x of page)` or `for (let i = 0; i < n; i++)` is bounded by its
 * own header and is not this clause's concern.
 */
export function findLoops(code) {
  const loops = [];
  const push = (kind, at, afterHeader) => {
    let i = afterHeader;
    while (i < code.length && /\s/.test(code[i])) i += 1;
    if (code[i] !== '{') return; // single-statement body cannot accumulate+guard
    const end = matchBrace(code, i);
    if (end === -1) return;
    loops.push({ kind, at, bodyStart: i, bodyEnd: end });
  };

  for (const m of code.matchAll(/\bfor\s*\(/g)) {
    const open = m.index + m[0].length - 1;
    const close = matchParen(code, open);
    if (close === -1) continue;
    const parts = splitTopLevel(code.slice(open + 1, close), ';');
    if (parts.length !== 3 || parts[1].trim() !== '') continue;
    push('for(;;)', m.index, close + 1);
  }
  for (const m of code.matchAll(/\bwhile\s*\(\s*true\s*\)/g)) {
    push('while(true)', m.index, m.index + m[0].length);
  }
  for (const m of code.matchAll(/\bdo\s*\{/g)) {
    push('do-while', m.index, m.index + m[0].length - 1);
  }
  return loops.sort((a, b) => a.at - b.at);
}

/* ------------------------------------------------------------------ *
 * Classification inputs
 * ------------------------------------------------------------------ */

/**
 * A NAME LIST WAS TRIED AND REJECTED. An earlier draft required the loop body
 * to call one of ~40 known read verbs. It silently exonerated five real pagers
 * whose page loader is an INJECTED CALLBACK — `findPage(...)` in
 * gdpr-complete-read.helper.ts, `buildPage(...)` in sync-pull.util.ts, the
 * clinic loaders' `fetch` parameters — because a caller-supplied function can
 * be named anything. A false negative is the one failure mode a ratchet cannot
 * recover from, so the test is now structural: an `await` inside the loop
 * (something is fetched per iteration) plus accumulation into a collection that
 * outlives the iteration.
 */

/** Collections that only remember which pages were visited, not what was in them. */
const CYCLE_NAME = /^(?:seen|used|visited|processed|handled|emitted)[A-Z_]?/;

/**
 * Mutating collection writes only. `concat` is deliberately ABSENT: it returns
 * a new array and mutates nothing, so the only way it can accumulate is through
 * the re-assignment below — where a same-statement `.slice(0, cap)` proves the
 * opposite (`advanced-engagement-risk.helper.ts` streams a top-N that way).
 */
const WRITE_OPS = 'push|unshift|addAll|addEntries|insertAll|add|set|append';

/**
 * Roots that are never a collection. `const [lockedRoom] = await tx.$queryRaw(…)`
 * is an array DESTRUCTURE, not an index write; without this the seven
 * serializable-`$transaction` retry helpers all reported as unbounded pagers.
 */
const NOT_A_ROOT = new Set([
  'const', 'let', 'var', 'final', 'late', 'return', 'yield', 'await', 'new',
  'typeof', 'delete', 'void', 'case', 'if', 'else', 'for', 'while', 'do',
  'switch', 'throw', 'in', 'of', 'as', 'is', 'export', 'default', 'null',
]);

/**
 * Every write into a collection in `scope`, with the ROOT identifier of the
 * target. The root is what decides ownership: `page.rows.push(r)` belongs to
 * `page`, which is re-declared each iteration, while `rows.push(...page)`
 * belongs to `rows`, which is not.
 */
export function collectionWrites(scope) {
  const writes = [];
  const seen = new Set();
  const add = (root, path, op, at) => {
    if (NOT_A_ROOT.has(root)) return;
    const key = `${path}|${op}|${at}`;
    if (seen.has(key)) return;
    seen.add(key);
    writes.push({ root, path, op, at });
  };
  const pathRe = new RegExp(
    `(?:^|[^\\w$.])((?:this|[A-Za-z_$][\\w$]*)(?:\\s*\\.\\s*[A-Za-z_$][\\w$]*)*)\\s*\\.\\s*(${WRITE_OPS})\\s*\\(`,
    'g',
  );
  for (const m of scope.matchAll(pathRe)) {
    const path = m[1].replace(/\s+/g, '');
    add(path.split('.')[0], path, m[2], m.index);
  }
  // `map[key] = value` / `rows[i] = row`. The index must be NON-EMPTY: an empty
  // one is the TypeScript array-type suffix in `const rows: Invoice[] = await …`.
  for (const m of scope.matchAll(
    /(?:^|[^\w$.])((?:this|[A-Za-z_$][\w$]*)(?:\s*\.\s*[A-Za-z_$][\w$]*)*)\s*\[[^\]\n]+\]\s*=[^=]/g,
  )) {
    const path = m[1].replace(/\s+/g, '');
    add(path.split('.')[0], path, '[]=', m.index);
  }
  // `rows = [...rows, ...page]` / `rows = rows.concat(page)`.
  //
  // A re-assignment that RE-BOUNDS in the same statement —
  // `top = top.concat(flagged).sort(cmp).slice(0, limit)` — is a streaming
  // top-N, not a materialisation: the working set is back under the cap before
  // the next page is read, which is the compliant shape the clause asks for.
  for (const m of scope.matchAll(
    /(?:^|[^\w$.])([A-Za-z_$][\w$]*)\s*=\s*(?:\[\s*\.\.\.\s*\1\b|\1\s*\.\s*concat\s*\()/g,
  )) {
    const end = scope.indexOf(';', m.index);
    const statement = scope.slice(m.index, end === -1 ? scope.length : end);
    const rebounded = /\.\s*(?:slice|sublist|take|takeLast|splice)\s*\(/.test(statement);
    add(m[1], m[1], rebounded ? 'topn' : 'respread', m.index);
  }
  return writes;
}

/** A binding introduced inside `scope` — TS `const/let/var`, Dart `final/var/late` or a typed local. */
export function declaredInside(scope, name) {
  if (name === 'this') return false;
  const n = name.replace(/\$/g, '\\$');
  return (
    new RegExp(`\\b(?:const|let|var|final|late)\\s+(?:[\\w$<>,\\[\\]?\\s]*\\s)?${n}\\b`).test(scope) ||
    // Dart typed local: `List<Map<String, dynamic>> rows = [];`
    new RegExp(`\\b[A-Z][\\w$]*(?:<[^;=\\n]*>)?\\??\\s+${n}\\s*=`).test(scope) ||
    // destructured binding: `const { rows } = ...` / `const [rows] = ...`
    new RegExp(`\\b(?:const|let|var)\\s*[{\\[][^;=]*\\b${n}\\b[^;=]*[}\\]]\\s*=`).test(scope)
  );
}

function isCapToken(ident) {
  const last = ident.split('.').pop();
  if (!last) return false;
  if (/^[A-Z0-9_]+$/.test(last)) {
    return /(?:^|_)(?:MAX|MAXIMUM|LIMIT|CAP|CEILING)(?:_|$)/.test(last);
  }
  return (
    /(?:^|_)(?:max|maximum|limit|cap|ceiling)(?:$|[A-Z0-9_])/.test(last) ||
    /(?:Max|Maximum|Limit|Cap|Ceiling)(?:$|[A-Z0-9_])/.test(last)
  );
}

/**
 * Whether `scope` enforces a ceiling, and how.
 *
 * THROW is the only compliant answer: the clause says exceeding the ceiling
 * "MUST be reported as an error, never silently truncated". TRIM is the shape
 * that keeps the array small and hands back a wrong answer.
 */
export function ceilingVerdict(scope) {
  for (const m of scope.matchAll(/\b(assert[A-Za-z0-9_$]*)\s*\(/g)) {
    if (/limit|ceiling|bound|materializ|cap|max|size/i.test(m[1])) return 'THROW';
  }
  let trim = false;
  for (const m of scope.matchAll(/\bif\s*\(/g)) {
    const open = m.index + m[0].length - 1;
    const close = matchParen(scope, open);
    if (close === -1) continue;
    const cond = scope.slice(open + 1, close);
    if (!/[<>]=?/.test(cond)) continue;
    const idents = cond.match(/[A-Za-z_$][\w$.]*/g) || [];
    if (!idents.some(isCapToken)) continue;

    let i = close + 1;
    while (i < scope.length && /\s/.test(scope[i])) i += 1;
    let branch;
    if (scope[i] === '{') {
      const end = matchBrace(scope, i);
      branch = scope.slice(i, end === -1 ? scope.length : end + 1);
    } else {
      const semi = scope.indexOf(';', i);
      branch = scope.slice(i, semi === -1 ? Math.min(i + 240, scope.length) : semi + 1);
    }
    if (/\bthrow\b/.test(branch)) return 'THROW';
    trim = true;
  }
  return trim ? 'TRIM' : null;
}

/* ------------------------------------------------------------------ *
 * Per-loop verdict
 * ------------------------------------------------------------------ */

/** Body with any nested condition-less loop blanked, so accumulation is attributed to the innermost loop that owns it. */
function ownBody(code, loop, loops) {
  const chars = code.slice(loop.bodyStart, loop.bodyEnd + 1).split('');
  for (const other of loops) {
    if (other === loop) continue;
    if (other.at <= loop.bodyStart || other.bodyEnd > loop.bodyEnd) continue;
    for (let i = other.bodyStart; i <= other.bodyEnd; i += 1) {
      const k = i - loop.bodyStart;
      if (chars[k] !== '\n') chars[k] = ' ';
    }
  }
  return chars.join('');
}

export function classifyLoop(code, raw, loop, loops) {
  const body = code.slice(loop.bodyStart, loop.bodyEnd + 1);
  const own = ownBody(code, loop, loops);
  const rawBody = raw.slice(loop.bodyStart, loop.bodyEnd + 1);

  if (rawBody.includes(ALLOW_MARKER)) return ['ALLOWED', 'carries an inv-truth-006-allow marker'];
  if (!/\bawait\b/.test(own)) {
    return ['NOT_A_PAGER', 'nothing is awaited in the loop body'];
  }

  const all = collectionWrites(own);
  if (all.length === 0) return ['RETRY', 'reads a page but writes into no collection'];
  const writes = all.filter((w) => !declaredInside(own, w.root));
  if (writes.length === 0) return ['PER_PAGE', 'every collection it writes is re-declared each iteration'];

  const real = writes.filter((w) => !CYCLE_NAME.test(w.root) && !CYCLE_NAME.test(w.path.split('.').pop()));
  if (real.length === 0) return ['CYCLE_GUARD', 'only a seen/used/visited cursor set accumulates'];
  if (real.every((w) => w.op === 'topn')) {
    return ['TOP_N', `${real[0].path} is re-bounded to a cap in the same statement that grows it`];
  }

  // A ceiling may live in this loop or in any loop enclosing it.
  let scope = body;
  for (const outer of loops) {
    if (outer !== loop && outer.bodyStart < loop.at && outer.bodyEnd > loop.bodyEnd) {
      scope += `\n${code.slice(outer.bodyStart, outer.bodyEnd + 1)}`;
    }
  }
  const target = real.map((w) => `${w.path}.${w.op}`)[0];
  const verdict = ceilingVerdict(scope);
  if (verdict === 'THROW') return ['CEILING', `${target} is guarded by a throwing ceiling`];
  if (verdict === 'TRIM') return ['TRIM', `${target} is capped by truncation, not by an error`];
  return ['UNBOUNDED', `${target} accumulates with no ceiling`];
}

export function scanSource(file, source) {
  const dart = file.endsWith('.dart');
  const code = blank(source, dart);
  const loops = findLoops(code);
  return loops.map((loop) => {
    const [verdict, why] = classifyLoop(code, source, loop, loops);
    return { file, line: lineOf(code, loop.at), kind: loop.kind, verdict, why };
  });
}

/* ------------------------------------------------------------------ *
 * Baseline
 * ------------------------------------------------------------------ */

/**
 * Two frozen counters. Fails closed: a missing, empty, partial or non-numeric
 * baseline is fatal, never a floor of zero that every count clears.
 */
export function parseBaseline(text) {
  const records = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
  if (records.length !== 2) throw new Error(`expected exactly 2 records, found ${records.length}`);
  const out = {};
  for (const record of records) {
    const m = record.match(/^(unbounded|trim)\s+(\d+)$/);
    if (!m) throw new Error(`unparseable record: ${JSON.stringify(record)}`);
    if (m[1] in out) throw new Error(`duplicate record: ${m[1]}`);
    out[m[1]] = Number(m[2]);
  }
  if (!('unbounded' in out) || !('trim' in out)) throw new Error('missing unbounded/trim record');
  return out;
}

function writeBaseline(counts) {
  let comments = [];
  if (existsSync(BASELINE)) {
    comments = readFileSync(BASELINE, 'utf8').split('\n').filter((l) => l.trim().startsWith('#'));
  }
  if (comments.length === 0) {
    comments = [
      '# INV-TRUTH-006 — exhaustive pagers that materialise without a throwing ceiling.',
      '# unbounded: accumulating pager, no ceiling at all.',
      '# trim:      ceiling that truncates instead of raising an error.',
      '# Neither may rise. Tighten with --update when either falls.',
    ];
  }
  writeFileSync(BASELINE, `${[...comments, `unbounded ${counts.unbounded}`, `trim ${counts.trim}`].join('\n')}\n`);
}

/* ------------------------------------------------------------------ *
 * Self test
 * ------------------------------------------------------------------ */

const CASES = [
  ['fires: unbounded ts pager', 'a.ts', `
    async function all() {
      const rows = [];
      let cursor;
      for (;;) {
        const page = await prisma.t.findMany({ take: 500, cursor });
        rows.push(...page);
        if (page.length < 500) return rows;
        cursor = page[page.length - 1].id;
      }
    }`, 'UNBOUNDED'],
  ['passes: throwing ceiling', 'b.ts', `
    async function all() {
      const rows = [];
      for (;;) {
        const page = await prisma.t.findMany({ take: 500 });
        assertMaterializationWithinLimit(rows.length, page.length, 'x');
        rows.push(...page);
        if (page.length < 500) return rows;
      }
    }`, 'CEILING'],
  ['passes: inline throwing ceiling', 'c.ts', `
    async function all(maxRows) {
      const rows = [];
      for (;;) {
        const page = await fetchPage();
        rows.push(...page);
        if (rows.length > maxRows) throw new RowCeilingExceededError('x', maxRows);
        if (!page.length) return rows;
      }
    }`, 'CEILING'],
  ['fires: ceiling that truncates', 'd.ts', `
    async function all() {
      const rows = [];
      for (;;) {
        const page = await delegate.findMany({ take: 100 });
        rows.push(...page);
        if (rows.length > this.maxRowsPerTable) {
          rows.length = this.maxRowsPerTable;
          return { rows, truncated: true };
        }
        if (page.length < 100) return { rows, truncated: false };
      }
    }`, 'TRIM'],
  ['quiet: serializable retry', 'e.ts', `
    async function run(op) {
      let attempts = 0;
      for (;;) {
        try { return await prisma.$transaction(op); }
        catch (error) { attempts += 1; if (attempts >= 3) throw error; }
      }
    }`, 'RETRY'],
  ['quiet: reads but keeps nothing', 'e2.ts', `
    async function drainJobs() {
      for (;;) {
        const job = await queue.dequeue();
        if (!job) return;
        await process(job);
      }
    }`, 'RETRY'],
  ['quiet: per-page drain', 'f.ts', `
    async function drain() {
      for (;;) {
        const batch = [];
        const page = await queue.receive();
        batch.push(...page);
        await handle(batch);
        if (!page.length) return;
      }
    }`, 'PER_PAGE'],
  ['quiet: cursor cycle guard only', 'g.ts', `
    async function walk(onPage) {
      const seenCursors = new Set();
      let after;
      for (;;) {
        const page = await fetchPage(after);
        await onPage(page.data);
        if (!page.meta.hasMore) return;
        seenCursors.add(page.meta.nextCursor);
        after = page.meta.nextCursor;
      }
    }`, 'CYCLE_GUARD'],
  ['quiet: not a pager', 'h.ts', `
    function otp() {
      let value;
      do { crypto.getRandomValues(buf); value = buf[0]; } while (value >= limit);
      return value;
    }`, 'NOT_A_PAGER'],
  ['quiet: explicit allow marker', 'i.ts', `
    async function all() {
      const rows = [];
      for (;;) {
        // ${ALLOW_MARKER}: one class roster, hard-bounded by section size.
        const page = await fetchPage();
        rows.push(...page);
        if (!page.length) return rows;
      }
    }`, 'ALLOWED'],
  ['quiet: streaming top-N', 'i2.ts', `
    async function worst(limit) {
      let top = [];
      for (;;) {
        const page = await prisma.students.findMany({ take: 200 });
        top = top.concat(score(page)).sort(byRisk).slice(0, limit);
        if (page.length < 200) break;
      }
      return top;
    }`, 'TOP_N'],
  ['fires: unbounded dart pager', 'j.dart', `
    Future<List<Map<String, dynamic>>> load(ApiClient api) async {
      final rows = <Map<String, dynamic>>[];
      var page = 1;
      while (true) {
        final response = await api.get<dynamic>('/students', queryParameters: {'page': page});
        rows.addAll(decode(response.data).rows);
        if (!decode(response.data).hasMore) break;
        page++;
      }
      return rows;
    }`, 'UNBOUNDED'],
  ['passes: dart throwing ceiling', 'k.dart', `
    Future<List<Map<String, dynamic>>> load(fetchPage) async {
      final rows = <Map<String, dynamic>>[];
      var pageNumber = 1;
      while (true) {
        final page = await fetchPage(pageNumber);
        if (page.total > securityLogMaterializationLimit) {
          throw FormatException('too big');
        }
        rows.addAll(page.rows);
        if (!page.hasMore) return rows;
        pageNumber++;
      }
    }`, 'CEILING'],
  ['fires: unbounded do-while pager', 'l.ts', `
    async function all() {
      const items = [];
      let cursor;
      do {
        const { data } = await backendApi.get('/x', { params: { cursor } });
        items.push(...data.items);
        if (!data.hasMore) return items;
        cursor = data.nextCursor;
      } while (cursor);
      return items;
    }`, 'UNBOUNDED'],
  ['quiet: string literal cannot make a loop', 'm.ts', `
    const doc = 'for (;;) { rows.push(await findMany()); }';
    export const help = doc;`, null],
  ['quiet: bounded for header', 'n.ts', `
    async function all() {
      const rows = [];
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        rows.push(...(await fetchPage(page)));
      }
      return rows;
    }`, null],
];

function selftest() {
  let failed = 0;
  for (const [label, file, source, expected] of CASES) {
    const rows = scanSource(file, source);
    const got = rows.length === 0 ? null : rows[0].verdict;
    const ok = rows.length <= 1 && got === expected;
    console.log(`${ok ? 'ok  ' : 'FAIL'}  ${label}: expected ${expected}, got ${got}${rows.length > 1 ? ` (+${rows.length - 1} extra)` : ''}`);
    if (!ok) failed += 1;
  }
  const fires = CASES.filter(([, , , v]) => v === 'UNBOUNDED' || v === 'TRIM').length;
  const quiet = CASES.filter(([, , , v]) => v !== 'UNBOUNDED' && v !== 'TRIM').length;
  if (fires < 2 || quiet < 2) {
    console.error('selftest is itself vacuous: it must contain both firing and quiet cases');
    process.exit(2);
  }
  console.log(`selftest: ${CASES.length} cases (${fires} must fire, ${quiet} must stay quiet), ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

/* ------------------------------------------------------------------ *
 * Main
 * ------------------------------------------------------------------ */

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('--selftest')) return selftest();
  const update = argv.includes('--update');
  const list = argv.includes('--list') || update;

  const rows = [];
  const perSurface = [];
  for (const surface of SURFACES) {
    const files = listSurfaceFiles(surface);
    perSurface.push({ surface, count: files.length });
    for (const file of files) rows.push(...scanSource(file, readFileSync(file, 'utf8')));
  }

  // ---- Non-vacuity (INV-VERIFY-011). A scan that matched nothing is not a pass.
  const problems = [];
  for (const { surface, count } of perSurface) {
    if (count < surface.floor) {
      problems.push(`${surface.name}: ${count} files scanned under ${surface.root}, floor ${surface.floor}`);
    }
  }
  const pagerVerdicts = new Set(['CEILING', 'TRIM', 'UNBOUNDED', 'ALLOWED']);
  const pagers = rows.filter((r) => pagerVerdicts.has(r.verdict));
  if (rows.length < MIN_LOOPS) problems.push(`only ${rows.length} condition-less loops matched, floor ${MIN_LOOPS}`);
  if (pagers.length < MIN_PAGERS) problems.push(`only ${pagers.length} accumulating pagers classified, floor ${MIN_PAGERS}`);
  // A surface-shaped hole hides behind a healthy total: every surface here has
  // multiple exhaustive pagers today, so one contributing none means its glob,
  // its dialect handling or its lexer stopped working.
  for (const { surface } of perSurface) {
    const own = pagers.filter((r) => r.file.startsWith(`${surface.root}/`)).length;
    if (own < 2) problems.push(`${surface.name}: only ${own} accumulating pagers found, floor 2`);
  }
  for (const control of CONTROL_SET) {
    const hit = rows.filter((r) => r.file === control.file && r.verdict === control.verdict);
    if (hit.length === 0) {
      problems.push(`control ${control.file} no longer classifies as ${control.verdict}`);
    }
  }
  console.log(
    `INV-TRUTH-006: ${perSurface.map(({ surface, count }) => `${surface.name}=${count}`).join(' ')} files, ` +
      `${rows.length} condition-less loops, ${pagers.length} accumulating pagers`,
  );
  const tally = (v) => rows.filter((r) => r.verdict === v).length;
  console.log(
    `  ceiling=${tally('CEILING')} allowed=${tally('ALLOWED')} cycle-guard=${tally('CYCLE_GUARD')} ` +
      `per-page=${tally('PER_PAGE')} top-n=${tally('TOP_N')} retry=${tally('RETRY')} ` +
      `not-a-pager=${tally('NOT_A_PAGER')} ` +
      `TRIM=${tally('TRIM')} UNBOUNDED=${tally('UNBOUNDED')}`,
  );
  if (problems.length) {
    console.error('INV-TRUTH-006 scan is VACUOUS or BROKEN — refusing to report a result:');
    for (const p of problems) console.error(`  ${p}`);
    process.exit(2);
  }

  const counts = { unbounded: tally('UNBOUNDED'), trim: tally('TRIM') };
  if (list) {
    for (const r of rows.filter((x) => x.verdict === 'UNBOUNDED' || x.verdict === 'TRIM')) {
      console.log(`  ${r.verdict}  ${r.file}:${r.line}  ${r.kind}  — ${r.why}`);
    }
  }

  if (update) {
    writeBaseline(counts);
    console.log(`baseline updated to unbounded=${counts.unbounded} trim=${counts.trim}`);
    return;
  }

  let baseline;
  try {
    baseline = parseBaseline(readFileSync(BASELINE, 'utf8'));
  } catch (error) {
    console.error(`missing or unreadable baseline at ${BASELINE}: ${error.message}`);
    process.exit(2);
  }
  let bad = false;
  for (const key of ['unbounded', 'trim']) {
    if (counts[key] > baseline[key]) {
      console.error(`FAIL: ${key} materialisation sites ${counts[key]} > baseline ${baseline[key]}`);
      bad = true;
    } else if (counts[key] < baseline[key]) {
      console.error(
        `${key} materialisation sites dropped ${baseline[key]} -> ${counts[key]}. ` +
          'Tighten it: node scripts/scan-unbounded-materialization.mjs --update',
      );
      bad = true;
    }
  }
  if (bad) process.exit(1);
  console.log(`OK: unbounded=${counts.unbounded} trim=${counts.trim} (baseline matched)`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
