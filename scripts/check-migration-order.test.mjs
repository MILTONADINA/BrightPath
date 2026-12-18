// INV-DATA-005 — fixture tests for scripts/check-migration-order.mjs.
// Each test builds a throwaway git repository in a fresh temp directory, commits a
// base migration set, adds a second commit, and runs the gate in that repository.
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const GATE = join(dirname(fileURLToPath(import.meta.url)), 'check-migration-order.mjs');
const DIR = 'supabase/migrations';

// The gate and the fixture git calls must not inherit a GIT_DIR from whoever runs the tests.
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));

function git(cwd, args) {
  return execFileSync(
    'git',
    ['-c', 'user.email=t@example.invalid', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...args],
    { cwd, env: cleanEnv, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ).trim();
}

function commitMigrations(repo, names, message) {
  mkdirSync(join(repo, DIR), { recursive: true });
  for (const n of names) {
    mkdirSync(dirname(join(repo, DIR, n)), { recursive: true });
    writeFileSync(join(repo, DIR, n), `-- ${n}\n`);
  }
  git(repo, ['add', '-A', DIR]);
  git(repo, ['commit', '-q', '--allow-empty', '-m', message]);
  return git(repo, ['rev-parse', 'HEAD']);
}

// Base commit holds `base`; HEAD adds `added` on top. Returns the base sha and the repository.
function history(base, added) {
  const repo = mkdtempSync(join(tmpdir(), 'mig-order-test-'));
  git(repo, ['init', '-q']);
  const baseSha = commitMigrations(repo, base, 'base');
  commitMigrations(repo, added, 'branch');
  return { repo, baseSha };
}

function runGate(repo, base) {
  const r = spawnSync(process.execPath, [GATE, '--base', base], { cwd: repo, env: cleanEnv, encoding: 'utf8' });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

const BASE = ['20260101000000_init.sql', 'README.md', 'tests/helper.sql'];

test('a clean branch whose new migration sorts after the base passes', () => {
  const { repo, baseSha } = history(BASE, ['20260102000000_next.sql']);
  const r = runGate(repo, baseSha);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /check-migration-order: PASS/);
});

test('two migrations sharing a version prefix fail the gate', () => {
  const { repo, baseSha } = history(BASE, ['20260102000000_a.sql', '20260102000000_b.sql']);
  const r = runGate(repo, baseSha);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /duplicate version 20260102000000/);
});

for (const bad of [
  '20260102_x.sql',
  '2026010200000_x.sql',
  '20260102000000_X.sql',
  '20260102000000_x.SQL',
  '20260102000000-x.sql',
  '20260102000000_x.sql.bak',
]) {
  test(`a migration named ${bad} is malformed and fails the gate`, () => {
    const { repo, baseSha } = history(BASE, [bad]);
    const r = runGate(repo, baseSha);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /malformed name/);
  });
}

test('an unresolvable base revision fails closed with exit 2', () => {
  const { repo } = history(BASE, ['20260102000000_next.sql']);
  const r = runGate(repo, 'refs/heads/no-such-base');
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /cannot resolve base refs\/heads\/no-such-base/);
});

test('a HEAD with no migrations directory fails closed with exit 2', () => {
  const repo = mkdtempSync(join(tmpdir(), 'mig-order-test-'));
  git(repo, ['init', '-q']);
  const baseSha = commitMigrations(repo, [], 'empty');
  const r = runGate(repo, baseSha);
  assert.equal(r.status, 2, r.stdout + r.stderr);
});

test('a branch that deletes every migration the base had fails closed with exit 2', () => {
  const { repo, baseSha } = history(BASE, []);
  git(repo, ['rm', '-q', '-r', DIR]);
  git(repo, ['commit', '-q', '-m', 'delete all migrations']);
  const r = runGate(repo, baseSha);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /at HEAD has no migrations; refusing to pass/);
});

test('a merge base with no parseable migration fails closed with exit 2', () => {
  const { repo, baseSha } = history(['README.md'], ['20260102000000_next.sql']);
  const r = runGate(repo, baseSha);
  assert.equal(r.status, 2, r.stdout + r.stderr);
});

test('an added migration older than the base newest version fails the gate', () => {
  const { repo, baseSha } = history(['20260105000000_init.sql'], ['20260104000000_late.sql']);
  const r = runGate(repo, baseSha);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /does not sort after the base's newest 20260105000000/);
});

test('replacing a base migration with a differently named file at an old version fails the gate', () => {
  const { repo, baseSha } = history(['20260101000000_init.sql', '20260105000000_latest.sql'], []);
  git(repo, ['rm', '-q', `${DIR}/20260101000000_init.sql`]);
  commitMigrations(repo, ['20260101000000_replacement.sql'], 'replace init');
  const r = runGate(repo, baseSha);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(
    r.stderr,
    /20260101000000_replacement\.sql: added version 20260101000000 does not sort after the base's newest 20260105000000/,
  );
});

test('an added migration sharing the base newest version fails the gate', () => {
  const { repo, baseSha } = history(['20260105000000_init.sql'], ['20260105000000_other.sql']);
  const r = runGate(repo, baseSha);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(
    r.stderr,
    /20260105000000_other\.sql: added version 20260105000000 does not sort after the base's newest 20260105000000/,
  );
});

// Hosted checkouts are depth-1 and carry no base branch; the gate cannot find the merge base there. The CI driver
// must fetch the complete history and the base branch, and fail closed when it cannot.
const DRIVER = join(dirname(GATE), 'check-migration-order-ci.sh');

// Origin: dev sits at the first commit; the default branch (the PR head) adds one migration on top.
function prFixture() {
  const { repo, baseSha } = history(BASE, ['20260102000000_next.sql']);
  git(repo, ['branch', 'dev', baseSha]);
  return { repo, baseSha };
}

// The gate and driver are copied in so a clone can run them from its own scripts/ directory.
function withGateScripts(repo) {
  mkdirSync(join(repo, 'scripts'));
  copyFileSync(GATE, join(repo, 'scripts', 'check-migration-order.mjs'));
  copyFileSync(DRIVER, join(repo, 'scripts', 'check-migration-order-ci.sh'));
  git(repo, ['add', '-A', 'scripts']);
  git(repo, ['commit', '-q', '-m', 'gate scripts']);
  return repo;
}

// Same shape as a hosted actions/checkout: depth 1, single branch (the default branch only).
function hostedClone(origin) {
  const dir = join(mkdtempSync(join(tmpdir(), 'mig-order-hosted-')), 'checkout');
  execFileSync('git', ['clone', '-q', '--depth=1', `file://${origin}`, dir], {
    env: cleanEnv,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return dir;
}

function runDriver(cwd, extraEnv) {
  const r = spawnSync('bash', [DRIVER], { cwd, env: { ...cleanEnv, ...extraEnv }, encoding: 'utf8' });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

test('a hosted depth-1 checkout without the base branch fails closed (the reported failure)', () => {
  const { repo } = prFixture();
  const r = spawnSync(process.execPath, [GATE], { cwd: hostedClone(repo), env: cleanEnv, encoding: 'utf8' });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /cannot resolve base origin\/dev or dev/);
});

test('hosted CI driver fetches the complete history and prints origin/dev as the base', () => {
  const { repo } = prFixture();
  withGateScripts(repo);
  const clone = hostedClone(repo);
  const r = runDriver(clone, { GITHUB_ACTIONS: 'true' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(r.stdout, 'origin/dev\n');
  const g = runGate(clone, 'origin/dev');
  assert.equal(g.status, 0, g.stdout + g.stderr);
  assert.match(g.stdout, /check-migration-order: PASS/);
});

test('hosted CI driver prints the exact PR base sha after the depth-1 base fetch', () => {
  const { repo, baseSha } = prFixture();
  withGateScripts(repo);
  const clone = hostedClone(repo);
  git(clone, ['fetch', '-q', '--depth=1', 'origin', baseSha]); // the workflow's existing base-sha step
  const r = runDriver(clone, { GITHUB_ACTIONS: 'true', GRAPH_PROOF_BASE_SHA: baseSha });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(r.stdout, `${baseSha}\n`);
  const g = runGate(clone, baseSha);
  assert.equal(g.status, 0, g.stdout + g.stderr);
  assert.match(g.stdout, /check-migration-order: PASS/);
});

test('hosted CI driver fails closed when the complete history cannot be fetched', () => {
  const { repo } = prFixture();
  withGateScripts(repo);
  const clone = hostedClone(repo);
  git(clone, ['remote', 'set-url', 'origin', 'file:///no/such/remote']);
  const r = runDriver(clone, { GITHUB_ACTIONS: 'true' });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /cannot fetch the complete history/);
});

test('outside GitHub Actions the driver prints no base and the gate uses its own default', () => {
  const { repo } = prFixture();
  withGateScripts(repo);
  const r = runDriver(repo, {});
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(r.stdout, '');
  const g = spawnSync(process.execPath, [GATE], { cwd: repo, env: cleanEnv, encoding: 'utf8' });
  assert.equal(g.status, 0, g.stdout + g.stderr);
  assert.match(g.stdout, /check-migration-order: PASS/);
});
