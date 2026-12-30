// INV-VERIFY-223: one canonical node TAP count parser, and no hand-rolled copy outside it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { childEnv, floorProblem, parseTapCounts, runNodeTests, singleTapCounts } from './node-test-count.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const HELPER = join(ROOT, 'scripts/lib/node-test-count.mjs');
const cli = (args, input) => spawnSync(process.execPath, [HELPER, ...args], { input, encoding: 'utf8' });

function suite(t, body) {
  const dir = mkdtempSync(join(tmpdir(), 'node-test-count-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'planted.test.mjs');
  writeFileSync(file, `import { test } from 'node:test';\nimport assert from 'node:assert/strict';\n${body}\n`);
  return file;
}

test('the last summary line of each key counts; an absent key is undefined, never zero', () => {
  const nested = '    # tests 1\n    # pass 1\n# tests 3\n# pass 2\n# fail 1\n# skipped 0\n';
  assert.deepEqual(parseTapCounts(nested), { tests: 3, pass: 2, fail: 1, skipped: 0, todo: undefined, cancelled: undefined });
  assert.deepEqual(parseTapCounts(''), { tests: undefined, pass: undefined, fail: undefined, skipped: undefined, todo: undefined, cancelled: undefined });
});

test('floor verdict: exit, floor, pass == tests and fail == 0 are each required; a missing summary is named', () => {
  const ok = { tests: 4, pass: 4, fail: 0 };
  assert.equal(floorProblem(ok, 0, 4), null);
  assert.match(floorProblem(ok, 1, 4), /^exit=1 /);
  assert.match(floorProblem(ok, 0, 5), /floor=5$/);
  assert.match(floorProblem({ tests: 4, pass: 3, fail: 0 }, 0, 4), /pass=3\/4/);
  assert.match(floorProblem({ tests: 4, pass: 4, fail: 1 }, 0, 4), /fail=1/);
  assert.equal(floorProblem(parseTapCounts(''), 0, 1), 'exit=0 pass=missing/missing fail=missing floor=1');
});

test('a real run: the true exit code and counts; a skipped test is not a pass', (t) => {
  // This file runs under node --test, so NODE_TEST_CONTEXT is set here; the helper must not pass it on.
  assert.ok(process.env.NODE_TEST_CONTEXT, 'precondition: running inside node --test');
  assert.equal(childEnv().NODE_TEST_CONTEXT, undefined);
  const green = runNodeTests([suite(t, "test('a', () => {}); test('b', () => {});")]);
  assert.equal(green.status, 0);
  assert.equal(green.problem(2), null);
  assert.match(green.problem(3), /floor=3/);
  const red = runNodeTests([suite(t, "test('a', () => { assert.equal(1, 2); });")]);
  assert.equal(red.status, 1);
  assert.deepEqual([red.counts.tests, red.counts.pass, red.counts.fail], [1, 0, 1]);
  const skipped = runNodeTests([suite(t, "test('a', () => {}); test('b', { skip: true }, () => {});")]);
  assert.equal(skipped.status, 0);
  assert.match(skipped.problem(1), /pass=1\/2/);
});

test('CLI: --parse, --metric and --floor keep the exit code and refuse malformed use', (t) => {
  assert.deepEqual([cli(['--parse'], '# tests 2\n# pass 2\n# fail 0\n').stdout, cli(['--parse'], '# tests 2\n# pass 2\n# fail 0\n').status], ['2 2 0 0 0 0\n', 0]);
  assert.equal(cli(['--parse'], 'no summary\n').status, 1);
  assert.equal(cli(['--metric', 'skipped'], '# skipped 1\n# skipped 3\n').stdout, '3\n');
  assert.equal(cli(['--metric', 'todo'], '# tests 1\n').stdout, '');
  assert.equal(cli(['--metric', 'nonsense'], '').status, 2);
  const file = suite(t, "test('a', () => {});");
  const pass = cli(['--floor', '1', '--label', 'planted', '--', file]);
  assert.deepEqual([pass.status, pass.stdout.trim()], [0, 'PASS (1/1, floor 1)']);
  const short = cli(['--floor', '2', '--label', 'planted', file]);
  assert.equal(short.status, 1);
  assert.match(short.stdout, /^FAIL: planted \(exit=0 pass=1\/1 fail=0 floor=2\):/);
  for (const bad of [[], ['--floor', '0', file], ['--floor', 'x', file], ['--floor', '1']]) assert.equal(cli(bad).status, 2, JSON.stringify(bad));
});

// The class check: a hand-rolled summary parser anywhere in tracked tooling fails here. Tests and docs may
// quote TAP; the reviewed exceptions say why each remaining copy stays, and a stale exception fails.
// Shapes: a literal `^# tests` regex or awk; a summary regex built from a variable (`^# ${name}`, verdict b8
// finding 2: the first census missed four of these); a substring membership test on a summary line
// (`"# tests 105" in stdout`, which 1050 tests also satisfies); `.includes('# pass`; grep for a summary.
const KEY = '(?:tests|pass|fail|skipped|todo|cancelled)';
const HAND_PARSER = new RegExp(String.raw`\^# ${KEY}\b|\$1 == "#" && \$2 ==|\^# \$\{|["'\x60]# ${KEY} \d+["'\x60]\s*(?:not\s+)?in\b|\.(?:includes|indexOf|startsWith)\(\s*["'\x60]# ${KEY}\b|\bgrep\b[^|\n]*["']# ${KEY}\b`);
const EXCEPTIONS = new Map([
  ['.github/workflows/code-quality-gates.yml', 'CI step on a runner this task cannot execute; workflow edits are proven by their own workflow guard suites in a CI run'],
  ['.github/workflows/gate-integrity.yml', 'CI step on a runner this task cannot execute; workflow edits are proven by their own workflow guard suites in a CI run'],
  ['.github/workflows/pr-spec-contract.yml', 'CI step on a runner this task cannot execute; workflow edits are proven by their own workflow guard suites in a CI run'],
  ['.github/workflows/workflow-guard-tests.yml', 'CI step on a runner this task cannot execute; workflow edits are proven by their own workflow guard suites in a CI run'],
]);

export function handParsers(root, files) {
  return files.filter((f) => !/(^|\/)docs\/|\.test\.(mjs|ts|js)$|\.check\.ts$|\.md$|\.json$/.test(f) && f !== 'scripts/lib/node-test-count.mjs')
    .filter((f) => { try { return HAND_PARSER.test(readFileSync(join(root, f), 'utf8')); } catch { return false; } });
}

test('census: no tracked tool parses node TAP summary lines by hand outside the helper', () => {
  const tracked = execFileSync('git', ['ls-files', '-z', 'scripts', 'deploy', '.github', '.claude', 'backend/scripts', 'apps/portal/scripts', 'apps/portal/e2e', 'supabase'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 })
    .split('\0').filter((f) => /\.(sh|mjs|cjs|js|ts|py|ya?ml)$/.test(f));
  assert.ok(tracked.length > 500, `only ${tracked.length} tracked tool files scanned`);
  const found = handParsers(ROOT, tracked);
  assert.deepEqual(found.filter((f) => !EXCEPTIONS.has(f)), [], 'use scripts/lib/node-test-count.mjs');
  assert.deepEqual([...EXCEPTIONS.keys()].filter((f) => !found.includes(f)), [], 'stale exception: remove it');
});

test('census detector: a planted awk or regex summary parser is found; the helper call is not', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'node-test-count-census-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'a.sh'), "n=$(printf '%s' \"$out\" | awk '/^# tests [0-9]+$/ {print $3}' | tail -1)\n");
  writeFileSync(join(dir, 'b.mjs'), 'const n = out.match(/^# pass (\\d+)$/m)?.[1];\n');
  writeFileSync(join(dir, 'c.sh'), "awk '$1 == \"#\" && $2 == metric { v=$3 }'\n");
  writeFileSync(join(dir, 'd.sh'), "printf '%s\\n' \"$out\" | node scripts/lib/node-test-count.mjs --parse\n");
  // Verdict b8 finding 2: the shapes the first census missed.
  writeFileSync(join(dir, 'e.mjs'), 'const m = [...out.matchAll(new RegExp(`^# ${name} (\\\\d+)$`, "gm"))];\n');
  writeFileSync(join(dir, 'f.py'), 'if proc.returncode != 0 or "# tests 105" not in proc.stdout:\n    fail()\n');
  writeFileSync(join(dir, 'g.mjs'), "const ok = out.includes('# fail 0');\n");
  writeFileSync(join(dir, 'h.sh'), "grep -q '# pass 3' <<<\"$out\"\n");
  // A TAP fixture literal or a comment that quotes a summary line is not a parser.
  writeFileSync(join(dir, 'i.sh'), "_good_tap='# tests 2\n# pass 2'\n# A run reports \"# pass 1\" and exits 0\n");
  assert.deepEqual(handParsers(dir, ['a.sh', 'b.mjs', 'c.sh', 'd.sh', 'e.mjs', 'f.py', 'g.mjs', 'h.sh', 'i.sh']),
    ['a.sh', 'b.mjs', 'c.sh', 'e.mjs', 'f.py', 'g.mjs', 'h.sh']);
});

test('singleTapCounts: one suite prints each summary once; a duplicate is null, an absent key undefined', () => {
  assert.deepEqual(singleTapCounts('# tests 3\n# pass 3\n# fail 0\n'),
    { tests: 3, pass: 3, fail: 0, skipped: undefined, todo: undefined, cancelled: undefined });
  const dup = singleTapCounts('# tests 1\n# pass 1\n# tests 1\n# fail 0\n');
  assert.deepEqual([dup.tests, dup.pass, dup.fail], [null, 1, 0]);
  assert.equal(singleTapCounts('# tests 1050\n').tests, 1050, 'whole-line match, never a prefix');
  assert.equal(singleTapCounts('# tests 105x\n').tests, undefined);
});
