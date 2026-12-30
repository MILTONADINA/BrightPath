// Isolated CLI contract checks for the B81 source-bound classification refresh.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'b81-assertion-refresh-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ['scripts', 'docs/evidence', 'bin']) mkdirSync(join(root, dir), { recursive: true });
  for (const name of ['b81-verdict-assertion-inventory.mjs', 'b81-refresh-assertion-classification.mjs', 'b81-assertion-source.mjs']) {
    copyFileSync(resolve('scripts', name), join(root, 'scripts', name));
  }
  symlinkSync(resolve('node_modules'), join(root, 'node_modules'), 'dir');
  const file = 'backend/src/example.spec.ts';
  mkdirSync(join(root, 'backend/src'), { recursive: true });
  const assertion = 'expect(1).toBe(1);';
  const sourcePath = join(root, file);
  writeFileSync(sourcePath, assertion);
  const statePath = join(root, 'state.json');
  writeFileSync(statePath, JSON.stringify({ old: assertion, current: assertion }));
  writeFileSync(join(root, 'bin/git'), `#!${process.execPath}
import { readFileSync } from 'node:fs';
const args = process.argv.slice(2);
const state = JSON.parse(readFileSync(${JSON.stringify(statePath)}, 'utf8'));
if (args[0] === 'merge-base') console.log('current-base');
else if (args[0] === 'rev-parse') console.log('test-head');
else if (args[0] === 'diff' && args.includes('--name-only')) console.log(${JSON.stringify(file)});
else if (args[0] === 'diff') console.log('@@ -1 +1 @@\\n-expect(1).toBe(1);\\n+expect(2).toBe(2);');
else if (args[0] === 'show') console.log(args[1].startsWith('old-base:') ? state.old : state.current);
else process.exit(2);
`, { mode: 0o755 });
  const path = join(root, 'docs/evidence/b81-verdict-1220c-assertion-classification.json');
  const record = { base: 'old-base', reviewed_head: 'old-head', assertions: [{ file, base_start: 1, base_end: 1,
    classification: 'replaced by a stronger assertion', replacement_or_coverage: 'Fixture review rationale.' }] };
  writeFileSync(path, JSON.stringify(record));
  const run = (name, ...args) => spawnSync(process.execPath, [join(root, 'scripts', name), ...args], {
    cwd: root, env: { ...process.env, PATH: `${join(root, 'bin')}:${process.env.PATH}` }, encoding: 'utf8',
  });
  return { path, record, statePath, sourcePath, assertion, run };
}

test('refresh derives the current base and source bytes and the unchanged checker passes', t => {
  const f = fixture(t);
  const result = f.run('b81-refresh-assertion-classification.mjs', '--write');
  assert.equal(result.status, 0, result.stderr);
  const record = JSON.parse(readFileSync(f.path, 'utf8'));
  assert.equal(record.base, 'current-base');
  assert.equal(record.assertions[0].source_assertion, f.assertion);
  assert.equal(record.assertions[0].replacement_or_coverage, f.record.assertions[0].replacement_or_coverage);
  const check = f.run('b81-verdict-assertion-inventory.mjs', '--check');
  assert.equal(check.status, 0, check.stderr);
  assert.match(check.stdout, /B81_ASSERTION_REVIEW_OK total=1/);
});

test('refresh rejects a changed prior-base assertion without changing the classification', t => {
  const f = fixture(t);
  const before = readFileSync(f.path, 'utf8');
  writeFileSync(f.statePath, JSON.stringify({ old: 'expect(9).toBe(9);', current: f.assertion }));
  const result = f.run('b81-refresh-assertion-classification.mjs', '--write');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /base assertion changed/);
  assert.equal(readFileSync(f.path, 'utf8'), before);
});

test('refresh rejects changed assertion identities without changing the classification', t => {
  const f = fixture(t);
  f.record.assertions[0].base_start = 2;
  writeFileSync(f.path, JSON.stringify(f.record));
  const before = readFileSync(f.path, 'utf8');
  const result = f.run('b81-refresh-assertion-classification.mjs', '--write');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /changed assertion identities require independent classification/);
  assert.equal(readFileSync(f.path, 'utf8'), before);
});

test('checker rejects a source snapshot mismatch even when base and identities match', t => {
  const f = fixture(t);
  assert.equal(f.run('b81-refresh-assertion-classification.mjs', '--write').status, 0);
  const record = JSON.parse(readFileSync(f.path, 'utf8'));
  record.assertions[0].source_assertion = 'expect(9).toBe(9);';
  writeFileSync(f.path, JSON.stringify(record));
  const check = f.run('b81-verdict-assertion-inventory.mjs', '--check');
  assert.equal(check.status, 1);
  assert.match(check.stderr, /batch-81 assertion classification is incomplete or stale/);
});

function currentFixture(t) {
  const f = fixture(t);
  f.record.assertions[0].replacement_assertion = f.assertion;
  writeFileSync(f.path, JSON.stringify(f.record));
  const refreshed = f.run('b81-refresh-assertion-classification.mjs', '--write');
  assert.equal(refreshed.status, 0, refreshed.stderr);
  return f;
}

test('checker binds tagged current assertions separately from historical quotes', t => {
  const f = currentFixture(t);
  const record = JSON.parse(readFileSync(f.path, 'utf8'));
  assert.equal(record.assertions[0].source_origin, 'historical-merge-base');
  assert.equal(record.assertions[0].replacement_origin, 'current-worktree');
  const check = f.run('b81-verdict-assertion-inventory.mjs', '--check');
  assert.equal(check.status, 0, check.stderr);
  assert.match(check.stdout, /B81_CURRENT_ASSERTIONS_OK total=1 suppressions=0 historical=1/);
});

test('checker rejects stale current source even if a comment quotes the assertion', t => {
  const f = currentFixture(t);
  writeFileSync(f.sourcePath, `// ${f.assertion}\nexpect(2).toBe(2);`);
  const check = f.run('b81-verdict-assertion-inventory.mjs', '--check');
  assert.equal(check.status, 1);
  assert.match(check.stderr, /current assertion source mismatch/);
});

test('checker rejects a current quote relabelled as historical', t => {
  const f = currentFixture(t);
  const record = JSON.parse(readFileSync(f.path, 'utf8'));
  record.assertions[0].replacement_origin = 'historical-merge-base';
  writeFileSync(f.path, JSON.stringify(record));
  const check = f.run('b81-verdict-assertion-inventory.mjs', '--check');
  assert.equal(check.status, 1);
  assert.match(check.stderr, /replacement assertion must be tagged as current-worktree/);
});

test('historical suppressions remain verbatim but current suppressions and omitted replacements fail', t => {
  const f = fixture(t);
  // Reuse the actual historical quote; never manufacture a new suppression in source.
  const historical = JSON.parse(readFileSync(resolve('docs/evidence/b81-verdict-1220c-assertion-classification.json'), 'utf8'))
    .assertions.find(a => a.replacement_assertion);
  writeFileSync(f.statePath, JSON.stringify({ old: historical.source_assertion, current: historical.source_assertion }));
  f.record.assertions[0].base_end = historical.source_assertion.split('\n').length;
  f.record.assertions[0].replacement_assertion = f.assertion;
  writeFileSync(f.path, JSON.stringify(f.record));
  const refreshed = f.run('b81-refresh-assertion-classification.mjs', '--write');
  assert.equal(refreshed.status, 0, refreshed.stderr);
  const clean = readFileSync(f.path, 'utf8');
  const check = () => f.run('b81-verdict-assertion-inventory.mjs', '--check');
  assert.equal(check().status, 0);
  const record = JSON.parse(clean);
  assert.equal(record.assertions[0].source_assertion, historical.source_assertion);
  delete record.assertions[0].replacement_assertion;
  writeFileSync(f.path, JSON.stringify(record));
  const missing = check();
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /historical suppression requires a source-bound current assertion/);
  record.assertions[0].replacement_assertion = historical.source_assertion;
  writeFileSync(f.path, JSON.stringify(record));
  writeFileSync(f.sourcePath, historical.source_assertion);
  const suppressed = check();
  assert.equal(suppressed.status, 1);
  assert.match(suppressed.stderr, /current-source assertion suppressions=1/);
  const beforeRefresh = readFileSync(f.path, 'utf8');
  const refused = f.run('b81-refresh-assertion-classification.mjs', '--write');
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /current-source assertion contains a suppression/);
  assert.equal(readFileSync(f.path, 'utf8'), beforeRefresh);
  writeFileSync(f.path, clean);
  writeFileSync(f.sourcePath, f.assertion);
  const restored = check();
  assert.equal(restored.status, 0, restored.stderr);
  console.log('B81_CURRENT_SOURCE_PROOF historical-verbatim rc=0; omitted-current rc=1; current-cast rc=1; refresh-cast rc=1; restored rc=0');
});
