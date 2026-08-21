#!/usr/bin/env node
/**
 * Portal money is never formatted without saying WHICH money it is.
 *
 * `apps/portal/src/lib/utils.ts` declares
 *   export function formatCurrency(amount: number, currency: string = "KES")
 * so `formatCurrency(x)` silently stamps Kenyan shillings on a figure whose
 * denomination the call site never established. `invoices.currency` and
 * `payments.currency` are `VARCHAR(3) DEFAULT 'KES'` PER ROW, and every
 * cross-row total spans whatever currencies the tenant actually bills in — so
 * the default is wrong for every non-KES tenant AND for every mixed ledger.
 * R119 fixed the four parent-home call sites this way; a hand sweep will not
 * hold the rest, because the failure is invisible on a KES tenant.
 *
 * This is a RATCHET, not a ban: each remaining site needs its own currency
 * source (a row's `currency`, a resolved aggregate, or `formatFeeAggregate`
 * from `@/lib/fee-currency` when there is no single one), and that is per-site
 * work. The count may never go UP.
 *
 * Fixing a site means passing a real currency — NOT passing a hardcoded 'KES'
 * to silence the counter, which is the same bug with more typing.
 *
 * Usage:
 *   node scripts/check-portal-money-currency.mjs
 *   node scripts/check-portal-money-currency.mjs --update
 *   node scripts/check-portal-money-currency.mjs --selftest
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = 'apps/portal/src';
const BASELINE_FILE = 'scripts/.portal-money-currency-baseline';
/** A walk that finds nothing is not a pass — see scripts/check-gate-floors.mjs. */
const MIN_FILES = 500;

/** Index of the `)` closing the `(` at `open`, or -1. */
function matchParen(src, open) {
  let depth = 0;
  for (let i = open; i < src.length; i += 1) {
    const c = src[i];
    if (c === '(') depth += 1;
    else if (c === ')') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Top-level comma count inside an argument list. */
function topLevelArgs(args) {
  let depth = 0;
  let commas = 0;
  let quote = null;
  for (let i = 0; i < args.length; i += 1) {
    const c = args[i];
    if (quote) {
      if (c === '\\') i += 1;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') quote = c;
    else if (c === '(' || c === '[' || c === '{') depth += 1;
    else if (c === ')' || c === ']' || c === '}') depth -= 1;
    else if (c === ',' && depth === 0) commas += 1;
  }
  return args.trim() === '' ? 0 : commas + 1;
}

/** Call sites of formatCurrency() that pass no currency. */
export function bareCallsIn(src) {
  const out = [];
  const re = /\bformatCurrency\s*\(/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    const open = m[0].lastIndexOf('(') + m.index;
    const close = matchParen(src, open);
    if (close === -1) continue;
    const args = src.slice(open + 1, close);
    if (topLevelArgs(args) < 2) {
      out.push(src.slice(0, m.index).split('\n').length);
    }
    re.lastIndex = close;
  }
  return out;
}

const SELFTEST = [
  ['formatCurrency(total)', 1],
  ['formatCurrency(Number(x || 0))', 1],
  ['formatCurrency(a + b)', 1],
  // A comma INSIDE a nested call is not a second argument.
  ['formatCurrency(Math.max(a, b))', 1],
  ['formatCurrency(fmt("a,b"))', 1],
  ['formatCurrency(total, currency)', 0],
  ['formatCurrency(row.amount, row.currency)', 0],
  ['formatCurrency(x, "USD")', 0],
  ['formatCurrencyCompact(x)', 0],
  ['myFormatCurrency(x)', 0],
  ['formatCurrency(a); formatCurrency(b, c); formatCurrency(d)', 2],
];

function walk(dir, acc) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (name === 'node_modules' || name === 'tests') continue;
      walk(p, acc);
    } else if (/\.tsx?$/.test(name) && !/\.(test|spec)\.tsx?$/.test(name)) {
      acc.push(p);
    }
  }
  return acc;
}

function main() {
  if (process.argv.includes('--selftest')) {
    let bad = 0;
    for (const [code, want] of SELFTEST) {
      const got = bareCallsIn(code).length;
      if (got !== want) {
        console.error(`SELFTEST MISMATCH want=${want} got=${got}: ${code}`);
        bad += 1;
      }
    }
    if (bad) process.exit(1);
    console.log(`PASS: ${SELFTEST.length} selftest cases`);
    return;
  }

  const files = walk(ROOT, []);
  if (files.length < MIN_FILES) {
    console.error(
      `FAIL: scanned only ${files.length} portal source files (expected >= ${MIN_FILES}) — the tree is missing or the walk broke.`,
    );
    process.exit(1);
  }

  const hits = [];
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    for (const line of bareCallsIn(src)) hits.push(`${f}:${line}`);
  }

  if (process.argv.includes('--update')) {
    writeFileSync(BASELINE_FILE, `${hits.length}\n`);
    console.log(`baseline updated -> ${hits.length}`);
    return;
  }

  const baseline = Number(
    readFileSync(BASELINE_FILE, 'utf8')
      .split('\n')
      .filter((l) => l.trim() && !l.startsWith('#'))[0],
  );
  if (!Number.isFinite(baseline)) {
    console.error(`FAIL: ${BASELINE_FILE} does not contain a number.`);
    process.exit(1);
  }

  console.log(
    `portal formatCurrency() calls with no currency: ${hits.length} (baseline ${baseline}) over ${files.length} files`,
  );
  if (hits.length > baseline) {
    console.error('FAIL: a new money figure is being formatted with the KES default:');
    for (const h of hits.slice(0, 40)) console.error(`  ${h}`);
    process.exit(1);
  }
  console.log(
    hits.length < baseline
      ? 'PASS (improved — tighten with: node scripts/check-portal-money-currency.mjs --update)'
      : 'PASS',
  );
}

main();
