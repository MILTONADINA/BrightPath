// INV-VERIFY-050 / INV-VERIFY-062: checkout-local prerequisites precede consumers.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (file) => readFileSync(file, 'utf8');

function assertBefore(source, prerequisite, consumer) {
  const first = source.indexOf(prerequisite);
  const second = source.indexOf(consumer);
  assert.ok(first >= 0, `missing prerequisite: ${prerequisite}`);
  assert.ok(second > first, `${prerequisite} must precede ${consumer}`);
}

test('Semgrep is installed and exported before the custody proofs spawn it', () => {
  const source = read('.github/workflows/workflow-guard-tests.yml');
  const install = '"$RUNNER_TEMP/semgrep-venv/bin/pip" install --quiet semgrep==1.190.0';
  const expose = 'echo "$RUNNER_TEMP/semgrep-venv/bin" >> "$GITHUB_PATH"';
  const proofs = '- name: Production-license and RSC guard proofs stay non-vacuous';
  assertBefore(source, install, expose);
  assertBefore(source, expose, proofs);
  assert.throws(() => assertBefore(source.replace(install, ''), install, expose), /missing prerequisite/);
  assert.throws(() => assertBefore(`${source.replace(expose, '')}\n${expose}`, expose, proofs), /must precede/);
});

test('an ephemeral checkout produces and checks its own canonical receipt before Local gates', () => {
  const source = read('.github/workflows/code-quality-gates.yml').split('\n  edge-function-tests:')[0];
  const run = 'nice -n 10 node scripts/canonical-backend-verification.mjs run';
  const check = 'node scripts/canonical-backend-verification.mjs check';
  const gates = '- name: Run the gate script';
  assertBefore(source, run, check);
  assertBefore(source, check, gates);
  assert.throws(() => assertBefore(source.replace(run, ''), run, check), /missing prerequisite/);
  assert.throws(() => assertBefore(`${source.replace(check, '')}\n${check}`, check, gates), /must precede/);
});

test('the runner provides a Java 21 JDK and all O10 Hobby crons are daily UTC', () => {
  const image = read('scripts/ops/runner/Dockerfile');
  assert.match(image, /^\s+openjdk-21-jdk-headless \\$/m);
  assert.ok(image.includes("javac -version 2>&1 | grep -q '^javac 21\\.'"));
  const config = JSON.parse(read('backend/vercel.json'));
  const drains = config.crons.filter((cron) => cron.path === '/api/v1/internal/jobs/drain');
  assert.equal(drains.length, 1);
  assert.equal(drains[0].schedule, '0 0 * * *');
  assert.equal(config.crons.length, 10);
  for (const cron of config.crons) {
    assert.match(cron.schedule, /^\d{1,2} \d{1,2} \* \* \*$/, cron.path);
    const [minute, hour] = cron.schedule.split(' ').map(Number);
    assert.ok(minute >= 0 && minute <= 59, cron.path);
    assert.ok(hour >= 0 && hour <= 23, cron.path);
  }
});
