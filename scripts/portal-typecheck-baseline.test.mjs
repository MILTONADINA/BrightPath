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
 * The real script is executed here against a PATH-local `pnpm exec tsc` stub,
 * so production keeps its pinned workspace tool resolution while the proof is
 * still about gate behaviour rather than source text.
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
 * A stub `pnpm`: it accepts only the exact `pnpm exec tsc` shape used by the
 * gate. App list mode prints a surface above the fixed 5,000-file floor; E2E
 * mode proves all 28 checked files and no errors. Other app invocations print
 * ERRORS semantic diagnostics and exit 2, exactly as tsc does.
 */
const STUB = `#!/bin/sh
if [ "$1" != "exec" ] || [ "$2" != "tsc" ]; then
  echo "unexpected pnpm stub invocation: $*" >&2
  exit 64
fi
shift 2
is_e2e=0
previous=""
for arg in "$@"; do
  if [ "$previous" = "-p" ] && [ "$arg" = "tsconfig.e2e.json" ]; then
    is_e2e=1
  fi
  if [ "$arg" = "--listFilesOnly" ]; then
    if [ "$is_e2e" -eq 1 ]; then
      i=0
      while [ "$i" -lt "\${STUB_E2E_FILES:-27}" ]; do
        echo "/repo/apps/portal/e2e/file$i.ts"
        i=$((i + 1))
      done
      echo "/repo/apps/portal/playwright.config.ts"
      exit 0
    fi
    i=0
    while [ "$i" -lt "\${STUB_APP_FILES:-5100}" ]; do
      echo "/repo/apps/portal/src/file$i.ts"
      i=$((i + 1))
    done
    exit 0
  fi
  previous="$arg"
done
if [ "$is_e2e" -eq 1 ]; then
  i=0
  while [ "$i" -lt "\${STUB_E2E_ERRORS:-0}" ]; do
    echo "e2e/file$i.ts(1,1): error TS2345: Argument of type 'a' is not assignable."
    i=$((i + 1))
  done
  [ "\${STUB_E2E_ERRORS:-0}" -gt 0 ] && exit 2
  exit 0
fi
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
  const bin = join(root, 'bin');
  mkdirSync(bin, { recursive: true });
  const stub = join(bin, 'pnpm');
  writeFileSync(stub, STUB);
  chmodSync(stub, 0o755);
  if (baselineText !== null) {
    writeFileSync(join(root, 'apps', 'portal', '.typecheck-baseline'), baselineText);
  }
  return { root, stub };
}

function runRatchet(
  baselineText,
  errors,
  args = [],
  { appFiles = 5100, e2eFiles = 27, e2eErrors = 0 } = {},
) {
  const { root, stub } = harness(baselineText);
  const argv = [join(root, 'scripts', 'portal-typecheck-ratchet.sh'), ...args];
  try {
    const stdout = execFileSync('bash', argv, {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${join(root, 'bin')}:${process.env.PATH ?? ''}`,
        STUB_ERRORS: String(errors),
        STUB_APP_FILES: String(appFiles),
        STUB_E2E_FILES: String(e2eFiles),
        STUB_E2E_ERRORS: String(e2eErrors),
      },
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

test('a portal program below the fixed 5,000-file surface floor fails', () => {
  const result = runRatchet('2499\n', 100, [], { appFiles: 4999 });
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, /compiled only 4999 portal source files/);
});

test('an E2E program below the 28-file surface floor fails', () => {
  const result = runRatchet('2499\n', 100, [], { e2eFiles: 26 });
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, /compiled only 27 portal E2E\/config files/);
});

test('an E2E semantic type error fails the ratchet', () => {
  const result = runRatchet('2499\n', 100, [], { e2eErrors: 1 });
  assert.notEqual(result.status, 0, result.out);
  assert.match(result.out, /portal E2E\/config typecheck failed/);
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
