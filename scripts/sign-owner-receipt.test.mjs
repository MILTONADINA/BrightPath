// Exercises scripts/sign-owner-receipt.py without ever producing a signature:
// every pinned digest against the tree, `list` and `show` end to end for every
// item, and every refusal that precedes key inspection (mode not offered,
// missing --allowed-signers, stale PROFILE-R2 pins, wrong digest, dirty tree,
// existing receipt, existing branch, no TTY). No terminal is ever given, so no
// key, signing configuration or ssh-keygen is touched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = 'scripts/sign-owner-receipt.py';
const A4 = 'scripts/sign-adr007-amendment-4.py';
const env = { ...process.env, PYTHONDONTWRITEBYTECODE: '1', LC_ALL: 'C' };
const ITEMS = ['A3', 'PROFILE-R2', 'OWNER-DECISIONS', 'ADR012-O1-O6'];

function run(cwd, args) {
  return spawnSync('python3', [join(cwd, SCRIPT), ...args], { cwd, env, encoding: 'utf8', input: '' });
}

function pins() {
  const code = `import importlib.util,json
spec=importlib.util.spec_from_file_location('s','${SCRIPT}')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
print(json.dumps({k:{'pins':v['pins'],'modes':{n:{'phrase':s['phrase'],'path':s['path'],'kind':s['kind']} for n,s in v['modes'].items()}} for k,v in m.ITEMS.items()}))`;
  return JSON.parse(execFileSync('python3', ['-c', code], { cwd: root, env, encoding: 'utf8' }));
}

test('every pinned digest equals the file in this tree; items and modes are the reviewed set', () => {
  const items = pins();
  assert.deepEqual(Object.keys(items), ITEMS);
  for (const [key, item] of Object.entries(items)) {
    for (const [path, digest] of Object.entries(item.pins)) {
      const actual = createHash('sha256').update(readFileSync(join(root, path))).digest('hex');
      assert.equal(actual, digest, `${key} ${path}`);
    }
  }
  assert.deepEqual(Object.keys(items.A3.modes), ['REJECT']);
  assert.deepEqual(Object.keys(items['PROFILE-R2'].modes), ['ACCEPT', 'REJECT']);
  assert.deepEqual(Object.keys(items['OWNER-DECISIONS'].modes), ['ACCEPT']);
  assert.deepEqual(Object.keys(items['ADR012-O1-O6'].modes), ['ACCEPT']);
  for (const item of Object.values(items)) {
    for (const mode of Object.values(item.modes)) assert.match(mode.phrase, /^[A-Z0-9 .-]+$/);
  }
});

test('list and show run end to end for every item and change nothing', () => {
  const before = execFileSync('git', ['status', '--porcelain=v1'], { cwd: root, encoding: 'utf8' });
  const list = run(root, ['list']);
  assert.equal(list.status, 0, list.stderr);
  for (const key of ITEMS) assert.match(list.stdout, new RegExp(`^${key}: `, 'm'));
  for (const key of ITEMS) {
    const out = run(root, [key, 'show']);
    assert.equal(out.status, 0, out.stderr);
    assert.match(out.stdout, /sha256 [0-9a-f]{64}\n/);
    assert.match(out.stdout, /^Signable now: (yes|NO, the receipt is stale:)/m);
    assert.match(out.stdout, /SHOW COMPLETE: nothing changed/);
  }
  const after = execFileSync('git', ['status', '--porcelain=v1'], { cwd: root, encoding: 'utf8' });
  assert.equal(after, before);
});

test('refusals before any key is read: mode not offered, no --allowed-signers, stale PROFILE-R2', () => {
  const accept = run(root, ['A3', 'ACCEPT', '--allowed-signers', '/nonexistent']);
  assert.equal(accept.status, 2);
  assert.match(accept.stderr, /REFUSING: ACCEPT is not offered for A3/);
  const bad = run(root, ['A3', 'sign']);
  assert.equal(bad.status, 2);
  const noSigners = run(root, ['ADR012-O1-O6', 'ACCEPT']);
  assert.match(noSigners.stderr, /REFUSING: signing requires --allowed-signers/);
  const show = run(root, ['PROFILE-R2', 'show']);
  const sign = run(root, ['PROFILE-R2', 'ACCEPT', '--allowed-signers', '/nonexistent']);
  assert.equal(sign.status, 2);
  if (/Signable now: NO/.test(show.stdout)) assert.match(sign.stderr, /REFUSING: PROFILE-R2 is stale/);
});

test('refusals in a private clone: wrong digest, dirty tree, existing receipt or branch, no TTY', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bp-sign-owner-clone-'));
  const wt = join(dir, 'clone');
  execFileSync('git', ['clone', '-q', '--shared', '--no-checkout', root, wt], { env });
  const git = (...a) => execFileSync('git', a, { cwd: wt, env, encoding: 'utf8' });
  const commit = (msg) =>
    git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false',
      'commit', '-q', '--allow-empty', '-m', msg);
  git('checkout', '-q', '--detach', execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim());
  for (const file of [SCRIPT, A4]) cpSync(join(root, file), join(wt, file));
  git('add', '-A');
  commit('test copy of the working scripts');
  const args = ['ADR012-O1-O6', 'ACCEPT', '--allowed-signers', '/nonexistent'];

  const noTty = run(wt, args);
  assert.equal(noTty.status, 2);
  assert.match(noTty.stderr, /REFUSING: signing requires the owner's interactive Terminal/);

  writeFileSync(join(wt, 'untracked.txt'), 'x');
  assert.match(run(wt, args).stderr, /REFUSING: tree\/index must be entirely clean/);
  git('clean', '-qf');

  git('branch', 'owner/signature-receipts');
  assert.match(run(wt, args).stderr, /REFUSING: local branch owner\/signature-receipts already exists/);
  git('branch', '-D', '-q', 'owner/signature-receipts');

  writeFileSync(join(wt, 'docs/product/owner-decisions/ADR012_O1_O6_RECEIPT.md'), 'x');
  git('add', '-A');
  commit('existing receipt');
  assert.match(run(wt, args).stderr, /REFUSING: a receipt already exists/);

  writeFileSync(join(wt, 'docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md'), 'changed\n');
  for (const mode of [['ADR012-O1-O6', 'show'], args]) {
    const wrong = run(wt, mode);
    assert.equal(wrong.status, 2);
    assert.match(wrong.stderr, /REFUSING: .* bytes differ from the reviewed digest/);
    assert.doesNotMatch(wrong.stdout, /SHOW COMPLETE/);
  }
});
