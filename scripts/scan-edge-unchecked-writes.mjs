#!/usr/bin/env node
/**
 * INV-CONC-003 — every edge-function write whose loss would leave money, auth,
 * entitlement or notification state inconsistent MUST inspect `{ error }`.
 *
 * supabase-js RESOLVES with `{ error }` and never throws, so `await
 * supabase.from('payments').update(...)` swallows a failed write in total
 * silence: the handler returns 200, the caller believes the money moved, and
 * nothing reconciles it. Hand review has closed this class repeatedly (34 edge
 * findings in one round alone) and it keeps coming back, because nothing
 * mechanically forbids it. This is that mechanism.
 *
 * The scanner is deliberately conservative — a verdict other than UNCHECKED is
 * only reached on positive evidence that something can observe the failure:
 *
 *   CHECKED   destructures `error`, projects `.error`, or binds the result to a
 *             name that is later inspected / handed to a predicate
 *   PORT      the call is a concise-arrow body handed to a helper that inspects
 *             the result (`insertPending: (row) => supabase.from(t).insert(row)`)
 *   RETURNED  handed back to the caller
 *   BUILDER   not awaited here; it is a PostgREST builder resolved at a later
 *             await, which is where the error is destructured
 *
 * Every one of those four exists because a real site in this repo used it, and
 * an earlier draft of this scanner reported it as a defect. A pattern that
 * cannot distinguish delegation from discard produces noise, and a gate that
 * cries wolf gets weakened — which is the failure this file is meant to prevent.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const BASELINE = 'scripts/.edge-unchecked-writes-baseline';
const update = process.argv.includes('--update');

/**
 * Blank out comments and string/template literals so their contents can never
 * be mistaken for code. Length is preserved, so every index stays valid.
 */
function blank(src) {
  const out = src.split('');
  let i = 0;
  let mode = null;
  let quote = null;
  while (i < src.length) {
    const c = src[i];
    const d = src[i + 1];
    if (mode === null) {
      if (c === '/' && d === '/') { mode = 'line'; out[i] = out[i + 1] = ' '; i += 2; continue; }
      if (c === '/' && d === '*') { mode = 'block'; out[i] = out[i + 1] = ' '; i += 2; continue; }
      if (c === '"' || c === "'" || c === '`') { mode = 'str'; quote = c; i += 1; continue; }
      i += 1;
      continue;
    }
    if (mode === 'line') { if (c === '\n') mode = null; else out[i] = ' '; i += 1; continue; }
    if (mode === 'block') {
      if (c === '*' && d === '/') { out[i] = out[i + 1] = ' '; mode = null; i += 2; continue; }
      if (c !== '\n') out[i] = ' ';
      i += 1;
      continue;
    }
    if (c === '\\') { out[i] = ' '; out[i + 1] = ' '; i += 2; continue; }
    if (c === quote) { mode = null; quote = null; i += 1; continue; }
    if (c !== '\n') out[i] = ' ';
    i += 1;
  }
  return out.join('');
}

/**
 * Start of the statement containing `at`. A `}` immediately followed by `=` is a
 * destructuring PATTERN, not a block end — stepping over it to its matching `{`
 * is what keeps `const { data, error } = await ...` inside the prefix. Treating
 * it as a boundary made the first draft report checked=0 in a corpus holding 37
 * such destructures.
 */
function statementStart(code, at) {
  let s = at;
  while (s > 0) {
    const ch = code[s - 1];
    if (ch === ';') return s;
    if (ch === '}') {
      if (!/^\s*=[^=]/.test(code.slice(s))) return s;
      let depth = 0;
      let j = s - 1;
      for (; j >= 0; j -= 1) {
        if (code[j] === '}') depth += 1;
        else if (code[j] === '{') { depth -= 1; if (depth === 0) break; }
      }
      if (j < 0) return s;
      s = j;
      continue;
    }
    if (ch === '{') return s;
    s -= 1;
  }
  return 0;
}

/**
 * Text from the call to the end of its enclosing top-level function. A fixed
 * character window is wrong: `store-integration-credentials` binds `result` in a
 * switch case and inspects it 132 lines later, past any reasonable window.
 */
function functionScope(code, at) {
  const rest = code.slice(at);
  const end = rest.search(/\n(?:export\b|function\b|async function\b|Deno\.serve|serve\()/);
  return end > 0 ? rest.slice(0, end) : rest;
}

/** Bound local name for an `error` property in a result destructure. */
function destructuredErrorName(prefix) {
  const match = prefix.match(/\{([^{}]*)\}\s*=\s*(?:await\s+)?[\s\S]*$/);
  if (!match) return null;
  for (const property of match[1].split(',')) {
    const binding = property.match(
      /^\s*error(?:\s*:\s*([A-Za-z_$][\w$]*))?(?:\s*=\s*[\s\S]+)?\s*$/,
    );
    if (binding) return binding[1] ?? 'error';
  }
  return null;
}

/**
 * Positive evidence that a resolved error value affects control flow or is
 * propagated. Merely binding `{ error }` is not handling it: deleting the only
 * `if (error) throw ...` used to leave this detector green (INV-VERIFY-014).
 */
function errorIsHandled(code, afterStatementAt, name) {
  const scope = functionScope(code, afterStatementAt);
  const escaped = name.replace(/\$/g, '\\$');
  const token = `\\b${escaped}\\b`;
  return [
    new RegExp(`\\bif\\s*\\([^)]*${token}`),
    new RegExp(`\\bswitch\\s*\\(\\s*${token}`),
    new RegExp(`\\b(?:throw|return)\\b[^;]*${token}`),
    new RegExp(`${token}\\s*(?:&&|\\|\\||\\?|===|!==|==|!=)`),
    new RegExp(`(?:===|!==|==|!=)\\s*${token}`),
    new RegExp(
      `\\b(?:assert|ensure|require|check|handle|inspect|throw|raise|fail)[A-Za-z0-9_$]*\\s*\\([^;]*${token}`,
      'i',
    ),
  ].some((pattern) => pattern.test(scope));
}

function classify(code, at, prefix) {
  const stmtEnd = code.indexOf(';', at);
  const statement = prefix + code.slice(at, stmtEnd === -1 ? at + 400 : stmtEnd);

  // A concise-arrow adapter hands the resolved result (or its error property)
  // to a caller-owned policy helper. Block-bodied arrows do not reach this
  // branch because statementStart stops at their opening brace.
  const leading = code.slice(Math.max(0, at - 300), at);
  const conciseArrowPort = /=>/.test(prefix) || /=>\s*\(\s*\{[^{}]*$/.test(leading);
  if (conciseArrowPort) {
    return ['PORT', 'concise-arrow port; the caller inspects the result'];
  }

  const errorName = destructuredErrorName(prefix);
  if (errorName) {
    return errorIsHandled(code, stmtEnd === -1 ? at + 400 : stmtEnd + 1, errorName)
      ? ['CHECKED', `destructured \`${errorName}\` affects control flow`]
      : ['UNCHECKED', `destructured \`${errorName}\`, but never inspected it`];
  }
  if (/\)\s*\.\s*error\b/.test(statement)) {
    const projectedInControlFlow =
      /\b(?:if|while|switch)\s*\(/.test(prefix) ||
      /\b(?:throw|return)\b/.test(prefix);
    if (projectedInControlFlow) {
      return ['CHECKED', 'the projected .error affects control flow'];
    }
    return ['UNCHECKED', 'projected .error without inspecting or propagating it'];
  }
  if (/\breturn\b/.test(prefix)) return ['RETURNED', 'returned to the caller'];

  const bound = prefix.match(/(?:\b(?:const|let|var)\s+)?([A-Za-z_$][\w$]*)\s*=\s*(?:await\s+)?[^=]*$/);
  const awaited = /\bawait\b/.test(prefix);
  if (!bound || bound[1] === 'await') {
    return awaited
      ? ['UNCHECKED', 'awaited as a bare statement; the result is discarded']
      : ['UNCHECKED', 'the result is not bound to anything'];
  }

  const name = bound[1].replace(/\$/g, '\\$');
  const after = functionScope(code, at);
  const inspected =
    // `.error` may be reached through a cast or an optional chain, so allow a
    // short span rather than demanding `name.error` adjacency:
    // `(result as { error?: unknown })?.error`.
    new RegExp(`\\b${name}\\b[^;\\n]{0,90}?\\.\\s*error\\b`).test(after) ||
    new RegExp(`\\{[^{}]*\\berror\\b[^{}]*\\}\\s*=\\s*${name}\\b`).test(after) ||
    new RegExp(`[A-Za-z_$][\\w$]*\\s*\\(\\s*${name}\\s*[,)]`).test(after) ||
    new RegExp(`\\breturn\\b[^;]*\\b${name}\\b`).test(after);

  if (inspected) return ['CHECKED', `\`${bound[1]}\` is inspected`];
  if (!awaited) {
    // A PostgREST builder is inert until awaited; the await that resolves it is
    // where `{ error }` gets destructured.
    // Resolution may be a destructured await, or an await inside a thunk handed
    // to a helper that inspects the result
    // (`async () => await cooldownUpdate.select("id")`).
    const resolved =
      /\{[^{}]*\berror\b[^{}]*\}\s*=\s*await\b/.test(after) ||
      new RegExp(`\\bawait\\b[^;\\n]{0,80}\\b${name}\\b`).test(after);
    return resolved
      ? ['BUILDER', `\`${bound[1]}\` is a builder resolved at a later checked await`]
      : ['UNCHECKED', `\`${bound[1]}\` is a builder that is never awaited`];
  }
  return ['UNCHECKED', `bound to \`${bound[1]}\`, which is never inspected for error`];
}

/**
 * A DEPLOYABLE edge source, as opposed to a test or a type declaration.
 *
 * The first draft excluded any path whose name merely CONTAINED "test", which
 * is a substring of twelve shipped sources: every "Test connection" integration
 * endpoint the portal calls (`test-mpesa-connection`, `test-stripe-connection`,
 * `test-sms-connection`, `test-email-connection`, `test-whatsapp-connection`),
 * the shared `_shared/test-connection-auth.ts` authoriser, the mobile-money
 * notification test client, `cleanup-test-users` and `seed-production-test-data`.
 * Those deploy and write to the database like any other function, so a scanner
 * that skips them by NAME reports a clean 0 over code it never opened — and any
 * future endpoint under a `test-*` directory would be exempt from the gate for
 * free. Only a real test SUFFIX (or a `__tests__` directory) is a test.
 */
export function isEdgeSourceFile(path) {
  if (!path.endsWith('.ts')) return false;
  if (path.endsWith('.d.ts')) return false;
  if (/(?:^|\/)__tests__\//.test(path)) return false;
  if (/[._-]test\.ts$/.test(path)) return false;
  if (/[._-]spec\.ts$/.test(path)) return false;
  return true;
}

/**
 * Scalar baselines in this repo carry reviewed provenance comments
 * (`.semgrep-baseline`, `apps/portal/.vacuous-test-baseline`). A parser that
 * demands digits-only turns that convention into an unreadable baseline, and a
 * parser that shrugs turns it into an unbounded allowance — so: comments are
 * skipped, and EXACTLY ONE numeric record must remain.
 */
export function parseScalarBaseline(text) {
  const records = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
  if (records.length !== 1 || !/^\d+$/.test(records[0])) {
    throw new Error('expected exactly one numeric baseline record');
  }
  return Number(records[0]);
}

export function listEdgeSources() {
  return execSync("find supabase/functions -name '*.ts'", {
    encoding: 'utf8',
    maxBuffer: 1 << 26,
  })
    .trim()
    .split('\n')
    .filter(Boolean)
    .filter(isEdgeSourceFile)
    .sort();
}

export function scanFile(file, source) {
  const code = blank(source);
  const rows = [];
  for (const m of code.matchAll(/\.(insert|upsert|update|delete|rpc)\s*\(/g)) {
    const at = m.index;
    const prefix = code.slice(statementStart(code, at), at);
    // Only supabase call chains. `.rpc(` is always the client; the rest must be
    // reached through `.from(` so Array/Map/Set methods of the same name are not
    // mistaken for table writes.
    if (m[1] !== 'rpc' && !/\.from\s*\(/.test(prefix)) continue;
    const [verdict, why] = classify(code, at, prefix);
    rows.push({ file, line: code.slice(0, at).split('\n').length, verb: m[1], verdict, why });
  }
  return rows;
}

function main() {
const files = listEdgeSources();

const rows = [];
for (const file of files) {
  rows.push(...scanFile(file, readFileSync(file, 'utf8')));
}

// Non-vacuity (INV-VERIFY-011): a scan that matched nothing is not a pass.
if (files.length < 180 || rows.length < 100) {
  console.error(
    `INV-CONC-003 scan is vacuous: ${files.length} files, ${rows.length} write sites. ` +
      'Expected >=180 files and >=100 sites. The glob or the pattern has stopped matching.',
  );
  process.exit(2);
}

const unchecked = rows.filter((r) => r.verdict === 'UNCHECKED');
const tally = (v) => rows.filter((r) => r.verdict === v).length;
console.log(
  `INV-CONC-003: ${files.length} files, ${rows.length} write sites — ` +
    `checked=${tally('CHECKED')} port=${tally('PORT')} builder=${tally('BUILDER')} ` +
    `returned=${tally('RETURNED')} UNCHECKED=${unchecked.length}`,
);
for (const r of unchecked) console.log(`  ${r.file}:${r.line}  .${r.verb}()  — ${r.why}`);

if (update) {
  // Reviewed provenance survives a downward tighten; the number is regenerated.
  let comments = [];
  try {
    comments = readFileSync(BASELINE, 'utf8')
      .split('\n')
      .filter((line) => line.trim().startsWith('#'));
  } catch { comments = []; }
  const body = [`${unchecked.length}`, ...comments].join('\n');
  writeFileSync(BASELINE, `${body}\n`);
  console.log(`baseline updated to ${unchecked.length}`);
  process.exit(0);
}

let baseline;
try {
  baseline = parseScalarBaseline(readFileSync(BASELINE, 'utf8'));
} catch (error) {
  console.error(`missing or unreadable baseline at ${BASELINE}: ${error.message}`);
  process.exit(2);
}
if (unchecked.length > baseline) {
  console.error(`FAIL: unchecked edge writes ${unchecked.length} > baseline ${baseline}`);
  process.exit(1);
}
if (unchecked.length < baseline) {
  console.error(
    `unchecked edge writes dropped ${baseline} -> ${unchecked.length}. ` +
      'Tighten it: node scripts/scan-edge-unchecked-writes.mjs --update',
  );
  process.exit(1);
}
console.log(`OK: ${unchecked.length} unchecked (baseline ${baseline})`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
