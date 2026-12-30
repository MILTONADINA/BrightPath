// Spec clause: INV-VERIFY-215. The V1 completion record in
// docs/architecture/PREFLIGHT_CHECKLIST.md binds the 58 checklist rows to the
// evidence inventory, the dated row record and the per-row classification,
// and its V1 first-school fact anchors must hold at the checked head.
//
// The real-tree test is the gate. The mutation fixtures prove, without a
// clone, that each enforced fact can actually fail: a hand-edited total, a
// dropped row, an unknown class, a misnumbered line, a status that drifts
// from the dated record, a missing anchor, a de-catalogued operation, a
// record that drops the rehearsal gate, and a cited path that no longer
// resolves are each refused; the restored tree passes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildContext,
  validate,
  GUARD_PATH,
  STEP_UP_MIGRATION,
} from './check-v1-preflight-completion.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = buildContext(root);

const run = (ctx) => validate(ctx).failures;
const mentions = (failures, text) =>
  failures.some((failure) => failure.includes(text));

test('the real tree passes the V1 completion-record check', () => {
  const result = spawnSync('node', [path.join(root, GUARD_PATH)], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /^PASS: /);
});

test('a hand-edited classification total is refused', () => {
  const mutated = {
    ...base,
    classificationText: base.classificationText.replace(
      'PROVABLE-LOCALLY-NOW 34 |',
      'PROVABLE-LOCALLY-NOW 35 |',
    ),
  };
  const failures = run(mutated);
  assert.ok(mentions(failures, 'PROVABLE-LOCALLY-NOW declared 35'), failures.join('\n'));
});

test('a dropped classification row is refused', () => {
  const lines = base.classificationText.split('\n');
  const index = lines.findIndex((line) => line.startsWith('| G0.2 '));
  assert.ok(index > 0);
  lines.splice(index, 1);
  const failures = run({ ...base, classificationText: lines.join('\n') });
  assert.ok(mentions(failures, 'rows but the checklist has'), failures.join('\n'));
});

test('an unknown class is refused', () => {
  const failures = run({
    ...base,
    classificationText: base.classificationText.replace(
      '| PARTIAL | OWNER-ONLY |',
      '| PARTIAL | OWNER |',
    ),
  });
  assert.ok(mentions(failures, 'unknown class "OWNER"'), failures.join('\n'));
});

test('a misnumbered checklist line is refused', () => {
  const failures = run({
    ...base,
    classificationText: base.classificationText.replace('| G0.1 | 20 |', '| G0.1 | 21 |'),
  });
  assert.ok(mentions(failures, 'cites line 21'), failures.join('\n'));
});

test('a status that differs from the dated record is refused', () => {
  const failures = run({
    ...base,
    classificationText: base.classificationText.replace(
      '| G0.1 | 20 | Repository, worktree, branch, HEAD, staged/unstaged/untracked inputs and applicable instructions captured | PARTIAL |',
      '| G0.1 | 20 | Repository, worktree, branch, HEAD, staged/unstaged/untracked inputs and applicable instructions captured | MET |',
    ),
  });
  assert.ok(mentions(failures, 'differs from the dated record'), failures.join('\n'));
});

test('a missing step-up migration anchor is refused', () => {
  const failures = run({ ...base, migrationExists: false });
  assert.ok(mentions(failures, 'f915743738'), failures.join('\n'));
  assert.ok(mentions(failures, STEP_UP_MIGRATION), failures.join('\n'));
});

test('a de-catalogued activation operation is refused', () => {
  const failures = run({
    ...base,
    registryText: base.registryText.replaceAll('platform.tenant.subscription_activate', 'platform.tenant.deactivated'),
  });
  assert.ok(mentions(failures, 'platform.tenant.subscription_activate is catalogued'), failures.join('\n'));
});

test('a record that drops the rehearsal gate is refused', () => {
  const failures = run({
    ...base,
    recordText: (base.recordText || '').replaceAll('stack P', 'the stand-in stack'),
  });
  assert.ok(mentions(failures, 'stack P'), failures.join('\n'));
});

test('a cited path that no longer resolves is refused', () => {
  const realExists = base.pathExists;
  const failures = run({
    ...base,
    pathExists: (rel) =>
      rel === 'scripts/candidate-input-inventory.mjs' ? false : realExists(rel),
  });
  assert.ok(mentions(failures, 'scripts/candidate-input-inventory.mjs'), failures.join('\n'));
});
