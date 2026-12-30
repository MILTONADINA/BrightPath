// Spec clause: INV-SEC-127. The direct-database gate and its guard-mutation replay
// must run their checks when reached through a symbolic link (the default macOS
// TMPDIR is behind /var): a skipped main() exits 0 and proves nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdtempSync } from './test-temp-root.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => name !== 'NODE_TEST_CONTEXT'),
);

function temporaryFolder() {
  return mkdtempSync(join(tmpdir(), 'bp-direct-db-link-'));
}

test('the gate runs its checks when it is started through a symbolic link', () => {
  const link = join(temporaryFolder(), 'scripts-link');
  symlinkSync(join(ROOT, 'scripts'), link);
  const run = spawnSync(
    process.execPath,
    [join(link, 'check-direct-db-calls.mjs'), '--selftest'],
    { cwd: ROOT, env, encoding: 'utf8' },
  );
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /PASS: canonical-client-boundary detector/);
});

test('the guard mutation replay exits 0 when TMPDIR is a symbolic link', () => {
  const folder = temporaryFolder();
  mkdirSync(join(folder, 'real'));
  const link = join(folder, 'link');
  symlinkSync(join(folder, 'real'), link);
  const run = spawnSync(
    process.execPath,
    [join(ROOT, 'scripts/run-agent-tool-config-mutations.mjs')],
    { cwd: ROOT, env: { ...env, TMPDIR: link }, encoding: 'utf8', maxBuffer: 2 ** 26 },
  );
  assert.equal(run.status, 0, `${run.stdout}${run.stderr}`.slice(-4000));
  assert.match(run.stdout, /PASS: all seven R6 guard mutations detected/);
});
