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
  for (const name of ['b81-verdict-assertion-inventory.mjs', 'b81-refresh-assertion-classification.mjs']) {
    copyFileSync(resolve('scripts', name), join(root, 'scripts', name));
  }
  symlinkSync(resolve('node_modules'), join(root, 'node_modules'), 'dir');
  const file = 'backend/src/example.spec.ts';
  const assertion = 'expect(1).toBe(1);';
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
  return { path, record, statePath, assertion, run };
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
