/**
 * PREFLIGHT G0.1 / G0.4: the candidate input inventory is content-addressed and
 * separates existing worktree changes from the change under review.
 *
 * Real git repositories are built in a fresh mkdtemp directory; nothing here
 * mocks the module under test.
 */
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { buildInventory } from './candidate-input-inventory.mjs';

const git = (cwd, ...args) =>
  execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
const put = (root, rel, text) => {
  const full = join(root, rel);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, text);
};
const sha = (text) => createHash('sha256').update(text).digest('hex');

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'bp-inventory-'));
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'config', 'user.email', 't@example.invalid');
  git(root, 'config', 'user.name', 't');
  git(root, 'config', 'commit.gpgsign', 'false');
  put(root, 'AGENTS.md', 'root rules\n');
  put(root, 'backend/AGENTS.md', 'backend rules\n');
  put(root, 'apps/x/CLAUDE.md', 'claude rules\n');
  put(root, '.cursorrules', 'cursor rules\n');
  put(root, 'src/a.ts', 'a\n');
  put(root, 'src/b.ts', 'b\n');
  put(
    root,
    'docs/product/receipts/R.md',
    '# R\n\nStatus: DRAFT NOT SIGNED\n',
  );
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'base');
  return root;
}

test('captures HEAD, tree, branch and the index hash', () => {
  const root = fixture();
  const inv = buildInventory({ root });
  assert.equal(inv.head, git(root, 'rev-parse', 'HEAD'));
  assert.equal(inv.tree, git(root, 'rev-parse', 'HEAD^{tree}'));
  assert.equal(inv.branch, 'main');
  assert.equal(inv.worktree.clean, true);
  assert.equal(
    inv.index_sha256,
    sha(execFileSync('git', ['ls-files', '-s'], { cwd: root, encoding: 'utf8' })),
  );
});

test('hashes every nested AGENTS.md, CLAUDE.md and .cursorrules', () => {
  const root = fixture();
  const inv = buildInventory({ root });
  const byPath = Object.fromEntries(
    inv.instructions.map((i) => [i.path, i.sha256]),
  );
  assert.deepEqual(Object.keys(byPath).sort(), [
    '.cursorrules',
    'AGENTS.md',
    'apps/x/CLAUDE.md',
    'backend/AGENTS.md',
  ]);
  assert.equal(byPath['backend/AGENTS.md'], sha('backend rules\n'));
});

test('an instruction edit changes the inventory digest', () => {
  const root = fixture();
  const before = buildInventory({ root });
  put(root, 'backend/AGENTS.md', 'backend rules, loosened\n');
  const after = buildInventory({ root });
  assert.notEqual(before.inventory_sha256, after.inventory_sha256);
  assert.deepEqual(after.worktree.unstaged, ['backend/AGENTS.md']);
});

test('the digest is deterministic for an unchanged tree', () => {
  const root = fixture();
  assert.equal(
    buildInventory({ root }).inventory_sha256,
    buildInventory({ root }).inventory_sha256,
  );
});

test('staged, unstaged and untracked inputs are listed separately', () => {
  const root = fixture();
  put(root, 'src/a.ts', 'a2\n');
  put(root, 'src/b.ts', 'b2\n');
  git(root, 'add', 'src/b.ts');
  put(root, 'src/new.ts', 'n\n');
  const { worktree } = buildInventory({ root });
  assert.equal(worktree.clean, false);
  assert.deepEqual(worktree.unstaged, ['src/a.ts']);
  assert.deepEqual(worktree.staged, ['src/b.ts']);
  assert.deepEqual(worktree.untracked, ['src/new.ts']);
});

test('existing worktree changes are kept apart from the change since base', () => {
  const root = fixture();
  const base = git(root, 'rev-parse', 'HEAD');
  put(root, 'src/a.ts', 'committed change\n');
  git(root, 'commit', '-q', '-am', 'this change');
  put(root, 'src/b.ts', 'engineer scratch\n');
  const inv = buildInventory({ root, base });
  assert.deepEqual(inv.change_since_base.paths, ['M\tsrc/a.ts']);
  assert.deepEqual(inv.worktree.unstaged, ['src/b.ts']);
  assert.equal(inv.change_since_base.base, base);
});

test('receipts are bound by exact-byte hash and their Status line', () => {
  const root = fixture();
  const inv = buildInventory({ root });
  assert.deepEqual(inv.receipts, [
    {
      path: 'docs/product/receipts/R.md',
      state: 'present',
      tracked: true,
      sha256: sha('# R\n\nStatus: DRAFT NOT SIGNED\n'),
      status: 'Status: DRAFT NOT SIGNED',
    },
  ]);
});

test('a missing base ref fails closed', () => {
  const root = fixture();
  assert.throws(() => buildInventory({ root, base: 'no-such-ref' }));
});

test('same name list with different tracked-modified content gives a different digest', () => {
  const root = fixture();
  put(root, 'src/a.ts', 'first edit\n');
  const before = buildInventory({ root });
  put(root, 'src/a.ts', 'second edit\n');
  const after = buildInventory({ root });
  assert.deepEqual(before.worktree.unstaged, after.worktree.unstaged);
  assert.notEqual(before.inventory_sha256, after.inventory_sha256);
});

test('same name list with different untracked content gives a different digest', () => {
  const root = fixture();
  put(root, 'src/new.ts', 'one\n');
  const before = buildInventory({ root });
  put(root, 'src/new.ts', 'two\n');
  const after = buildInventory({ root });
  assert.deepEqual(before.worktree.untracked, after.worktree.untracked);
  assert.notEqual(before.inventory_sha256, after.inventory_sha256);
});

test('staged content is bound as well as the worktree copy', () => {
  const root = fixture();
  put(root, 'src/a.ts', 'staged one\n');
  git(root, 'add', 'src/a.ts');
  const before = buildInventory({ root });
  put(root, 'src/a.ts', 'staged two\n');
  git(root, 'add', 'src/a.ts');
  const after = buildInventory({ root });
  assert.deepEqual(before.worktree.staged, after.worktree.staged);
  assert.notEqual(before.inventory_sha256, after.inventory_sha256);
});

test('a deleted tracked input is an explicit missing entry, not skipped', () => {
  const root = fixture();
  rmSync(join(root, 'src/b.ts'));
  const { worktree } = buildInventory({ root });
  assert.deepEqual(worktree.unstaged, ['src/b.ts']);
  assert.deepEqual(worktree.content, [
    { path: 'src/b.ts', state: 'missing', sha256: null },
  ]);
});

test('an untracked receipt is listed with its status line', () => {
  const root = fixture();
  put(root, 'docs/product/receipts/NEW.md', '# N\n\nStatus: SIGNED\n');
  const { receipts } = buildInventory({ root });
  const added = receipts.find((r) => r.path === 'docs/product/receipts/NEW.md');
  assert.deepEqual(added, {
    path: 'docs/product/receipts/NEW.md',
    state: 'present',
    tracked: false,
    sha256: sha('# N\n\nStatus: SIGNED\n'),
    status: 'Status: SIGNED',
  });
});
