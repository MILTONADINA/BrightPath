// Spec clauses: INV-AUTHZ-110 and INV-VERIFY-050. Real signatures use throwaway keys only.
// Exercises scripts/sign-adr007-amendment-4.py:
// its pure functions, `show` end to end, and every SIGN refusal that
// precedes key inspection (missing --allowed-signers, wrong amendment digest,
// dirty tree, existing receipt, unrelated branch, no TTY). Only isolated
// signing fixtures receive a terminal or inspect a throwaway key.
import { mkdtempSync } from './test-temp-root.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chicagoBranch, receiptBranchCases, signingFixture } from './owner-signing-fixture.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = 'scripts/sign-adr007-amendment-4.py';
const AMENDMENT = 'docs/architecture/ADR/ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.md';
const HELPER = 'backend/src/release-authority/release-control-acceptance.helper.ts';
const env = { ...process.env, PYTHONDONTWRITEBYTECODE: '1', LC_ALL: 'C' };
const RECEIPT_PATHS = [
  'backend/release-control-acceptance/ADR-007-AMENDMENT-4.receipt',
  'backend/release-control-acceptance/ADR-007-AMENDMENT-4.receipt.sig',
];

test('signed receipt uses the dated feature namespace, never the current owner branch', () => {
  const s = signingFixture();
  s.git('switch', '-c', 'owner/legacy-receipts');
  const out = s.sign(SCRIPT, ['SIGN'], 'ACCEPT ADR-007 AMENDMENT 4');
  s.signedCommit(out, chicagoBranch(), RECEIPT_PATHS);
  assert.equal(s.git('rev-parse', 'owner/legacy-receipts'), s.base);
});

receiptBranchCases(SCRIPT, ['SIGN'], 'ACCEPT ADR-007 AMENDMENT 4', RECEIPT_PATHS);

function py(code) {
  return execFileSync('python3', ['-c', code], { cwd: root, env, encoding: 'utf8' });
}
const load = `import importlib.util,sys
spec=importlib.util.spec_from_file_location('s','${SCRIPT}')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
`;

function run(cwd, args, input = '') {
  return spawnSync('python3', [join(cwd, SCRIPT), ...args], { cwd, env, encoding: 'utf8', input });
}

/** A throwaway repository holding only the script and the amendment (no receipt-commit ancestry). */
function sandbox({ amendmentBytes } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'bp-sign-a4-'));
  const git = (...a) => execFileSync('git', a, { cwd: dir, env, encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Sandbox');
  git('config', 'user.email', 'sandbox@example.invalid');
  git('config', 'commit.gpgsign', 'false');
  mkdirSync(join(dir, 'scripts'), { recursive: true });
  mkdirSync(join(dir, dirname(AMENDMENT)), { recursive: true });
  cpSync(join(root, SCRIPT), join(dir, SCRIPT));
  writeFileSync(join(dir, AMENDMENT), amendmentBytes ?? readFileSync(join(root, AMENDMENT)));
  git('add', '-A');
  git('commit', '-q', '-m', 'sandbox');
  return { dir, git };
}

test('pure functions: pinned digest, receipt bytes and paths match the backend helper', () => {
  const out = JSON.parse(
    py(`${load}import json,hashlib
print(json.dumps({'digest':m.AMENDMENT_SHA256,'receipt':m.RECEIPT,'sig':m.SIGNATURE,
'ns':m.NAMESPACE,'fp':m.OWNER_FINGERPRINT,'bytes':m.receipt_bytes().decode()}))`)
  );
  const actual = createHash('sha256')
    .update(readFileSync(join(root, AMENDMENT)))
    .digest('hex');
  assert.equal(out.digest, actual);
  assert.equal(out.sig, `${out.receipt}.sig`);
  assert.equal(out.receipt, 'backend/release-control-acceptance/ADR-007-AMENDMENT-4.receipt');
  const helper = readFileSync(join(root, HELPER), 'utf8');
  for (const value of [out.digest, out.ns, out.fp]) assert.ok(helper.includes(value), value);
  assert.ok(helper.includes("'release-control-acceptance',\n  'ADR-007-AMENDMENT-4.receipt'"));
  assert.equal(
    out.bytes,
    'brightpath.release-control-amendment-receipt.v1\n' +
      `amendment: ${AMENDMENT}\nsha256: ${out.digest}\n` +
      'decision: CTO-RELEASE-CONTROL-PROPOSAL-001\n' +
      `signer: owner ${out.fp}\n`
  );
});

test('argument parsing: only show and SIGN; SIGN needs --allowed-signers', () => {
  const s = sandbox();
  const bad = run(s.dir, ['sign']);
  assert.equal(bad.status, 2);
  const noSigners = run(s.dir, ['SIGN']);
  assert.equal(noSigners.status, 2);
  assert.match(noSigners.stderr, /REFUSING: SIGN requires --allowed-signers/);
});

test('show runs end to end, prints path and digest, changes nothing', () => {
  const before = execFileSync('git', ['status', '--porcelain=v1'], { cwd: root, encoding: 'utf8' });
  const out = run(root, ['show']);
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, new RegExp(`Amendment file: ${AMENDMENT}`));
  assert.match(out.stdout, /Amendment sha256: [0-9a-f]{64}\n/);
  assert.match(out.stdout, /SHOW COMPLETE: nothing changed/);
  const after = execFileSync('git', ['status', '--porcelain=v1'], { cwd: root, encoding: 'utf8' });
  assert.equal(after, before);
});

test('SIGN refusals before any key is read (sandbox repository, no terminal)', () => {
  // The sandbox lacks the TRUST-R2/TRUST-R4 commits: every mode refuses there.
  const s = sandbox();
  const ancestry = run(s.dir, ['SIGN', '--allowed-signers', '/nonexistent']);
  assert.equal(ancestry.status, 2);
  assert.match(ancestry.stderr, /REFUSING: git merge-base/);
});

test('SIGN refusals in this repository: wrong digest, dirty tree, existing receipt or branch, no TTY', () => {
  // A private clone: its own refs, so the owner's branch name is never created
  // in this repository's shared ref store, and the result does not depend on
  // whether the owner has already signed (a receipt at HEAD is removed first).
  const dir = mkdtempSync(join(tmpdir(), 'bp-sign-a4-clone-'));
  const wt = join(dir, 'clone');
  execFileSync('git', ['clone', '-q', '--shared', root, wt], { env });
  const git = (...a) => execFileSync('git', a, { cwd: wt, env, encoding: 'utf8' });
  const commit = (msg) =>
    git(
      '-c',
      'user.name=t',
      '-c',
      'user.email=t@example.invalid',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-q',
      '--allow-empty',
      '-m',
      msg
    );
  // The script and amendment under test are the working copies.
  cpSync(join(root, SCRIPT), join(wt, SCRIPT));
  cpSync(join(root, AMENDMENT), join(wt, AMENDMENT));
  git('rm', '-q', '-r', '--ignore-unmatch', 'backend/release-control-acceptance');
  git('add', '-A');
  commit('test copy without a receipt');
  const args = ['SIGN', '--allowed-signers', '/nonexistent'];

  const noTty = run(wt, args);
  assert.equal(noTty.status, 2);
  assert.match(noTty.stderr, /REFUSING: SIGN requires the owner's interactive Terminal/);

  writeFileSync(join(wt, 'untracked.txt'), 'x');
  const dirty = run(wt, args);
  assert.match(dirty.stderr, /REFUSING: tree\/index must be entirely clean/);
  unlinkSync(join(wt, 'untracked.txt'));

  const dated = chicagoBranch();
  const unrelated = git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid',
    'commit-tree', 'HEAD^{tree}', '-m', 'unrelated fixture history').trim();
  git('branch', dated, unrelated);
  const branch = run(wt, args);
  assert.match(branch.stderr, /REFUSING: local branch feature\/owner-signature-receipts-\d{8} exists and is not an ancestor of HEAD/);
  git('branch', '-D', '-q', dated);

  mkdirSync(join(wt, 'backend/release-control-acceptance'), { recursive: true });
  writeFileSync(join(wt, 'backend/release-control-acceptance/ADR-007-AMENDMENT-4.receipt'), 'x');
  git('add', '-A');
  commit('existing receipt');
  const existing = run(wt, args);
  assert.match(existing.stderr, /REFUSING: a receipt already exists/);

  writeFileSync(join(wt, AMENDMENT), 'changed amendment\n');
  for (const mode of [['show'], args]) {
    const wrong = run(wt, mode);
    assert.equal(wrong.status, 2);
    assert.match(wrong.stderr, /REFUSING: amendment bytes differ from the reviewed digest/);
    assert.doesNotMatch(wrong.stdout, /SHOW COMPLETE/);
  }
});
