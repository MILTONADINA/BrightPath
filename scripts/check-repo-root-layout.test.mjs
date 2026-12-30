// INV-VERIFY-158: exercise the CLI against a real isolated Git index.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const checker = fileURLToPath(new URL('./check-repo-root-layout.mjs', import.meta.url));
const header =
  '## Reviewed root entries\n\n| Root entry | Reader | Verdict | Destination |\n| --- | --- | --- | --- |\n';
const row = (name, verdict = 'KEEP') => `| \`${name}\` | fixture reader | ${verdict} | — |\n`;

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'brightpath-root-layout-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args) => {
    const result = spawnSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, GIT_INDEX_FILE: join(root, '.git/index') },
    });
    assert.equal(result.status, 0, result.stderr);
  };
  git('init', '-q');
  const write = (path, content = '') => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  };
  const review = (rows = row('docs') + row('README.md')) =>
    write('docs/architecture/REPO_LAYOUT.md', header + rows);
  review();
  write('README.md', 'fixture\n');
  git('add', '--', 'README.md', 'docs');
  const run = () =>
    spawnSync(process.execPath, [checker, '--root', root], {
      encoding: 'utf8',
      env: { ...process.env, GIT_INDEX_FILE: join(root, '.git/index') },
    });
  return { root, git, write, review, run };
}

function rejected(result, message) {
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, message);
}

test('admits reviewed files and directories, ignores untracked scratch', (t) => {
  const f = fixture(t);
  f.write('scratch.txt');
  const result = f.run();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /2 tracked entries, all reviewed KEEP/);
  f.write(
    'docs/architecture/REPO_LAYOUT.md',
    (header + row('docs') + row('README.md')).replaceAll(' | ', '   |   ').replaceAll('\n', '\r\n')
  );
  assert.equal(f.run().status, 0);
});

test('staging a stray root file fails; removing it from the index restores PASS (mutation)', (t) => {
  const f = fixture(t);
  f.write('stray-root-file.txt');
  f.git('add', '--', 'stray-root-file.txt');
  const red = f.run();
  rejected(red, /unreviewed tracked root entry: "stray-root-file.txt"/);
  console.log(`EXPECTED MUTATION REJECTION: ${red.stderr.trim()}; exit=${red.status}`);
  f.git('rm', '--cached', '--', 'stray-root-file.txt');
  assert.equal(f.run().status, 0);
});

test('a new directory is rejected, while files inside an approved directory remain allowed', (t) => {
  const f = fixture(t);
  f.write('docs/new.md');
  f.git('add', '--', 'docs/new.md');
  assert.equal(f.run().status, 0);
  f.write('unreviewed/new.md');
  f.git('add', '--', 'unreviewed/new.md');
  rejected(f.run(), /unreviewed tracked root entry: "unreviewed"/);
});

test('a REMOVE or MOVE inventory row never grants authority', (t) => {
  const f = fixture(t);
  for (const verdict of ['REMOVE', 'MOVE']) {
    f.review(row('docs') + row('README.md', verdict));
    rejected(f.run(), /unreviewed tracked root entry: "README.md"/);
  }
});

test('a reviewed KEEP row with a reader admits a new entry', (t) => {
  const f = fixture(t);
  f.write('new-tool.json', '{}\n');
  f.git('add', '--', 'new-tool.json');
  rejected(f.run(), /unreviewed tracked root entry/);
  f.review(row('docs') + row('README.md') + row('new-tool.json'));
  assert.equal(f.run().status, 0);
});

test('missing, empty, duplicate and malformed inventories fail closed', (t) => {
  const f = fixture(t);
  f.write('docs/architecture/REPO_LAYOUT.md', 'no table');
  rejected(f.run(), /missing reviewed root entries table/);
  f.review('');
  rejected(f.run(), /empty reviewed root entries table/);
  f.review(row('docs') + row('docs'));
  rejected(f.run(), /duplicate reviewed root entry/);
  f.review(row('docs').replace('KEEP', 'allow'));
  rejected(f.run(), /malformed reviewed root entry/);
  rmSync(join(f.root, 'docs/architecture/REPO_LAYOUT.md'));
  rejected(f.run(), /ENOENT/);
});

test('empty Git inventories and stale KEEP entries fail closed', (t) => {
  const f = fixture(t);
  f.review(row('docs') + row('README.md') + row('missing.txt'));
  rejected(f.run(), /stale KEEP entry: missing.txt/);
  f.git('add', '--', 'docs');
  f.git('rm', '--cached', '-r', '--', 'README.md', 'docs');
  rejected(f.run(), /empty tracked file inventory/);
});

test('path-component tricks, an empty KEEP set and unknown CLI flags fail closed', (t) => {
  const f = fixture(t);
  f.review(row('../outside'));
  rejected(f.run(), /single path components/);
  f.review(row('docs', 'REMOVE'));
  rejected(f.run(), /empty KEEP allowlist/);
  const result = spawnSync(process.execPath, [checker, '--allow-everything'], { encoding: 'utf8' });
  rejected(result, /usage:/);
});
