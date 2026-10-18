// Spec clause: INV-VERIFY-050 (workflow concurrency and runner policy).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', '.github', 'workflows');
const PR_ONLY_GROUP = "${{ github.workflow }}-${{ github.event_name == 'pull_request' && github.ref || github.run_id }}";
const PR_ONLY_CANCEL = "${{ github.event_name == 'pull_request' }}";
// Documented exception (docs/ops/LOCAL_ACTIONS_RUNNER.md): deploys stay serialised per ref.
const EXCEPTIONS = new Set(['backend-deploy.yml']);

const files = readdirSync(dir).filter((f) => /\.ya?ml$/.test(f));
const onRunner = files.filter((f) => readFileSync(join(dir, f), 'utf8').includes('BP_LINUX_RUNNER'));

test('some workflows use the variable runner', () => {
  assert.ok(onRunner.length > 0);
});

for (const f of onRunner) {
  if (EXCEPTIONS.has(f)) continue;
  const src = readFileSync(join(dir, f), 'utf8');
  const m = src.match(/^concurrency:\n((?:[ \t]+.*\n|[ \t]*\n)*)/m);
  if (!m) continue;
  test(`${f}: only PR runs share a group or cancel in progress`, () => {
    assert.ok(m[1].includes(`group: ${PR_ONLY_GROUP}`), 'group must key non-PR runs on run_id');
    assert.ok(m[1].includes(`cancel-in-progress: ${PR_ONLY_CANCEL}`), 'cancel-in-progress must be PR-only');
  });
}
