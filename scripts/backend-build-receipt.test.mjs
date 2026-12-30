import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import test from 'node:test';

const script = new URL('./retain-backend-build-receipt.mjs', import.meta.url);
const sha256 = (bytes) => `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
const git = (root, ...args) =>
  execFileSync(
    'git',
    ['-C', root, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', ...args],
    { encoding: 'utf8' }
  ).trim();
const catalogueText = '{"operations":[]}\n';

function fixture({ distCatalogueSha }) {
  const root = mkdtempSync(join(tmpdir(), 'bp-build-receipt-'));
  git(root, 'init');
  mkdirSync(join(root, 'backend'), { recursive: true });
  writeFileSync(join(root, '.gitignore'), '/backend/dist/\n');
  writeFileSync(join(root, 'backend/operation-catalogue.json'), catalogueText);
  git(root, 'add', '.');
  git(root, 'commit', '-m', 'fixture');
  mkdirSync(join(root, 'backend/dist'), { recursive: true });
  writeFileSync(join(root, 'backend/dist/main.js'), 'exports.live = true;\n');
  writeFileSync(
    join(root, 'backend/dist/operation-catalogue.build.json'),
    JSON.stringify({
      catalogue_digest: `sha256:${'a'.repeat(64)}`,
      catalogue_sha256: distCatalogueSha,
      catalogue_count: 3,
      built_route_count: 2,
    })
  );
  return root;
}

test('refuses a dist whose catalogue is not the catalogue committed at HEAD and retains nothing', () => {
  const root = fixture({ distCatalogueSha: sha256('stale catalogue') });
  assert.throws(
    () => execFileSync(process.execPath, [script.pathname, root], { stdio: 'pipe' }),
    /stale build output/
  );
  assert.equal(existsSync(join(root, '.git/backend-build-receipt')), false);
});

test('retains exact build bytes and commit-bound digests under the git directory', () => {
  const root = fixture({ distCatalogueSha: sha256(catalogueText) });
  execFileSync(process.execPath, [script.pathname, root]);
  const receipt = JSON.parse(readFileSync(join(root, '.git/backend-build-receipt/receipt.json')));
  assert.equal(
    receipt.commit,
    execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  );
  assert.equal(receipt.head_catalogue_sha256, sha256(catalogueText));
  assert.equal(receipt.catalogue_count, 3);
  assert.equal(receipt.built_route_count, 2);
  assert.match(receipt.artifact_digest, /^sha256:[a-f0-9]{64}$/);
  assert.match(receipt.catalogue_sha256, /^sha256:[a-f0-9]{64}$/);
  assert.equal(
    receipt.catalogue_sha256,
    sha256(readFileSync(join(root, 'backend/dist/operation-catalogue.build.json')))
  );
  assert.equal(receipt.artifact_digest, sha256(JSON.stringify(receipt.files)));
  assert.equal(
    receipt.files.find((file) => file.path === 'main.js').digest,
    sha256('exports.live = true;\n')
  );
  assert.equal(receipt.catalogue_digest, `sha256:${'a'.repeat(64)}`);
  assert.equal(
    readFileSync(join(root, '.git/backend-build-receipt/dist/main.js'), 'utf8'),
    'exports.live = true;\n'
  );
  writeFileSync(join(root, 'backend/dist/main.js'), 'changed');
  assert.equal(
    readFileSync(join(root, '.git/backend-build-receipt/dist/main.js'), 'utf8'),
    'exports.live = true;\n'
  );
});

test('strict retention accepts clean inputs and binds their tree, index and tracked diff', () => {
  const root = fixture({ distCatalogueSha: sha256(catalogueText) });
  const output = execFileSync(process.execPath, [script.pathname, root, '--require-clean'], {
    encoding: 'utf8',
  });
  const receipt = JSON.parse(readFileSync(join(root, '.git/backend-build-receipt/receipt.json')));
  assert.match(output, /PASS: retained backend build receipt/);
  assert.equal(receipt.acceptance_mode, 'require-clean');
  assert.equal(receipt.input_clean, true);
  assert.equal(receipt.tree, git(root, 'rev-parse', 'HEAD^{tree}'));
  assert.equal(
    receipt.index_digest,
    sha256(execFileSync('git', ['-C', root, 'ls-files', '-s', '-z']))
  );
  assert.equal(receipt.tracked_diff_digest, sha256(''));
  assert.equal(receipt.input_status_digest, sha256(''));
  assert.equal(receipt.artifact_digest, sha256(JSON.stringify(receipt.files)));
  assert.equal(
    receipt.files.find((file) => file.path === 'main.js').digest,
    sha256('exports.live = true;\n')
  );
});

for (const dirty of ['unstaged', 'staged', 'untracked', 'staged then restored in worktree']) {
  test(`strict retention refuses ${dirty} inputs without a successful receipt`, () => {
    const root = fixture({ distCatalogueSha: sha256(catalogueText) });
    const path = join(
      root,
      dirty === 'untracked' ? 'backend/extra.ts' : 'backend/operation-catalogue.json'
    );
    writeFileSync(path, `${catalogueText}\n`);
    if (dirty.startsWith('staged')) git(root, 'add', 'backend/operation-catalogue.json');
    if (dirty === 'staged then restored in worktree') writeFileSync(path, catalogueText);
    const result = spawnSync(process.execPath, [script.pathname, root, '--require-clean'], {
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /dirty build inputs/);
    assert.doesNotMatch(result.stdout, /PASS: retained/);
    assert.equal(existsSync(join(root, '.git/backend-build-receipt')), false);
  });
}

test('strict retention still refuses stale catalogue output and retains nothing', () => {
  const root = fixture({ distCatalogueSha: sha256('stale catalogue') });
  const result = spawnSync(process.execPath, [script.pathname, root, '--require-clean'], {
    encoding: 'utf8',
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /stale build output/);
  assert.doesNotMatch(result.stdout, /PASS: retained/);
  assert.equal(existsSync(join(root, '.git/backend-build-receipt')), false);
});

test('engineering retention labels dirty inputs without claiming clean-commit provenance', () => {
  const root = fixture({ distCatalogueSha: sha256(catalogueText) });
  writeFileSync(join(root, 'backend/extra.ts'), 'export const extra = true;\n');
  execFileSync(process.execPath, [script.pathname, root]);
  const receipt = JSON.parse(readFileSync(join(root, '.git/backend-build-receipt/receipt.json')));
  assert.equal(receipt.acceptance_mode, 'engineering');
  assert.equal(receipt.input_clean, false);
  assert.notEqual(receipt.input_status_digest, sha256(''));
  assert.equal(receipt.tracked_diff_digest, sha256(''));
  assert.match(receipt.status, /confers no release approval/);
});

test('refuses to overwrite an existing retained receipt', () => {
  const root = fixture({ distCatalogueSha: sha256(catalogueText) });
  execFileSync(process.execPath, [script.pathname, root, '--require-clean']);
  const path = join(root, '.git/backend-build-receipt/receipt.json');
  const before = readFileSync(path);
  const result = spawnSync(process.execPath, [script.pathname, root, '--require-clean'], {
    encoding: 'utf8',
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /receipt already exists/);
  assert.doesNotMatch(result.stdout, /PASS: retained/);
  assert.deepEqual(readFileSync(path), before);
});

test('unknown acceptance options fail closed without retaining anything', () => {
  const root = fixture({ distCatalogueSha: sha256(catalogueText) });
  const result = spawnSync(process.execPath, [script.pathname, root, '--require-clen'], {
    encoding: 'utf8',
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /usage:/);
  assert.equal(existsSync(join(root, '.git/backend-build-receipt')), false);
});

function copyProbe(root, action) {
  const hook = join(root, '.git/copy-probe.cjs');
  writeFileSync(
    hook,
    `const fs = require('node:fs');
const { join } = require('node:path');
const copy = fs.cpSync;
fs.cpSync = (source, target, options) => {
  const root = ${JSON.stringify(root)};
  fs.writeFileSync(join(root, '.git/copy-probe-ran'), 'yes');
  ${action}
  return copy(source, target, options);
};
require('node:module').syncBuiltinESMExports();
`
  );
  const result = spawnSync(
    process.execPath,
    ['--require', hook, script.pathname, root, '--require-clean'],
    { encoding: 'utf8' }
  );
  assert.equal(readFileSync(join(root, '.git/copy-probe-ran'), 'utf8'), 'yes');
  return result;
}

function assertUnpublished(root, result, error) {
  assert.equal(result.status, 1, result.stdout || result.stderr);
  assert.match(result.stderr, error);
  assert.doesNotMatch(result.stdout, /PASS: retained/);
  assert.equal(existsSync(join(root, '.git/backend-build-receipt')), false);
  const entries = readdirSync(join(root, '.git'));
  assert.ok(entries.length >= 3, 'absence scan must cover the initialized git directory');
  assert.ok(entries.includes('HEAD') && entries.includes('objects') && entries.includes('refs'));
  assert.deepEqual(
    entries.filter((name) => name.startsWith('backend-build-receipt')),
    []
  );
}

test('publication rejects an artifact changed between inventory and copying', () => {
  const root = fixture({ distCatalogueSha: sha256(catalogueText) });
  const result = copyProbe(
    root,
    "fs.writeFileSync(join(source, 'main.js'), 'changed before copy');"
  );
  assertUnpublished(root, result, /copied artifact inventory differs/);
});

test('publication rechecks tracked source after copying and leaves no success receipt', () => {
  const root = fixture({ distCatalogueSha: sha256(catalogueText) });
  const result = copyProbe(
    root,
    "fs.writeFileSync(join(root, 'backend/operation-catalogue.json'), 'changed before copy');"
  );
  assertUnpublished(root, result, /build inputs changed during retention/);
});

test('publication exposes no target until copying and validation finish', () => {
  const root = fixture({ distCatalogueSha: sha256(catalogueText) });
  const result = copyProbe(
    root,
    `if (fs.existsSync(join(root, '.git/backend-build-receipt'))) {
    throw new Error('published before copying');
  }`
  );
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /PASS: retained backend build receipt/);
  assert.equal(existsSync(join(root, '.git/backend-build-receipt/receipt.json')), true);
});

test('publication cleans staging after a copy failure without a success receipt', () => {
  const root = fixture({ distCatalogueSha: sha256(catalogueText) });
  const result = copyProbe(root, "throw new Error('injected copy failure');");
  assertUnpublished(root, result, /injected copy failure/);
});

const check = (root, ...args) =>
  spawnSync(process.execPath, [script.pathname, root, '--check', ...args], { encoding: 'utf8' });

test('check validates current retained bytes without requiring live dist bytes', () => {
  const root = fixture({ distCatalogueSha: sha256(catalogueText) });
  execFileSync(process.execPath, [script.pathname, root, '--require-clean']);
  const path = join(root, '.git/backend-build-receipt/receipt.json');
  const before = readFileSync(path);
  writeFileSync(join(root, 'backend/dist/main.js'), 'live dist changed');
  const result = check(root, '--require-clean');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /PASS: retained backend build receipt CURRENT/);
  assert.deepEqual(readFileSync(path), before);
});

test('check rejects an older HEAD even when the committed catalogue is unchanged', () => {
  const root = fixture({ distCatalogueSha: sha256(catalogueText) });
  execFileSync(process.execPath, [script.pathname, root, '--require-clean']);
  const path = join(root, '.git/backend-build-receipt/receipt.json');
  const before = readFileSync(path);
  const oldTree = git(root, 'rev-parse', 'HEAD^{tree}');
  git(root, 'commit', '--allow-empty', '-m', 'new HEAD, same tree and catalogue');
  assert.equal(git(root, 'rev-parse', 'HEAD^{tree}'), oldTree);
  assert.equal(git(root, 'show', 'HEAD:backend/operation-catalogue.json'), catalogueText.trim());
  const result = check(root, '--require-clean');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /stale retained receipt: HEAD/);
  assert.doesNotMatch(result.stderr, /usage:/);
  assert.doesNotMatch(result.stdout, /PASS:/);
  assert.deepEqual(readFileSync(path), before);
});

for (const change of ['tracked source', 'index', 'untracked input', 'tree']) {
  test(`check rejects changed ${change} without accepting retained evidence`, () => {
    const root = fixture({ distCatalogueSha: sha256(catalogueText) });
    execFileSync(process.execPath, [script.pathname, root, '--require-clean']);
    if (change === 'tree') {
      const path = join(root, '.git/backend-build-receipt/receipt.json');
      const receipt = JSON.parse(readFileSync(path));
      receipt.tree = '0'.repeat(40);
      writeFileSync(path, JSON.stringify(receipt));
    } else {
      writeFileSync(
        join(
          root,
          change === 'untracked input' ? 'backend/extra.ts' : 'backend/operation-catalogue.json'
        ),
        'changed input'
      );
      if (change === 'index') git(root, 'add', '.');
    }
    const result = check(root);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /stale retained receipt:/);
    assert.doesNotMatch(result.stdout, /PASS:/);
  });
}

for (const change of [
  'artifact bytes',
  'extra artifact',
  'inventory digest',
  'catalogue metadata',
]) {
  test(`check rejects retained ${change} corruption`, () => {
    const root = fixture({ distCatalogueSha: sha256(catalogueText) });
    execFileSync(process.execPath, [script.pathname, root, '--require-clean']);
    const target = join(root, '.git/backend-build-receipt');
    if (change === 'artifact bytes' || change === 'extra artifact') {
      writeFileSync(
        join(target, 'dist', change === 'extra artifact' ? 'extra.js' : 'main.js'),
        'bad'
      );
    } else {
      const path = join(target, 'receipt.json');
      const receipt = JSON.parse(readFileSync(path));
      if (change === 'inventory digest') receipt.artifact_digest = sha256('bad');
      else receipt.catalogue_count += 1;
      writeFileSync(path, JSON.stringify(receipt));
    }
    const result = check(root, '--require-clean');
    assert.equal(result.status, 1);
    assert.match(result.stderr, /invalid retained receipt:/);
    assert.doesNotMatch(result.stdout, /PASS:/);
  });
}

test('strict check refuses engineering evidence, even from clean inputs', () => {
  const root = fixture({ distCatalogueSha: sha256(catalogueText) });
  execFileSync(process.execPath, [script.pathname, root]);
  const result = check(root, '--require-clean');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /invalid retained receipt: clean acceptance required/);
  assert.doesNotMatch(result.stdout, /PASS:/);
});

test('gate [6] retains only a successful build after selftest and propagates every failure', () => {
  const gates = readFileSync(new URL('./ci-local-gates.sh', import.meta.url), 'utf8');
  const start = gates.indexOf('BACKEND_BUILD_OUT=$( cd backend && npm run build');
  const end = gates.indexOf(
    "node_test_floor 'backend build retention clean-input acceptance'",
    start
  );
  assert.ok(start !== -1 && end > start, 'build/retention gate block must exist');
  assert.match(gates.slice(end), /scripts\/backend-build-receipt\.test\.mjs 27/);
  const block = gates.slice(start, end);
  const root = fixture({ distCatalogueSha: sha256(catalogueText) });
  for (const [build, selftest, retention, validation, expected] of [
    [0, 0, 0, 0, 0],
    [1, 0, 0, 0, 1],
    [0, 1, 0, 0, 1],
    [0, 0, 1, 0, 1],
    [0, 0, 0, 1, 1],
  ]) {
    const result = spawnSync(
      'bash',
      [
        '-c',
        `
      set -uo pipefail
      fail=0
      npm() { return ${build}; }
      node() {
        printf 'CALLED: node %s\\n' "$*"
        if [ "$*" = 'scripts/retain-backend-build-receipt.mjs --selftest' ]; then return ${selftest}; fi
        if [ "$*" = 'scripts/retain-backend-build-receipt.mjs . --require-clean' ]; then return ${retention}; fi
        if [ "$*" = 'scripts/retain-backend-build-receipt.mjs . --check --require-clean' ]; then return ${validation}; fi
        return 99
      }
      ${block}
      exit "$fail"
    `,
      ],
      { cwd: root, encoding: 'utf8' }
    );
    assert.equal(result.status, expected, result.stderr || result.stdout);
    assert.equal(
      result.stdout.includes('CALLED: node scripts/retain-backend-build-receipt.mjs --selftest'),
      build === 0
    );
    assert.equal(
      result.stdout.includes(
        'CALLED: node scripts/retain-backend-build-receipt.mjs . --require-clean'
      ),
      build === 0 && selftest === 0
    );
    assert.equal(
      result.stdout.includes(
        'CALLED: node scripts/retain-backend-build-receipt.mjs . --check --require-clean'
      ),
      build === 0 && selftest === 0 && retention === 0
    );
  }
});
