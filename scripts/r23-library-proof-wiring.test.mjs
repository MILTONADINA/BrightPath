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
