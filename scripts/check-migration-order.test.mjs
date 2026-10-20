// INV-DATA-002 — fixtures for scripts/check-migration-order.mjs in throwaway git repos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const GATE = resolve(dirname(fileURLToPath(import.meta.url)), 'check-migration-order.mjs');

function git(cwd, ...args) {
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], {
    cwd,
    stdio: 'ignore',
  });
}

/** Repo whose `main` holds the given base migrations; HEAD is a new branch off it. */
function fixture(baseNames) {
  const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'mig-order-'));
  git(dir, 'init', '-q', '-b', 'main');
  mkdirSync(join(dir, 'supabase/migrations/tests'), { recursive: true });
  writeFileSync(join(dir, 'supabase/migrations/README.md'), 'readme\n');
  writeFileSync(join(dir, 'supabase/migrations/tests/t.sql'), 'select 1;\n');
  for (const n of baseNames) writeFileSync(join(dir, 'supabase/migrations', n), 'select 1;\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'base');
  git(dir, 'switch', '-q', '-c', 'feature/x');
  return dir;
}

function add(dir, name) {
  writeFileSync(join(dir, 'supabase/migrations', name), 'select 2;\n');
}

function run(dir) {
  const r = spawnSync('node', [GATE, '--base', 'main'], { cwd: dir, encoding: 'utf8' });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

const BASE = ['20261001000000_first.sql', '20261018020000_newest.sql'];

test('a correct addition passes', () => {
  const dir = fixture(BASE);
  add(dir, '20261019000000_later.sql');
  const r = run(dir);
  assert.equal(r.code, 0, r.out);
});

test('a duplicate version fails and names the files', () => {
  const dir = fixture(BASE);
  add(dir, '20261001000000_copy.sql');
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /20261001000000_copy\.sql/);
  assert.match(r.out, /duplicate version 20261001000000/);
});

test('an added migration older than the base newest fails', () => {
  const dir = fixture(BASE);
  add(dir, '20260906000000_old.sql');
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /20260906000000_old\.sql/);
  assert.match(r.out, /does not sort after/);
});

test('an added migration equal to the base newest version fails', () => {
  const dir = fixture(BASE);
  add(dir, '20261018020000_other.sql');
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /20261018020000_other\.sql/);
  assert.match(r.out, /duplicate version 20261018020000/);
});

test('a suffix-only rename of an existing file passes', () => {
  const dir = fixture(BASE);
  const m = join(dir, 'supabase/migrations');
  renameSync(join(m, '20261001000000_first.sql'), join(m, '20261001000000_first_renamed.sql'));
  const r = run(dir);
  assert.equal(r.code, 0, r.out);
});

test('a rename that moves an existing file to an older new version fails', () => {
  const dir = fixture(BASE);
  const m = join(dir, 'supabase/migrations');
  renameSync(join(m, '20261001000000_first.sql'), join(m, '20260906000000_first.sql'));
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /20260906000000_first\.sql/);
});

test('a rename onto a version another file holds fails', () => {
  const dir = fixture(BASE);
  const m = join(dir, 'supabase/migrations');
  renameSync(join(m, '20261001000000_first.sql'), join(m, '20261018020000_first.sql'));
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /duplicate version 20261018020000/);
});

test('a malformed name fails', () => {
  for (const bad of ['2026101900_short.sql', '20261019000000_Upper.sql', '20261019000000-dash.sql', '20261019000000_.sql']) {
    const dir = fixture(BASE);
    add(dir, bad);
    const r = run(dir);
    assert.equal(r.code, 1, `${bad}: ${r.out}`);
    assert.match(r.out, /malformed name/);
  }
});

test('an unresolvable base fails closed', () => {
  const dir = fixture(BASE);
  const r = spawnSync('node', [GATE, '--base', 'no-such-rev'], { cwd: dir, encoding: 'utf8' });
  assert.equal(r.status, 2);
});

test('the gate still runs, and fails closed, when its own path contains a space', () => {
  const dir = fixture(BASE);
  const spaced = join(mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'mig-order-')), 'sp ace');
  mkdirSync(spaced, { recursive: true });
  const copy = join(spaced, 'check-migration-order.mjs');
  copyFileSync(GATE, copy);
  const r = spawnSync('node', [copy, '--base', 'no-such-rev'], { cwd: dir, encoding: 'utf8' });
  assert.equal(r.status, 2, `${r.stdout}${r.stderr}`);
  assert.match(r.stderr, /cannot resolve base/);
});

test('no merge base between base and HEAD fails closed', () => {
  const dir = fixture(BASE);
  git(dir, 'switch', '-q', '--orphan', 'unrelated');
  writeFileSync(join(dir, 'x.txt'), 'x\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'unrelated root');
  const r = run(dir);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /no merge base/);
});

test('an empty migrations directory fails closed', () => {
  const dir = fixture([]);
  const r = run(dir);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /scanned 0 migrations/);
});

/** Like fixture(), but main gains a newer migration AFTER the branch point. */
function movedOnFixture() {
  const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'mig-order-'));
  git(dir, 'init', '-q', '-b', 'main');
  mkdirSync(join(dir, 'supabase/migrations'), { recursive: true });
  for (const n of BASE) writeFileSync(join(dir, 'supabase/migrations', n), 'select 1;\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'base');
  writeFileSync(join(dir, 'supabase/migrations/20261025000000_dev_moved_on.sql'), 'select 1;\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'dev moves on');
  git(dir, 'switch', '-q', '-c', 'feature/x', 'main~1');
  return dir;
}

test('compares against the merge base, not the base tip, when dev has moved on', () => {
  const dir = movedOnFixture();
  add(dir, '20261019000000_later.sql'); // after merge-base newest, before base-tip newest
  const pass = run(dir);
  assert.equal(pass.code, 0, pass.out);
  assert.match(pass.out, /base newest 20261018020000/);
  add(dir, '20261001000001_old.sql'); // before merge-base newest: still fails
  const fail = run(dir);
  assert.equal(fail.code, 1, fail.out);
  assert.match(fail.out, /20261001000001_old\.sql/);
});
