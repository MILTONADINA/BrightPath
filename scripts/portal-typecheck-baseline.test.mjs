#!/usr/bin/env node
/**
 * Behavioural proof that the portal typecheck ratchet fails closed on its
 * baseline (INV-VERIFY-001).
 *
 * The baseline is the ONLY input that can make gate [9] / ci-simple.yml's
 * "TypeScript Check" fail, and it was read as
 *
 *     baseline=$(cat "$BASELINE_FILE" 2>/dev/null || echo 999999)
 *
 * which failed in both directions. A missing file became a 999999 ceiling. A
 * file carrying a provenance comment — the convention already used by
 * .semgrep-baseline and apps/portal/.vacuous-test-baseline — made `baseline` a
 * multi-line string, so both `[ "$count" -gt "$baseline" ]` and
 * `[ "$count" -lt "$baseline" ]` aborted with "integer expression expected";
 * with no `set -e`, control fell through to `echo PASS` and exit 0.
 *
 * The real script is executed here against a stub `tsc`, so the proof is about
 * the gate's behaviour rather than the shape of its source.
 */
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const RATCHET = 'scripts/portal-typecheck-ratchet.sh';
const PARSER = 'scripts/semgrep-baseline.py';

/**
 * A stub `tsc`: `--listFilesOnly` prints a compilation surface above the floor,
 * every other invocation prints ERRORS semantic (TS2345) diagnostics and exits
 * 2, exactly as tsc does.
 */
const STUB = `#!/bin/sh
for arg in "$@"; do
  if [ "$arg" = "--listFilesOnly" ]; then
    i=0
    while [ "$i" -lt 900 ]; do
      echo "/repo/apps/portal/src/file$i.ts"
      i=$((i + 1))
    done
    exit 0
  fi
done
i=0
while [ "$i" -lt "\${STUB_ERRORS:-0}" ]; do
  echo "src/file$i.ts(1,1): error TS2345: Argument of type 'a' is not assignable."
  i=$((i + 1))
done
[ "\${STUB_ERRORS:-0}" -gt 0 ] && exit 2
exit 0
`;

function harness(baselineText) {
  const root = mkdtempSync(join(tmpdir(), 'portal-ratchet-'));
  mkdirSync(join(root, 'scripts'), { recursive: true });
  mkdirSync(join(root, 'apps', 'portal'), { recursive: true });
  copyFileSync(RATCHET, join(root, 'scripts', 'portal-typecheck-ratchet.sh'));
  copyFileSync(PARSER, join(root, 'scripts', 'semgrep-baseline.py'));
  const stub = join(root, 'tsc-stub.sh');
  writeFileSync(stub, STUB);
  chmodSync(stub, 0o755);
  if (baselineText !== null) {
    writeFileSync(join(root, 'apps', 'portal', '.typecheck-baseline'), baselineText);
  }
  return { root, stub };
}

function runRatchet(baselineText, errors, args = []) {
  const { root, stub } = harness(baselineText);
  const argv = [join(root, 'scripts', 'portal-typecheck-ratchet.sh'), ...args];
  try {
    const stdout = execFileSync('bash', argv, {
      encoding: 'utf8',
      env: { ...process.env, TSC_BIN: stub, STUB_ERRORS: String(errors) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { status: 0, out: stdout, root };
  } catch (error) {
    return { status: error.status ?? 1, out: `${error.stdout ?? ''}${error.stderr ?? ''}`, root };
  }
}

test('a missing baseline fails instead of becoming a 999999 ceiling', () => {
  const result = runRatchet(null, 9999);
  assert.notEqual(result.status, 0, `a missing baseline passed the ratchet:\n${result.out}`);
  assert.ok(!/^PASS$/m.test(result.out), result.out);
});

test('a baseline carrying a provenance comment still gates', () => {
  const result = runRatchet('# R121 provenance: mass shim refactor\n2499\n', 9999);
  assert.notEqual(
    result.status,
    0,
    `9999 errors passed against a commented baseline of 2499:\n${result.out}`,
  );
  assert.ok(!/integer expression expected/.test(result.out), result.out);
});

test('a commented baseline is still honoured when the count is below it', () => {
  const result = runRatchet('# reviewed\n2499\n# drive down only\n', 100);
  assert.equal(result.status, 0, result.out);
  assert.match(result.out, /baseline 2499/);
});

test('a rise over a plain baseline fails', () => {
  const result = runRatchet('2499\n', 9999);
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, /error count rose/);
});

test('a garbled baseline fails rather than falling through to PASS', () => {
  for (const text of ['', '# comment only\n', '2499\n2500\n', 'two thousand\n', '-1\n']) {
    const result = runRatchet(text, 9999);
    assert.notEqual(
      result.status,
      0,
      `baseline ${JSON.stringify(text)} passed the ratchet:\n${result.out}`,
    );
  }
});

test('--update rewrites the number and keeps the provenance comments', () => {
  const result = runRatchet('# reviewed widening\n2499\n', 42, ['--update']);
  assert.equal(result.status, 0, result.out);
  const written = execFileSync('cat', [join(result.root, 'apps', 'portal', '.typecheck-baseline')], {
    encoding: 'utf8',
  });
  assert.match(written, /^42$/m);
  assert.match(written, /# reviewed widening/);
});

test('the checked-in portal baseline parses under the shared scalar parser', () => {
  const out = execFileSync('python3', [PARSER, 'apps/portal/.typecheck-baseline'], {
    encoding: 'utf8',
  });
  assert.match(out.trim(), /^\d+$/);
});
