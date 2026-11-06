// INV-DATA-005 — fixture tests for scripts/check-migration-order.mjs.
// Each test builds a throwaway git repository in a fresh temp directory, commits a
// base migration set, adds a second commit, and runs the gate in that repository.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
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
