// Spec clause: INV-AUTHZ-323. The owner-cells packet
// (docs/evidence/owner-cells-packet-20261218) changes exactly the three
// owner-only register cells, only in the files its rebind needs, and its apply
// script changes nothing unless the owner's receipt reads ACCEPTED BY THE OWNER.
// Nothing here signs: the refusal runs in a throwaway clone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PACKET = 'docs/evidence/owner-cells-packet-20261218';
const PATCH = readFileSync(join(root, PACKET, 'cells.patch'), 'utf8');
const REGISTER = 'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv';
const RECEIPT = 'docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md';
const SETTLED = [
  ['BP-INVITATION-ISSUE-001', 'BP_GLOBAL_AC_005'],
  ['BP-ACADEMIC-LEVEL-001', 'BP_GLOBAL_AC_005'],
  ['BP-ACADEMIC-LEVEL-001', 'BP_GLOBAL_AC_006'],
];
const FILES = [
  'backend/src/common/full-platform-coverage-register.ts',
  'backend/src/identity/identity-FR-005-FR-008.spec.ts',
  'backend/src/identity/identity-feature-21-fr-008-applicability.repo-contract.test.ts',
  'backend/src/identity/identity-requirement-gate.ts',
  'backend/src/locale-policy/feature-24-fr-008-applicability.repo-contract.test.ts',
  'backend/src/locale-policy/locale-policy-operations.catalogue.ts',
  'backend/src/locale-policy/locale-policy.FR-008.spec.ts',
  'backend/src/release-authority/first-school-journey-cells.inv-authz-191.spec.ts',
  'backend/src/release-authority/manifest-admission-class.inv-authz-190.spec.ts',
  'backend/src/release-authority/runtime-operation-admission.helper.spec.ts',
  'backend/src/release-authority/staging-boot-policy.loader.spec.ts',
  'docs/product/BLUEPRINT_RECONCILIATION_TASKS.json',
  REGISTER,
  'docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md',
  'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json',
  'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md',
  'docs/product/release-profiles/k14-tools/reconcile.py',
  'features/feature-21-identity-relationships.md',
  'features/feature-24-locale-policy.md',
  'scripts/sign-owner-receipt.py',
];

function filesOf(patch) {
  return [...patch.matchAll(/^diff --git a\/(\S+) b\/(\S+)$/gm)].map((m) => {
    assert.equal(m[1], m[2], 'no rename or copy');
    return m[1];
  });
}

function registerHunk(patch) {
  const start = patch.indexOf(`diff --git a/${REGISTER} b/${REGISTER}`);
  assert.notEqual(start, -1, 'the patch changes the register');
  const next = patch.indexOf('\ndiff --git ', start + 1);
  const body = patch.slice(start, next === -1 ? undefined : next).split('\n');
  return {
    removed: body.filter((l) => l.startsWith('-') && !l.startsWith('---')).map((l) => l.slice(1)),
    added: body.filter((l) => l.startsWith('+') && !l.startsWith('+++')).map((l) => l.slice(1)),
  };
}

test('the patch touches exactly the files the cells and their rebind need', () => {
  // Never the owner receipt: only the owner's signing ceremony writes it.
  assert.deepEqual(filesOf(PATCH).sort(), [...FILES].sort());
});

test('the register changes in exactly the three owner cells, PENDING to APPLIES', () => {
  const header = readFileSync(join(root, REGISTER), 'utf8').split('\n')[0].split(',');
  const { removed, added } = registerHunk(PATCH);
  assert.equal(removed.length, 2);
  assert.equal(added.length, 2);
  const changed = [];
  removed.forEach((line, i) => {
    const before = line.split(',');
    const after = added[i].split(',');
    assert.equal(after.length, before.length);
    assert.equal(after[3], before[3]);
    // Cell columns are the trailing ones; the id column has no comma.
    const offset = before.length - header.length;
    before.forEach((value, j) => {
      if (value === after[j]) return;
      changed.push([before[3], header[j - offset], value, after[j]]);
    });
  });
  assert.deepEqual(
    changed.sort(),
    SETTLED.map(([row, col]) => [row, col, 'PENDING', 'APPLIES']).sort(),
  );
  // The register holds the PENDING lines until the patch is applied, and the
  // APPLIES lines only under the owner's accepted receipt.
  const register = readFileSync(join(root, REGISTER), 'utf8').split('\n');
  const applied = added.every((line) => register.includes(line));
  assert.equal(applied ? true : removed.every((line) => register.includes(line)), true);
  if (applied) {
    const status = readFileSync(join(root, RECEIPT), 'utf8').split('\n').find((l) => l.startsWith('Status: '));
    assert.match(status, /^Status: ACCEPTED BY THE OWNER /);
  }
});

test('the apply script refuses and changes nothing while the receipt is not accepted', (t) => {
  const dir = mkdtempSync(join(realpathSync(tmpdir()), 'bp-owner-cells-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const clone = join(dir, 'clone');
  execFileSync('git', ['clone', '-q', '--shared', '--no-checkout', root, clone]);
  execFileSync('git', ['checkout', '-q', execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim()], { cwd: clone });
  // The refusal state, whatever the receipt reads in this tree: the unsigned draft.
  const text = readFileSync(join(clone, RECEIPT), 'utf8').replace(/^Status: .*$/m, 'Status: DRAFT — NOT ACCEPTED, NOT SIGNED.');
  writeFileSync(join(clone, RECEIPT), text);
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false',
    'commit', '-q', '--allow-empty', '-am', 'test: draft receipt'], { cwd: clone });
  const digest = () => createHash('sha256').update(readFileSync(join(clone, REGISTER))).digest('hex');
  const before = digest();
  const run = spawnSync('bash', [join(clone, PACKET, 'apply-after-owner-decision.sh')], { cwd: clone, encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.match(run.stdout, /STOP: docs\/product\/receipts\/OWNER-CELLS-FIRST-SCHOOL-20261218\.draft\.md is not accepted by the owner/);
  assert.equal(digest(), before);
  assert.equal(execFileSync('git', ['status', '--porcelain=v1'], { cwd: clone, encoding: 'utf8' }), '');
});
