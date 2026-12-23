#!/usr/bin/env node
// INV-VERIFY-223: the ONE implementation that turns a `node --test --test-reporter=tap` run into counts and
// a floor verdict. Before 2026-12-18 at least twelve call sites (ci-local-gates.sh, the migration
// regression gate, the governance bootstrap proof, the P35 mutation proof) parsed `# tests N` with their
// own awk or regex; each copy could drift (first vs last summary line, a missing line read as 0 or as
// "no problem", the exit code lost through a pipe).
//
// Semantics: the LAST `# <key> N` summary line of each key counts (a TAP stream that nests files prints
// the outer summary last). A missing tests/pass/fail summary line is reported as missing, never as zero
// passing. A run meets a floor only when it exits 0, tests >= floor, pass == tests and fail == 0; a
// skipped or todo test is not a pass, so it fails the floor.
//
// CLI:
//   node scripts/lib/node-test-count.mjs --parse                 TAP on stdin -> "tests pass fail skipped todo cancelled"
//                                                               (a missing key prints as 0; exit 1 if tests/pass/fail is missing)
//   node scripts/lib/node-test-count.mjs --metric KEY            TAP on stdin -> the KEY count, or nothing when absent
//   node scripts/lib/node-test-count.mjs --floor N [--label L] [--] FILE...
//                                                               run the files with the TAP reporter; PASS/FAIL line; exit 0/1
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const KEYS = ['tests', 'pass', 'fail', 'skipped', 'todo', 'cancelled'];
const REQUIRED = ['tests', 'pass', 'fail'];

/** { tests, pass, fail, skipped, todo, cancelled } from the last summary line of each; undefined when absent. */
export function parseTapCounts(output) {
  const counts = {};
  for (const key of KEYS) {
    const last = [...String(output).matchAll(new RegExp(`^# ${key} (\\d+)$`, 'gm'))].at(-1);
    counts[key] = last ? Number(last[1]) : undefined;
  }
  return counts;
}

/**
 * Like parseTapCounts, for a run of ONE suite that must print each summary exactly once: a key whose summary
 * line appears more than once is null (duplicate), an absent key undefined.
 */
export function singleTapCounts(output) {
  const counts = {};
  for (const key of KEYS) {
    const lines = [...String(output).matchAll(new RegExp(`^# ${key} (\\d+)$`, 'gm'))];
    counts[key] = lines.length === 1 ? Number(lines[0][1]) : lines.length ? null : undefined;
  }
  return counts;
}

/** null when the run meets the floor, else a one-line reason naming exit, counts and floor. */
export function floorProblem(counts, status, floor) {
  const missing = REQUIRED.filter((k) => counts[k] === undefined);
  if (status === 0 && !missing.length && counts.tests >= floor && counts.pass === counts.tests && counts.fail === 0) return null;
  const show = (k) => counts[k] ?? 'missing';
  return `exit=${status} pass=${show('pass')}/${show('tests')} fail=${show('fail')} floor=${floor}`;
}

/**
 * The child environment: NODE_TEST_CONTEXT is removed. A `node --test` started from inside a running test
 * inherits it and then runs NO file ("run() is being called recursively ... skipping running files"),
 * printing no summary; without this, a helper called from a test would report a missing count.
 */
export function childEnv(env = process.env) {
  const rest = { ...env };
  delete rest.NODE_TEST_CONTEXT;
  return rest;
}

/** Run test files under node's TAP reporter: { status, output, counts, problem(floor) }. status is the real exit code. */
export function runNodeTests(files, { args = [], cwd, env = process.env, timeout = 600_000 } = {}) {
  const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...args, ...files], {
    cwd, env: childEnv(env), encoding: 'utf8', timeout, maxBuffer: 1 << 28,
  });
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}${result.error ? `\n${result.error.message}\n` : ''}`;
  const status = result.status ?? 1;
  const counts = parseTapCounts(output);
  return { status, output, counts, problem: (floor) => floorProblem(counts, status, floor) };
}

/** Stdin as a Buffer, decoded after the read: the encoded native read path crashes node on large pipes (INV-VERIFY-050). */
function readStdin() {
  return readFileSync(0).toString('utf8');
}

function cli(argv) {
  if (argv[0] === '--metric' && argv.length === 2 && KEYS.includes(argv[1])) {
    const value = parseTapCounts(readStdin())[argv[1]];
    if (value !== undefined) console.log(value);
    return 0;
  }
  if (argv[0] === '--parse' && argv.length === 1) {
    const counts = parseTapCounts(readStdin());
    console.log(KEYS.map((k) => counts[k] ?? 0).join(' '));
    return REQUIRED.some((k) => counts[k] === undefined) ? 1 : 0;
  }
  const at = argv.indexOf('--floor');
  const floor = Number(argv[at + 1]);
  if (at !== 0 || !Number.isInteger(floor) || floor < 1) {
    console.error('usage: node-test-count.mjs --parse | --metric KEY | --floor N [--label L] [--] FILE...');
    return 2;
  }
  let rest = argv.slice(2);
  let label = null;
  if (rest[0] === '--label') { label = rest[1]; rest = rest.slice(2); }
  if (rest[0] === '--') rest = rest.slice(1);
  if (!rest.length || rest.some((f) => f.startsWith('--'))) {
    console.error('usage: node-test-count.mjs --parse | --metric KEY | --floor N [--label L] [--] FILE...');
    return 2;
  }
  const run = runNodeTests(rest);
  const problem = run.problem(floor);
  if (problem) {
    console.log(`FAIL: ${label ?? rest.join(' ')} (${problem}):`);
    console.log(run.output);
    return 1;
  }
  console.log(`PASS (${run.counts.pass}/${run.counts.tests}, floor ${floor})`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = cli(process.argv.slice(2));
}
