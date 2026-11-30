import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { existsSync, rmSync, writeFileSync } from 'node:fs';

import { captureRepositoryState } from './canonical-backend-verification.mjs';

import {
  createRoundNodes,
  validatePersistedArtifacts,
} from './loop-graph/nodes.mjs';
import { createNodeExecutor } from './loop-graph/run.mjs';

const SCRIPT = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'canonical-backend-verification.mjs',
);

const FAKE_DOCKER = `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2);
if (args[0] === 'info') process.exit(Number(process.env.FAKE_DOCKER_INFO_EXIT || 0));
if (args[0] !== 'run') process.exit(91);
fs.writeFileSync(process.env.FAKE_DOCKER_ARGS, JSON.stringify(args));
const profileMount = args.find((arg) => arg.includes('dst=/app/.env'));
if (profileMount) {
  const source = profileMount.split(',').find((part) => part.startsWith('src=')).slice(4);
  fs.copyFileSync(source, process.env.FAKE_DOCKER_PROFILE);
}
if (process.env.FAKE_DOCKER_MUTATE) {
  fs.appendFileSync(process.env.FAKE_DOCKER_MUTATE, '\\nchanged during verification\\n');
}
const mode = process.env.FAKE_DOCKER_MODE || 'green';
if (mode === 'exit-failure') {
  console.error('docker test process failed');
  process.exit(37);
}
if (mode === 'failed-summary') {
  console.log('Test Suites: 1 failed, 1 passed, 2 total');
  console.log('Tests:       1 failed, 2 passed, 3 total');
} else if (mode === 'skipped-summary') {
  console.log('Test Suites: 1 skipped, 1 passed, 2 total');
  console.log('Tests:       1 skipped, 2 passed, 3 total');
} else if (mode === 'inconsistent-summary') {
  console.log('Test Suites: 2 passed, 3 total');
  console.log('Tests:       3 passed, 4 total');
} else if (mode !== 'missing-summary') {
  console.log('Test Suites: 2 passed, 2 total');
  console.log('Tests:       3 passed, 3 total');
}
if (mode === 'low-coverage') {
  console.log('All files | 98.99 | 79.99 | 98.99 | 98.99');
} else {
  console.log('All files | 99.03 | 82.08 | 99.15 | 99.32');
}
process.exit(0);
`;

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'brightpath-backend-proof-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, 'backend'), { recursive: true });
  await mkdir(path.join(root, 'bin'), { recursive: true });
  await writeFile(path.join(root, 'backend', 'package.json'), '{"name":"fixture"}\n');
  await writeFile(path.join(root, 'tracked.txt'), 'original\n');
  await writeFile(path.join(root, '.gitignore'), 'backend/.env\n');
  await writeFile(
    path.join(root, 'backend', '.env'),
    'SUPABASE_URL=https://live-must-not-enter.example\nLIVE_SENTINEL=forbidden\n',
  );
  await writeFile(path.join(root, 'bin', 'docker'), FAKE_DOCKER, { mode: 0o755 });
  git(root, 'init', '-q');
  git(root, 'config', 'user.email', 'verification@example.test');
  git(root, 'config', 'user.name', 'Verification Test');
  git(root, 'add', '.');
  git(root, 'commit', '-qm', 'fixture');

  const argsPath = path.join(root, 'docker-args.json');
  const profilePath = path.join(root, 'captured-profile.env');
  const env = {
    ...process.env,
    PATH: `${path.join(root, 'bin')}:${process.env.PATH}`,
    FAKE_DOCKER_ARGS: argsPath,
    FAKE_DOCKER_PROFILE: profilePath,
    SUPABASE_URL: 'https://host-live-must-not-enter.example',
    SUPABASE_SERVICE_ROLE_KEY: 'host-live-key-must-not-enter',
  };
  const receipt = path.join(
    root,
    '.git',
    'brightpath-verification',
    'backend.json',
  );
  return { root, env, argsPath, profilePath, receipt };
}

function runProof(fx, mode = 'green', extraEnv = {}, extraArgs = []) {
  return spawnSync(process.execPath, [SCRIPT, 'run', ...extraArgs], {
    cwd: fx.root,
    env: { ...fx.env, FAKE_DOCKER_MODE: mode, ...extraEnv },
    encoding: 'utf8',
  });
}

function checkProof(fx) {
  return spawnSync(process.execPath, [SCRIPT, 'check'], {
    cwd: fx.root,
    env: fx.env,
    encoding: 'utf8',
  });
}

test('canonical run owns a non-live environment and writes a current receipt', async (t) => {
  const fx = await fixture(t);
  const result = runProof(fx);

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const dockerArgs = JSON.parse(await readFile(fx.argsPath, 'utf8'));
  assert.equal(dockerArgs.includes('--env-file'), false);
  assert.equal(dockerArgs.includes('env'), true);
  assert.equal(dockerArgs.includes('-i'), true);
  assert.match(dockerArgs.join('\n'), /dst=\/app\/\.env/);
  assert.doesNotMatch(dockerArgs.join('\n'), /host-live-key|host-live-must-not-enter/);

  const profile = await readFile(fx.profilePath, 'utf8');
  assert.equal(profile, '');
  assert.doesNotMatch(profile, /LIVE_SENTINEL|live-must-not-enter/);
  assert.equal(dockerArgs.some((arg) => /^NODE_ENV=/.test(arg)), false);
  assert.equal(dockerArgs.some((arg) => /^SUPABASE_/.test(arg)), false);

  const receipt = JSON.parse(await readFile(fx.receipt, 'utf8'));
  assert.equal(receipt.result, 'PASS');
  assert.equal(receipt.profile, 'backend-clean-no-app-env-v1');
  assert.equal(receipt.head, git(fx.root, 'rev-parse', 'HEAD'));
  assert.equal(receipt.testSuites.failed, 0);
  assert.equal(receipt.tests.failed, 0);
  assert.deepEqual(receipt.coverage, {
    statements: 99.03,
    branches: 82.08,
    functions: 99.15,
    lines: 99.32,
  });

  const check = checkProof(fx);
  assert.equal(check.status, 0, check.stderr || check.stdout);
  assert.match(check.stdout, /CANONICAL_BACKEND_RECEIPT CURRENT/);
});

test('state capture retries when an enumerated backend input disappears', async (t) => {
  const fx = await fixture(t);
  const transient = path.join(fx.root, 'backend', 'transient-helper.ts');
  await writeFile(transient, 'export const transient = true;\n');
  let removed = false;

  const state = captureRepositoryState(fx.root, {
    hooks: {
      beforeReadUntrackedPath: ({ absolutePath }) => {
        if (!removed && absolutePath === transient) {
          removed = true;
          rmSync(transient);
        }
      },
    },
  });

  assert.equal(removed, true);
  assert.match(state.trackedState, /^[a-f0-9]{64}$/);
});

test('state capture fails explicitly when backend inputs never stabilize', async (t) => {
  const fx = await fixture(t);
  const oscillating = path.join(fx.root, 'backend', 'oscillating-helper.ts');
  writeFileSync(oscillating, 'export const version = 1;\n');

  assert.throws(
    () => captureRepositoryState(fx.root, {
      hooks: {
        beforeConfirmUntrackedPaths: () => {
          if (existsSync(oscillating)) rmSync(oscillating);
          else writeFileSync(oscillating, 'export const version = 2;\n');
        },
      },
    }),
    /backend source changed during 3 state-capture attempts/,
  );
});

test('failed or structurally incomplete runs remove an older receipt', async (t) => {
  for (const mode of [
    'exit-failure',
    'missing-summary',
    'failed-summary',
    'skipped-summary',
    'inconsistent-summary',
    'low-coverage',
  ]) {
    await t.test(mode, async (t) => {
      const fx = await fixture(t);
      assert.equal(runProof(fx).status, 0);
      const failed = runProof(fx, mode);
      assert.notEqual(failed.status, 0);
      await assert.rejects(readFile(fx.receipt), { code: 'ENOENT' });
    });
  }

  await t.test('docker-info-failure removes the old receipt and log', async (t) => {
    const fx = await fixture(t);
    assert.equal(runProof(fx).status, 0);
    const logPath = fx.receipt.replace(/\.json$/, '.log');
    await readFile(logPath);

    const failed = runProof(fx, 'green', { FAKE_DOCKER_INFO_EXIT: '19' });
    assert.notEqual(failed.status, 0);
    await assert.rejects(readFile(fx.receipt), { code: 'ENOENT' });
    await assert.rejects(readFile(logPath), { code: 'ENOENT' });
  });
});

test('tracked state changes during a green run make it noncanonical', async (t) => {
  const fx = await fixture(t);
  const result = runProof(fx, 'green', {
    FAKE_DOCKER_MUTATE: path.join(fx.root, 'tracked.txt'),
  });

  assert.notEqual(result.status, 0);
  assert.match(`${result.stdout}\n${result.stderr}`, /tracked state changed/i);
  await assert.rejects(readFile(fx.receipt), { code: 'ENOENT' });
});

test('receipt rejects later tracked, staged, and HEAD changes but ignores untracked files', async (t) => {
  await t.test('unstaged tracked content', async (t) => {
    const fx = await fixture(t);
    assert.equal(runProof(fx).status, 0);
    await writeFile(path.join(fx.root, 'tracked.txt'), 'after proof\n');
    assert.notEqual(checkProof(fx).status, 0);
  });

  await t.test('staged tracked content', async (t) => {
    const fx = await fixture(t);
    assert.equal(runProof(fx).status, 0);
    await writeFile(path.join(fx.root, 'tracked.txt'), 'staged after proof\n');
    git(fx.root, 'add', 'tracked.txt');
    assert.notEqual(checkProof(fx).status, 0);
  });

  await t.test('new HEAD even with identical content', async (t) => {
    const fx = await fixture(t);
    assert.equal(runProof(fx).status, 0);
    git(fx.root, 'commit', '--allow-empty', '-qm', 'new head');
    assert.notEqual(checkProof(fx).status, 0);
  });

  await t.test('untracked file', async (t) => {
    const fx = await fixture(t);
    assert.equal(runProof(fx).status, 0);
    await writeFile(path.join(fx.root, 'untracked.txt'), 'does not affect backend proof\n');
    assert.equal(checkProof(fx).status, 0);
  });

  await t.test('non-ignored untracked backend input', async (t) => {
    const fx = await fixture(t);
    assert.equal(runProof(fx).status, 0);
    await writeFile(
      path.join(fx.root, 'backend', 'untracked-helper.ts'),
      'export const changedInput = true;\n',
    );
    assert.notEqual(checkProof(fx).status, 0);
  });
});

test('loop graph invalidates a persisted successful backend gate when its receipt is stale', async (t) => {
  const fx = await fixture(t);
  const nodes = createRoundNodes({
    repoRoot: fx.root,
    roundNumber: 1,
    scopes: ['backend'],
  });
  const backendGate = nodes.find((node) => node.id === 'gate:backend');
  assert.ok(backendGate.receiptPath);
  const relativeReceipt = path.relative(fx.root, backendGate.receiptPath);
  assert.equal(
    runProof(fx, 'green', {}, ['--receipt', relativeReceipt]).status,
    0,
  );
  const states = Object.fromEntries(
    nodes.map((node) => [node.id, { status: 'PENDING' }]),
  );
  states['gate:backend'].status = 'SUCCEEDED';
  assert.deepEqual(await validatePersistedArtifacts(nodes, states), []);

  await writeFile(path.join(fx.root, 'tracked.txt'), 'changed after gate\n');
  const invalid = await validatePersistedArtifacts(nodes, states);
  assert.equal(invalid.length, 1);
  assert.equal(invalid[0].nodeId, 'gate:backend');
  assert.match(invalid[0].error, /stale|tracked state changed/i);
});

test('report execution rechecks the receipt after its dependency check', async (t) => {
  const fx = await fixture(t);
  const nodes = createRoundNodes({
    repoRoot: fx.root,
    roundNumber: 1,
    scopes: ['backend'],
  });
  const backendGate = nodes.find((node) => node.id === 'gate:backend');
  assert.equal(
    runProof(fx, 'green', {}, [
      '--receipt',
      path.relative(fx.root, backendGate.receiptPath),
    ]).status,
    0,
  );
  const states = Object.fromEntries(
    nodes.map((node) => [node.id, { status: 'PENDING' }]),
  );
  states['gate:backend'].status = 'SUCCEEDED';
  states['gate:backend-receipt-current'].status = 'SUCCEEDED';

  // Simulate a writer racing in after the dependency check returned green but
  // before the report node itself starts.
  await writeFile(path.join(fx.root, 'tracked.txt'), 'changed before report\n');
  const report = nodes.find((node) => node.id === 'report');
  const reportPath = path.join(fx.root, '.loop-graph', 'round-1', 'report.md');
  const executor = createNodeExecutor({ round: {}, nodes, reportPath });
  const handle = await executor(report, {
    attempt: 1,
    states,
    abortSignal: new AbortController().signal,
  });
  const completion = await handle.completion;

  assert.notEqual(completion.error, null);
  assert.match(completion.error, /stale|tracked state changed/i);
});

test('receipt records the mutation allowlist hash and scores (scorecard A5), null when none are recorded', async (t) => {
  const none = await fixture(t);
  assert.equal(runProof(none).status, 0);
  assert.equal(JSON.parse(await readFile(none.receipt, 'utf8')).mutation, null);

  const fx = await fixture(t);
  await writeFile(
    path.join(fx.root, 'backend', '.mutation-score-baseline.json'),
    JSON.stringify({
      stryker: '10.1.1',
      allowlistSha256: 'abc123',
      files: { 'src/a.ts': { killed: 4, score: 80 }, 'src/b.ts': { killed: 1, score: 50 } },
    }),
  );
  const result = runProof(fx);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const receipt = JSON.parse(await readFile(fx.receipt, 'utf8'));
  assert.deepEqual(receipt.mutation, {
    allowlistSha256: 'abc123',
    stryker: '10.1.1',
    scores: { 'src/a.ts': 80, 'src/b.ts': 50 },
  });
  assert.equal(checkProof(fx).status, 0);

  receipt.mutation.scores['src/b.ts'] = 99;
  await writeFile(fx.receipt, JSON.stringify(receipt));
  const tampered = checkProof(fx);
  assert.notEqual(tampered.status, 0);
  assert.match(tampered.stderr, /mutation record does not match the baseline/);
});
