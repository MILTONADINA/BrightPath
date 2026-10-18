// Spec clause: INV-VERIFY-007 (verification workflows fail closed and name the failed proof).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// GitHub runs `run:` steps with `bash -e`. There `out=$(cmd)` followed by a read of `$?` never
// reaches that read when cmd fails: the step exits silently, so a failing proof prints no FAIL
// line and no output. Capture as `rc=0; out=$(cmd) || rc=$?` instead.
//
// Detector: any `$?` read is dead unless the same line already has `||` before it, or `set +e`
// (errexit off) is in effect earlier in the same step. Variable names, multiline `$(` ... `)`
// captures, bare commands and blank lines between statements are all covered because it keys on
// the `$?` read, not on the capture shape.
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', '.github', 'workflows');
const ERREXIT_OFF = /^\s*set\s+(?:-\w*\s+)*(?:\+\w*e|\+o\s+errexit)/;
const ERREXIT_ON = /^\s*set\s+(?:-\w*\s+)*(?:-\w*e|-o\s+errexit)/;
const READ = /\$(?:\?|\{\?\})/g;

export function deadExitCaptures(src) {
  const hits = [];
  let errexitOff = false;
  src.split('\n').forEach((line, i) => {
    if (/^\s*-\s/.test(line) || /^\s*(?:name|run):/.test(line)) errexitOff = false;
    if (ERREXIT_OFF.test(line)) errexitOff = true;
    else if (ERREXIT_ON.test(line)) errexitOff = false;
    const code = line.replace(/^\s*#.*$/, '');
    if (errexitOff) return;
    // Only `|| var=$?` is a safe capture; any other read (including after `|| true`) is dead.
    const dead = [...code.matchAll(READ)].some((m) => !/\|\|\s*[A-Za-z_]\w*=$/.test(code.slice(0, m.index)));
    if (dead) hits.push(i + 1);
  });
  return hits;
}

const fixed = [];
function check(name, fn) {
  fixed.push(name);
  test(name, fn);
}

check('detector flags the single-line dead capture and accepts the safe form', () => {
  assert.deepEqual(deadExitCaptures('  run: |\n    out=$(node --test x 2>&1)\n    rc=$?\n'), [3]);
  assert.deepEqual(deadExitCaptures('  run: |\n    rc=0\n    out=$(node --test x 2>&1) || rc=$?\n'), []);
});
check('detector flags multiline captures (both closing forms)', () => {
  assert.deepEqual(deadExitCaptures('run: |\n  out=$(node --test x \\\n    2>&1)\n  rc=$?\n'), [4]);
  assert.deepEqual(deadExitCaptures('run: |\n  out=$(\n    node --test x 2>&1\n  )\n  rc=$?\n'), [5]);
});
check('detector flags renamed status variables, bare commands and blank-line gaps', () => {
  assert.deepEqual(deadExitCaptures('run: |\n  out=$(node x)\n  status=$?\n'), [3]);
  assert.deepEqual(deadExitCaptures('run: |\n  node x\n  rc=$?\n'), [3]);
  assert.deepEqual(deadExitCaptures('run: |\n  out=$(node x)\n\n  rc=$?\n'), [4]);
  assert.deepEqual(deadExitCaptures('run: |\n  node x\n  if [ $? -ne 0 ]; then exit 1; fi\n'), [3]);
});
check('detector accepts set +e regions and resets at the next step', () => {
  assert.deepEqual(deadExitCaptures('run: |\n  set +e\n  node x\n  rc=$?\n  set -e\n'), []);
  assert.deepEqual(deadExitCaptures('run: |\n  set +e\n  node x\n  set -e\n  rc=$?\n'), [5]);
  assert.deepEqual(deadExitCaptures('- name: a\n  run: |\n    set +e\n- name: b\n  run: |\n    node x\n    rc=$?\n'), [7]);
  assert.deepEqual(deadExitCaptures('- name: a\n  run: |\n    set +e\n- uses: x\n- run: |\n    node x\n    rc=$?\n'), [7]);
  assert.deepEqual(deadExitCaptures('- name: a\n  run: |\n    set +e\n- run: |\n    node x\n    rc=$?\n'), [6]);
});

check('detector flags ${?} reads, set -o errexit re-enable and non-capture || forms', () => {
  assert.deepEqual(deadExitCaptures('run: |\n  node x\n  rc=${?}\n'), [3]);
  assert.deepEqual(deadExitCaptures('run: |\n  rc=0\n  node x || rc=${?}\n'), []);
  assert.deepEqual(deadExitCaptures('run: |\n  set +e\n  set -o errexit\n  node x\n  rc=$?\n'), [5]);
  assert.deepEqual(deadExitCaptures('run: |\n  set +o errexit\n  node x\n  rc=$?\n'), []);
  assert.deepEqual(deadExitCaptures('run: |\n  node x || true; rc=$?\n'), [2]);
  assert.deepEqual(deadExitCaptures('run: |\n  node x || rc=$?; echo $?\n'), [2]);
});

// pr-spec-contract.yml is a digest-pinned trust root (scripts/test-verification-workflow-guards.py);
// changing it needs an owner-reviewed digest update. It runs under `set -uo pipefail` and its dead
// capture still fails closed (the step exits non-zero), it only loses the failure output. Remove
// this exception with that update.
const TRUST_ROOT_EXCEPTIONS = new Set(['pr-spec-contract.yml']);
const all = readdirSync(dir).filter((f) => f.endsWith('.yml'));
const files = all.filter((f) => !TRUST_ROOT_EXCEPTIONS.has(f));

for (const f of files) {
  check(`${f}: no command-substitution exit capture that bash -e makes dead`, () => {
    assert.deepEqual(deadExitCaptures(readFileSync(join(dir, f), 'utf8')), [], `dead rc capture at line(s) in ${f}`);
  });
}

// The floor registered in workflow-guard-tests.yml must equal the real test count, which grows and
// shrinks with the workflow set. Registered tests = every check() above plus this one.
test('registered floor equals the real test count', () => {
  const guard = readFileSync(join(dir, 'workflow-guard-tests.yml'), 'utf8');
  const m = guard.match(/run_proof scripts\/workflow-exit-capture\.test\.mjs (\d+)/);
  assert.ok(m, 'floor registration missing from workflow-guard-tests.yml');
  assert.equal(Number(m[1]), fixed.length + 1);
  for (const e of TRUST_ROOT_EXCEPTIONS) assert.ok(all.includes(e), `stale exception ${e}`);
});
