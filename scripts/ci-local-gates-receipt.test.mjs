import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

// INV-VERIFY-088: the ci-local-gates PASS receipt is bound to HEAD, the tree,
// and the gate script, and fails closed. The real gates never run here: each
// fixture repository commits its own stub as scripts/ci-local-gates.sh.

const SCRIPT = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'ci-local-gates-receipt.mjs',
);
const PASS_STUB = '#!/usr/bin/env bash\necho "gate [1] ok"\necho "GATES: ALL PASS"\nexit 0\n';

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

async function fixture(t, stubBody = PASS_STUB) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'ci-local-receipt-repo-'));
  t.after(async () => {
    await rm(root, { recursive: true, force: true });
  });
  await writeFile(path.join(root, 'tracked.txt'), 'original\n');
  await mkdir(path.join(root, 'scripts'));
  const stub = path.join(root, 'scripts', 'ci-local-gates.sh');
  await writeFile(stub, stubBody, { mode: 0o755 });
  git(root, 'init', '-q');
  git(root, 'config', 'user.email', 'receipt@example.test');
  git(root, 'config', 'user.name', 'Receipt Test');
  git(root, 'add', '.');
  git(root, 'commit', '-qm', 'fixture');
  return {
    root,
    stub,
    env: { ...process.env },
    receipt: path.join(root, '.git', 'brightpath-verification', 'ci-local-gates.json'),
    log: path.join(root, '.git', 'brightpath-verification', 'ci-local-gates.log'),
  };
}

function cli(fx, command, env = fx.env) {
  return spawnSync(process.execPath, [SCRIPT, command], { cwd: fx.root, env, encoding: 'utf8' });
}

test('happy path: run records a receipt and check reports it CURRENT for HEAD', async (t) => {
  const fx = await fixture(t);
  const run = cli(fx, 'run');
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /CI_LOCAL_GATES_RECEIPT PASS head=[0-9a-f]{40} tree=[0-9a-f]{64}/);
  const check = cli(fx, 'check');
  assert.equal(check.status, 0, check.stderr);
  const head = git(fx.root, 'rev-parse', 'HEAD');
  assert.match(check.stdout, new RegExp(`^CI_LOCAL_GATES_RECEIPT CURRENT head=${head} `));
});

test('stale head: a commit after the run makes the receipt refused', async (t) => {
  const fx = await fixture(t);
  assert.equal(cli(fx, 'run').status, 0);
  await writeFile(path.join(fx.root, 'tracked.txt'), 'changed\n');
  git(fx.root, 'commit', '-qam', 'next');
  const check = cli(fx, 'check');
  assert.notEqual(check.status, 0);
  assert.match(check.stderr, /ci-local gates receipt is stale: HEAD is [0-9a-f]{40}/);
});

test('dirty tree: run refuses, leaves no receipt, and check refuses an untracked file', async (t) => {
  const fx = await fixture(t);
  await writeFile(path.join(fx.root, 'untracked.txt'), 'loose\n');
  const refused = cli(fx, 'run');
  assert.notEqual(refused.status, 0);
  assert.match(refused.stderr, /working tree is dirty/);
  await assert.rejects(readFile(fx.receipt, 'utf8'), { code: 'ENOENT' });

  await rm(path.join(fx.root, 'untracked.txt'));
  assert.equal(cli(fx, 'run').status, 0);
  await writeFile(path.join(fx.root, 'untracked.txt'), 'loose\n');
  const check = cli(fx, 'check');
  assert.notEqual(check.status, 0);
  assert.match(check.stderr, /working tree is dirty/);
});

test('failing log: non-zero exit, FAILED final line, or no PASS line writes no receipt', async (t) => {
  const failing = await fixture(t, '#!/usr/bin/env bash\necho "gate [7] broke"\necho "GATES: FAILED"\nexit 1\n');
  const exited = cli(failing, 'run');
  assert.notEqual(exited.status, 0);
  assert.match(exited.stderr, /ci-local gates exited 1/);
  await assert.rejects(readFile(failing.receipt, 'utf8'), { code: 'ENOENT' });

  await writeFile(failing.stub, '#!/usr/bin/env bash\necho "all good"\nexit 0\n', { mode: 0o755 });
  git(failing.root, 'commit', '-qam', 'gate script without a PASS line');
  const noPass = cli(failing, 'run');
  assert.notEqual(noPass.status, 0);
  assert.match(noPass.stderr, /did not end with "GATES: ALL PASS"/);
  await assert.rejects(readFile(failing.receipt, 'utf8'), { code: 'ENOENT' });
});

test('tampered receipt: an edited receipt body fails its own digest', async (t) => {
  const fx = await fixture(t);
  assert.equal(cli(fx, 'run').status, 0);
  const receipt = JSON.parse(await readFile(fx.receipt, 'utf8'));
  receipt.treeDigest = '0'.repeat(64);
  await writeFile(fx.receipt, JSON.stringify(receipt, null, 2));
  const check = cli(fx, 'check');
  assert.notEqual(check.status, 0);
  assert.match(check.stderr, /ci-local gates receipt digest does not match its contents/);
});

test('tampered log: an edited log fails the recorded log hash', async (t) => {
  const fx = await fixture(t);
  assert.equal(cli(fx, 'run').status, 0);
  await writeFile(fx.log, 'gate [1] ok\nGATES: ALL PASS\nfabricated\n');
  const check = cli(fx, 'check');
  assert.notEqual(check.status, 0);
  assert.match(check.stderr, /ci-local gates receipt log hash does not match/);
});

test('changed gate script: a committed edit to the gate script makes the receipt refused', async (t) => {
  const fx = await fixture(t);
  assert.equal(cli(fx, 'run').status, 0);
  await writeFile(fx.stub, '#!/usr/bin/env bash\necho "GATES: ALL PASS"\nexit 0\n# edited\n', { mode: 0o755 });
  git(fx.root, 'commit', '-qam', 'edit gate script');
  const check = cli(fx, 'check');
  assert.notEqual(check.status, 0);
  assert.match(check.stderr, /stale/);
});

test('no environment variable can point run or check at a stub outside the repository', async (t) => {
  // Regression for PR review: CI_LOCAL_GATES_TEST_SCRIPT + NODE_TEST_CONTEXT
  // once let a two-line stub print the PASS line and certify HEAD.
  const fx = await fixture(t, '#!/usr/bin/env bash\necho "GATES: FAILED"\nexit 1\n');
  const outside = await mkdtemp(path.join(os.tmpdir(), 'ci-local-receipt-outside-'));
  t.after(async () => rm(outside, { recursive: true, force: true }));
  const fake = path.join(outside, 'fake.sh');
  await writeFile(fake, PASS_STUB, { mode: 0o755 });
  const env = { ...fx.env, CI_LOCAL_GATES_TEST_SCRIPT: fake, NODE_TEST_CONTEXT: 'child-v8' };
  const run = cli(fx, 'run', env);
  assert.notEqual(run.status, 0);
  await assert.rejects(readFile(fx.receipt, 'utf8'), { code: 'ENOENT' });
  const check = cli(fx, 'check', env);
  assert.notEqual(check.status, 0);
});
