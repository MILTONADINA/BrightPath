import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const gate = readFileSync(
  new URL('./run-migration-regression-gate.sh', import.meta.url),
  'utf8',
);
const runner = new URL('./run-r23-library-postgres-container.sh', import.meta.url);

test('the migration regression gate runs the library real-PostgreSQL proof', () => {
  assert.match(
    gate,
    /library_selftest_output=\$\(bash \\\s+scripts\/run-r23-library-postgres-container\.sh --selftest/,
  );
  assert.match(
    gate,
    /library_output=\$\(bash scripts\/run-r23-library-postgres-container\.sh 2>&1\)/,
  );
});

test('a failing library proof or selftest fails the gate', () => {
  assert.match(
    gate,
    /if \[ "\$library_status" -ne 0 \]; then[\s\S]*?failed=1/,
  );
  assert.match(
    gate,
    /if \[ "\$library_selftest_status" -ne 0 \]; then[\s\S]*?failed=1/,
  );
});

test('the proof is skipped for no one: no Docker means a failure, not a silent pass', () => {
  const result = spawnSync('/bin/bash', [runner.pathname], {
    env: { PATH: '/usr/bin:/bin' },
    encoding: 'utf8',
  });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /FAIL: Docker is required/);
});

test('the proof floors equal the real test counts, so no test can be dropped unseen', () => {
  const proof = readFileSync(
    new URL('./run-r23-library-postgres-proof.sh', import.meta.url),
    'utf8',
  );
  const floor = (name) => Number(proof.match(new RegExp(`readonly ${name}=(\\d+)`))?.[1]);
  const count = (file, pattern) =>
    (readFileSync(new URL(file, import.meta.url), 'utf8').match(pattern) ?? []).length;
  assert.equal(
    floor('PGLITE_FLOOR'),
    count('../supabase/migrations/tests/r23_bpa_library.test.mjs', /^test\(/gm),
  );
  assert.equal(
    floor('JEST_FLOOR'),
    count('../backend/src/library/library-operations.postgres.integration.spec.ts', /^\s+it\(/gm),
  );
});

test('the local gate floors of the library node suites equal their real test counts', () => {
  const gates = readFileSync(new URL('./ci-local-gates.sh', import.meta.url), 'utf8');
  for (const file of [
    'scripts/check-library-mutation-gate.test.mjs',
    'scripts/r23-library-proof-wiring.test.mjs',
  ]) {
    const floor = Number(
      gates.match(new RegExp(`${file.replace(/[.]/g, '\\.')} (\\d+)`))?.[1],
    );
    const real = (
      readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').match(/^test\(/gm) ?? []
    ).length;
    assert.equal(floor, real, file);
  }
});
