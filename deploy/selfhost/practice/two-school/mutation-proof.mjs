import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('./journey.test.mjs', import.meta.url));
const source = readFileSync(file, 'utf8');
const driverFile = fileURLToPath(new URL('./journey.mjs', import.meta.url));
const originalDriver = readFileSync(driverFile, 'utf8');
const guards = [...source.matchAll(/^ {2}\['([A-Z_]+)', /gm)].map((match) => match[1]);
assert.ok(guards.length >= 26, 'MUTATION_CASES_MISSING');
for (const guard of guards) {
  const run = spawnSync(process.execPath, ['--test', '--test-concurrency=1', '--test-reporter=tap', file], {
    env: { ...process.env, TWO_SCHOOL_MUTATION: guard }, encoding: 'utf8', timeout: 30000,
    maxBuffer: 4 * 1024 * 1024,
  });
  assert.equal(run.error, undefined, 'MUTATION_CHILD_ERROR');
  const line = run.stdout.split('\n').find((entry) => entry.startsWith('not ok ') && entry.includes(`rejects broken observation: ${guard}`));
  assert.equal(run.status, 1, `MUTATION_SURVIVED:${guard}`);
  assert.ok(line, `MUTATION_FAILED_FOR_WRONG_REASON:${guard}`);
  console.log(`EXPECTED_FAIL guard=${guard} ${line}`);
}
assert.equal(readFileSync(driverFile, 'utf8'), originalDriver, 'DISK_SOURCE_CHANGED');
console.log(`MUTATIONS_DETECTED=${guards.length} disk_source_unchanged=true`);
