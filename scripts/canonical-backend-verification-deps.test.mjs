// The canonical run must own an empty dependency tree, install it from the
// exact lockfile, and never share a writable node_modules volume with focused
// developer tests or another canonical run.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { computeDependencyFingerprint } from './canonical-backend-verification.mjs';

const SCRIPT = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'canonical-backend-verification.mjs',
);
const COVERAGE_WRAPPER = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'backend',
  'scripts',
  'test-with-coverage.js',
);

const FAKE_DOCKER = `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2);
if (args[0] === 'info') process.exit(0);
if (args[0] !== 'run') process.exit(91);
fs.writeFileSync(process.env.FAKE_DOCKER_ARGS, JSON.stringify(args));
const profileMount = args.find((arg) => arg.includes('dst=/app/.env'));
if (profileMount) {
  const source = profileMount.split(',').find((part) => part.startsWith('src=')).slice(4);
  fs.copyFileSync(source, process.env.FAKE_DOCKER_PROFILE);
}
console.log('Test Suites: 2 passed, 2 total');
console.log('Tests:       3 passed, 3 total');
console.log('All files | 99.03 | 82.08 | 99.15 | 99.32');
process.exit(0);
`;

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

async function fixture(t, { lockfile = '{"lockfileVersion":3,"packages":{}}\n' } = {}) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'brightpath-backend-deps-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, 'backend'), { recursive: true });
  await mkdir(path.join(root, 'bin'), { recursive: true });
  await writeFile(path.join(root, 'backend', 'package.json'), '{"name":"fixture"}\n');
  if (lockfile !== null) {
    await writeFile(path.join(root, 'backend', 'package-lock.json'), lockfile);
  }
  await writeFile(path.join(root, '.gitignore'), 'backend/.env\n');
  await writeFile(path.join(root, 'bin', 'docker'), FAKE_DOCKER, { mode: 0o755 });
  git(root, 'init', '-q');
  git(root, 'config', 'user.email', 'verification@example.test');
  git(root, 'config', 'user.name', 'Verification Test');
  git(root, 'add', '.');
  git(root, 'commit', '-qm', 'fixture');

  // Captured OUTSIDE the repository: a fake-docker artefact written inside it
  // would become tracked state and invalidate the very receipt under test.
  const capture = await mkdtemp(path.join(os.tmpdir(), 'brightpath-backend-deps-capture-'));
  t.after(() => rm(capture, { recursive: true, force: true }));
  const argsPath = path.join(capture, 'docker-args.json');
  const profilePath = path.join(capture, 'captured-profile.env');
  const env = {
    ...process.env,
    PATH: `${path.join(root, 'bin')}:${process.env.PATH}`,
    FAKE_DOCKER_ARGS: argsPath,
    FAKE_DOCKER_PROFILE: profilePath,
    SUPABASE_URL: 'https://host-live-must-not-enter.example',
    SUPABASE_SERVICE_ROLE_KEY: 'host-live-key-must-not-enter',
  };
  const receipt = path.join(root, '.git', 'brightpath-verification', 'backend.json');
  return { root, env, argsPath, profilePath, receipt };
}

function run(fx) {
  return spawnSync(process.execPath, [SCRIPT, 'run'], { cwd: fx.root, env: fx.env, encoding: 'utf8' });
}

function check(fx) {
  return spawnSync(process.execPath, [SCRIPT, 'check'], { cwd: fx.root, env: fx.env, encoding: 'utf8' });
}

function expectedFingerprint(root, { lockfile = '{"lockfileVersion":3,"packages":{}}\n' } = {}) {
  const hash = createHash('sha256');
  hash.update(Buffer.from('package.json\0'));
  hash.update(Buffer.from('{"name":"fixture"}\n'));
  hash.update(Buffer.from('\0'));
  hash.update(Buffer.from('package-lock.json\0'));
  hash.update(lockfile === null ? Buffer.from('ABSENT') : Buffer.from(lockfile));
  hash.update(Buffer.from('\0'));
  return hash.digest('hex');
}

test('the canonical coverage command collects integration specs', async () => {
  const wrapper = await readFile(COVERAGE_WRAPPER, 'utf8');
  assert.doesNotMatch(wrapper, /testPathIgnorePatterns=.*integration/);
});

test('the canonical run installs from the lockfile into a fresh anonymous volume', async (t) => {
  const fx = await fixture(t);
  assert.equal(run(fx).status, 0);
  const args = JSON.parse(await readFile(fx.argsPath, 'utf8'));

  assert.ok(args.includes('type=volume,dst=/app/node_modules'));
  const command = args[args.length - 1];
  assert.equal(args[args.length - 2], '-c');
  assert.match(command, /npm ci --workspaces=false --include-workspace-root=false/);
  assert.doesNotMatch(command, /brightpath-deps-fingerprint|if \[ ! -f/);
  assert.ok(
    command.indexOf('npm ci') < command.indexOf('npm run test:cov'),
    'the install must precede the suite',
  );
  assert.ok(
    command.indexOf('npx prisma generate') < command.indexOf('npm run test:cov'),
    'Prisma generation must be an explicit canonical pre-step',
  );
  assert.equal(
    command.match(/npx prisma generate/g)?.length,
    1,
    'the canonical command must own exactly one explicit generation step',
  );
  assert.match(command, /^set -eu/, 'a failed install must abort before any test runs');
  assert.ok(
    args.includes(`BP_DEPS_FINGERPRINT=${expectedFingerprint(fx.root)}`),
    'the container must be told which dependency tree the checkout declares',
  );
});

test('the canonical run never mounts the shared writable dependency volume', async (t) => {
  const fx = await fixture(t);
  assert.equal(run(fx).status, 0);
  const args = JSON.parse(await readFile(fx.argsPath, 'utf8'));
  assert.equal(args.some((arg) => /src=bp_nm(?:,|$)/.test(arg)), false);
  assert.equal(
    args.filter((arg) => arg === 'type=volume,dst=/app/node_modules').length,
    1,
  );
});

test('the receipt records the fingerprint of the declared dependency tree', async (t) => {
  const fx = await fixture(t);
  assert.equal(run(fx).status, 0);
  const receipt = JSON.parse(await readFile(fx.receipt, 'utf8'));
  assert.equal(receipt.dependencies.fingerprint, expectedFingerprint(fx.root));
  assert.deepEqual(receipt.dependencies.inputs, ['package.json', 'package-lock.json']);
  assert.equal(check(fx).status, 0, check(fx).stderr);
});

test('a receipt written before the dependency binding existed is rejected', async (t) => {
  const fx = await fixture(t);
  assert.equal(run(fx).status, 0);
  const receipt = JSON.parse(await readFile(fx.receipt, 'utf8'));
  delete receipt.dependencies;
  await writeFile(fx.receipt, `${JSON.stringify(receipt, null, 2)}\n`);
  const result = check(fx);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /records no dependency fingerprint/);
});

test('a receipt whose dependency fingerprint does not match the tree is rejected', async (t) => {
  const fx = await fixture(t);
  assert.equal(run(fx).status, 0);
  const receipt = JSON.parse(await readFile(fx.receipt, 'utf8'));
  receipt.dependencies.fingerprint = 'f'.repeat(64);
  await writeFile(fx.receipt, `${JSON.stringify(receipt, null, 2)}\n`);
  const result = check(fx);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /backend dependencies changed/);
});

test('a lockfile change changes the fingerprint the container is given', async (t) => {
  const fx = await fixture(t);
  assert.equal(run(fx).status, 0);
  const before = JSON.parse(await readFile(fx.argsPath, 'utf8')).find((arg) =>
    arg.startsWith('BP_DEPS_FINGERPRINT='),
  );

  const bumped = '{"lockfileVersion":3,"packages":{"node_modules/axios":{"version":"1.19.0"}}}\n';
  await writeFile(path.join(fx.root, 'backend', 'package-lock.json'), bumped);
  git(fx.root, 'add', '.');
  git(fx.root, 'commit', '-qm', 'bump axios');
  assert.equal(run(fx).status, 0);
  const after = JSON.parse(await readFile(fx.argsPath, 'utf8')).find((arg) =>
    arg.startsWith('BP_DEPS_FINGERPRINT='),
  );

  assert.notEqual(before, after);
  assert.equal(after, `BP_DEPS_FINGERPRINT=${expectedFingerprint(fx.root, { lockfile: bumped })}`);
});

test('an absent lockfile is a distinct recorded state, not "same as before"', async (t) => {
  const fx = await fixture(t, { lockfile: null });
  assert.equal(run(fx).status, 0);
  const receipt = JSON.parse(await readFile(fx.receipt, 'utf8'));
  assert.equal(receipt.dependencies.fingerprint, expectedFingerprint(fx.root, { lockfile: null }));
  assert.notEqual(receipt.dependencies.fingerprint, expectedFingerprint(fx.root, { lockfile: '' }));
});

test('the fingerprint is computed from the repository, not the process cwd', async (t) => {
  const fx = await fixture(t);
  assert.equal(computeDependencyFingerprint(fx.root), expectedFingerprint(fx.root));
});

test('the install rewrite admits no application environment', async (t) => {
  const fx = await fixture(t);
  assert.equal(run(fx).status, 0);
  const args = JSON.parse(await readFile(fx.argsPath, 'utf8'));
  assert.equal(args.includes('--env-file'), false);
  assert.equal(args.includes('env'), true);
  assert.equal(args.includes('-i'), true);
  assert.equal(args.some((arg) => /^SUPABASE_/.test(arg)), false);
  assert.equal(args.some((arg) => /^NODE_ENV=/.test(arg)), false);
  assert.doesNotMatch(args.join('\n'), /host-live-key|host-live-must-not-enter/);
  assert.equal(await readFile(fx.profilePath, 'utf8'), '');
});
