#!/usr/bin/env node
/**
 * Behavioural proof of the edge-function summary gate in
 * .github/workflows/code-quality-gates.yml (INV-VERIFY-079).
 *
 * Deno 2.9 omits the "N ignored" token when N is zero. The step parsed the
 * summary with `grep -oE ... | tail -1 | awk` inside `$(...)`, so under
 * `set -o pipefail` plus the runner's `bash -e` the grep exit 1 aborted the
 * step silently after a green suite. The step must instead treat a missing
 * "ignored" as zero, keep the ignored>0 failure and the floor check, and keep a
 * missing "passed" fatal.
 *
 * The step body is extracted from the workflow and executed with the same
 * `bash -e` semantics; only the suite invocation is replaced by a fixture cat.
 */
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const WORKFLOW = '.github/workflows/code-quality-gates.yml';
const STEP_NAME = 'Full edge-function suite';
const SUITE_CALL = 'bash scripts/test-edge-functions.sh supabase/functions/ 2>&1';

/** Dedented body of the named step's `run: |` block. */
function stepBody() {
  const lines = readFileSync(join(repoRoot, WORKFLOW), 'utf8').split('\n');
  const start = lines.indexOf(`      - name: ${STEP_NAME}`);
  assert.notEqual(start, -1, `step "${STEP_NAME}" not found in ${WORKFLOW}`);
  const runAt = lines.findIndex((line, i) => i > start && line.trim() === 'run: |');
  assert.notEqual(runAt, -1, `no run block for "${STEP_NAME}"`);
  const body = [];
  for (const line of lines.slice(runAt + 1)) {
    if (line.trim() !== '' && line.length - line.trimStart().length < 10) break;
    body.push(line);
  }
  const indent = Math.min(
    ...body.filter((l) => l.trim() !== '').map((l) => l.length - l.trimStart().length),
  );
  return body.map((l) => l.slice(indent)).join('\n') + '\n';
}

/** A green count at or above the ratcheted floor the step reads from .deno-test-baseline. */
const ABOVE_FLOOR = Number(readFileSync(join(repoRoot, '.deno-test-baseline'), 'utf8').trim()) + 1;

/** Runs the real step body against a captured suite output. */
function runGate(summary) {
  const dir = mkdtempSync(join(tmpdir(), 'bp-deno-summary-'));
  try {
    const fixture = join(dir, 'suite.txt');
    const script = join(dir, 'step.sh');
    writeFileSync(fixture, summary);
    const body = stepBody();
    assert.equal(body.split(SUITE_CALL).length, 2, 'suite invocation not found exactly once');
    writeFileSync(script, body.replace(SUITE_CALL, 'cat "$SUITE_FIXTURE" 2>&1'));
    const result = spawnSync('bash', ['-e', script], {
      cwd: repoRoot,
      env: { ...process.env, SUITE_FIXTURE: fixture },
      encoding: 'utf8',
    });
    return { status: result.status, output: `${result.stdout}${result.stderr}` };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('green suite without an "ignored" token passes (Deno omits zero counts)', () => {
  const r = runGate(`ok | ${ABOVE_FLOOR} passed | 0 failed\n`);
  assert.equal(r.status, 0, r.output);
  assert.match(r.output, new RegExp(`^PASS \\(${ABOVE_FLOOR} passed, floor \\d+\\)$`, 'm'));
});

test('ignored>0 still fails the gate', () => {
  const r = runGate(`ok | ${ABOVE_FLOOR} passed | 3 ignored | 0 failed\n`);
  assert.notEqual(r.status, 0, r.output);
  assert.match(r.output, /FAIL: 3 edge test\(s\) IGNORED/);
});

test('missing "passed" token fails loudly through the floor check', () => {
  const r = runGate('');
  assert.notEqual(r.status, 0, r.output);
  assert.match(r.output, /FAIL: edge suite shrank — 0 passed, floor \d+\./);
});

test('a passed count below the floor still fails', () => {
  const r = runGate('ok | 100 passed | 0 failed\n');
  assert.notEqual(r.status, 0, r.output);
  assert.match(r.output, /FAIL: edge suite shrank — 100 passed/);
});
