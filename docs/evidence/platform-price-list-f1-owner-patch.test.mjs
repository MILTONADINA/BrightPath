// The F1 owner patch must apply cleanly to the tree it sits in (ledger BM-213).
// After an owner applies the patch this check goes red by design: the patch is then spent.
// Run from anywhere: node --test docs/evidence/platform-price-list-f1-owner-patch.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));

test('the F1 owner patch applies cleanly (git apply --check)', () => {
  const result = spawnSync(
    'git',
    ['apply', '--check', 'docs/evidence/platform-price-list-f1-owner.patch'],
    { cwd: root, encoding: 'utf8' },
  );
  assert.equal(result.status, 0, result.stderr);
});
