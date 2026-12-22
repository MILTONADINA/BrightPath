// Spec clause: INV-VERIFY-174. The committed K14 subset reconciliation outputs
// (FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json/.md) MUST equal what
// docs/product/release-profiles/k14-tools/reconcile.py derives from the inputs
// they name. The PROFILE-R2 receipt pins those outputs and states CHECK OK; on
// 2026-12-17 the committed outputs gave CHECK DRIFT (three stale input digests)
// while no gate ran the check.
//
// The real-tree test is the gate. The other tests prove, in a disposable shared
// clone that receives this working tree's files, that a changed input and a
// hand-edited output are each refused and that --check never writes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, cpSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TOOL = 'docs/product/release-profiles/k14-tools/reconcile.py';
const RP = 'docs/product/release-profiles';
const OUT_JSON = `${RP}/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json`;
const OUT_MD = `${RP}/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md`;
const SPEC = 'docs/product/PRODUCT_SPEC.md';
// Every file reconcile.py reads from the tree, plus its two outputs.
const FILES = [
  TOOL,
  `${RP}/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json`,
  `${RP}/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json`,
  `${RP}/FIRST_SCHOOL_PORTAL_V1.md`,
  'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
  SPEC,
  'docs/architecture/BLUEPRINT_RECONCILIATION.json',
  'docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md',
  // The upgraded reconcile.py runs the owner-cells verifier for the three
  // owner-settled cells; the verifier reads these from the tree in the clone.
  'scripts/owner-cells-accept.py',
  'scripts/sign-adr007-amendment-4.py',
  'docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md',
  'docs/evidence/owner-cells-packet-20261218/cells.patch',
  'docs/evidence/owner-cells-packet-20261218/refresh-register-pin.py',
  OUT_JSON,
  OUT_MD,
];
const env = { ...process.env, PYTHONDONTWRITEBYTECODE: '1', LC_ALL: 'C' };

const digest = (dir, file) => createHash('sha256').update(readFileSync(join(dir, file))).digest('hex');
const check = (dir) =>
  spawnSync('python3', ['-B', join(dir, TOOL), '--check'], { cwd: dir, env, encoding: 'utf8' });
const lastLine = (out) => out.trim().split('\n').pop();

function cloneWithWorkingFiles(t) {
  const dir = mkdtempSync(join(realpathSync(tmpdir()), 'bp-k14-reconcile-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const wt = join(dir, 'clone');
  // A shared clone keeps the git objects reconcile.py reads with `git show`.
  execFileSync('git', ['clone', '-q', '--shared', '--no-checkout', root, wt], { env });
  execFileSync('git', ['checkout', '-q', 'HEAD', '--', ...FILES], { cwd: wt, env });
  for (const file of FILES) cpSync(join(root, file), join(wt, file));
  return wt;
}

test('the committed K14 reconciliation outputs match their inputs (CHECK OK) and --check writes nothing', () => {
  // reconcile.py reads its brief with `git show 1033ef052:...`; a shallow clone lacks it
  // (ci-local-gates-preflight.sh names this need before the gates run).
  const brief = spawnSync('git', ['cat-file', '-e', '1033ef052^{commit}'], { cwd: root, env });
  assert.equal(brief.status, 0, 'commit 1033ef052 (the K14 brief) is not in this clone: fetch full history');
  const before = FILES.map((file) => digest(root, file));
  const run = check(root);
  assert.equal(run.status, 0, `reconcile.py --check: ${run.stdout}${run.stderr}\n`
    + `Regenerate with: python3 ${TOOL} (then re-pin the PROFILE-R2 receipt section 5)`);
  assert.equal(lastLine(run.stdout), 'CHECK OK');
  assert.deepEqual(FILES.map((file) => digest(root, file)), before);
});

test('an input change that the outputs do not carry is refused as CHECK DRIFT', (t) => {
  const wt = cloneWithWorkingFiles(t);
  assert.equal(lastLine(check(wt).stdout), 'CHECK OK');
  appendFileSync(join(wt, SPEC), '\n');
  const before = [digest(wt, OUT_JSON), digest(wt, OUT_MD)];
  const run = check(wt);
  assert.equal(run.status, 1);
  assert.equal(lastLine(run.stdout), 'CHECK DRIFT');
  assert.deepEqual([digest(wt, OUT_JSON), digest(wt, OUT_MD)], before, '--check must never write');
});

test('a hand-edited output is refused as CHECK DRIFT', (t) => {
  const wt = cloneWithWorkingFiles(t);
  const md = readFileSync(join(wt, OUT_MD), 'utf8');
  writeFileSync(join(wt, OUT_MD), md.replace('Approves nothing', 'Approves  nothing'));
  assert.notEqual(readFileSync(join(wt, OUT_MD), 'utf8'), md);
  const run = check(wt);
  assert.equal(run.status, 1);
  assert.equal(lastLine(run.stdout), 'CHECK DRIFT');
});
