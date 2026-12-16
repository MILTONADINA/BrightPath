// Feature 80 FR-021 (INV-STRUCT-005, gate [78]): a security override pinned in
// both the root and backend manifests pins the same specifier, and an emptied
// or missing manifest is a removed target, not agreement.
// Exact root dependency pins must also match Deno workspace metadata.
// Run: node --test scripts/feature-80-fr-021-override-consistency.test.mjs
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { flatten, runCheck, underpopulated } from './check-override-consistency.mjs';

const SCRIPT = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'check-override-consistency.mjs'
);

function fixture(
  rootOverrides,
  backendOverrides,
  { backend = true, manifest = {}, denoDependencies = [] } = {}
) {
  const root = mkdtempSync(path.join(tmpdir(), 'bp80-fr021-'));
  writeFileSync(
    path.join(root, 'package.json'),
    JSON.stringify({ ...manifest, pnpm: { overrides: rootOverrides } })
  );
  writeFileSync(
    path.join(root, 'deno.lock'),
    JSON.stringify({ workspace: { packageJson: { dependencies: denoDependencies } } })
  );
  if (backend) {
    mkdirSync(path.join(root, 'backend'));
    writeFileSync(
      path.join(root, 'backend/package.json'),
      JSON.stringify(backendOverrides === undefined ? {} : { overrides: backendOverrides })
    );
  }
  return root;
}

test('FR-021 agreeing manifests pass', () => {
  assert.deepEqual(
    runCheck(fixture({ qs: '6.16.1', multer: '2.5.0' }, { qs: '6.16.1' })).errors,
    []
  );
});

test('FR-021 a package pinned differently in the two manifests fails', () => {
  const r = runCheck(fixture({ qs: '6.16.1' }, { qs: '6.16.0' }));
  assert.equal(r.errors.length, 1);
  assert.match(r.errors[0], /^qs: package\.json=6\.16\.1 backend\/package\.json=6\.16\.0$/);
});

test('FR-021 an emptied backend overrides block is a removed target', () => {
  const r = runCheck(fixture({ qs: '6.16.1' }, undefined));
  assert.deepEqual(r.errors, ['backend/package.json has fewer than 1 override(s)']);
  assert.deepEqual(underpopulated({ 'package.json': { a: '1' } }), ['backend/package.json']);
});

test('FR-021 a missing manifest fails instead of comparing one side', () => {
  const r = runCheck(fixture({ qs: '6.16.1' }, {}, { backend: false }));
  assert.equal(r.errors.length, 1);
  assert.match(r.errors[0], /^manifest unreadable/);
});

test('FR-021 nested npm overrides are compared as parent>child', () => {
  assert.deepEqual(flatten({ '@nestjs/swagger': { 'js-yaml': '5.4.3' }, qs: '6.16.1' }), {
    '@nestjs/swagger>js-yaml': '5.4.3',
    qs: '6.16.1',
  });
  const r = runCheck(
    fixture({ '@nestjs/swagger>js-yaml': '5.4.3' }, { '@nestjs/swagger': { 'js-yaml': '5.4.2' } })
  );
  assert.equal(r.errors.length, 1);
});

test('FR-021 the CLI exits non-zero and never prints PASS on a mismatch', () => {
  const r = spawnSync(process.execPath, [SCRIPT, '--root', fixture({ qs: '1' }, { qs: '2' })], {
    encoding: 'utf8',
  });
  assert.equal(r.status, 1);
  assert.doesNotMatch(r.stdout, /PASS/);
});

test('FR-021 Deno workspace pins agree across every root dependency field', (t) => {
  const root = fixture(
    { qs: '1' },
    { qs: '1' },
    {
      manifest: {
        dependencies: { '@scope/pkg': '1.2.3-rc.1', absentFromGraph: '4.5.6' },
        devDependencies: { pg: '8.23.1' },
        optionalDependencies: { optional: '2.0.0' },
      },
      denoDependencies: [
        'npm:@scope/pkg@1.2.3-rc.1',
        'npm:absentFromGraph@4.5.6',
        'npm:pg@8.23.1',
        'npm:optional@2.0.0',
      ],
    }
  );
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.deepEqual(runCheck(root).errors, []);
});

test('FR-021 Deno lock drift rejects a dependency bump and accepts the restored pin', (t) => {
  const root = fixture(
    { qs: '1' },
    { qs: '1' },
    {
      manifest: { devDependencies: { pg: '8.23.1' } },
      denoDependencies: ['npm:pg@8.22.0'],
    }
  );
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const result = spawnSync(process.execPath, [SCRIPT, '--root', root], { encoding: 'utf8' });
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.equal(
    result.stderr.trim(),
    'override-consistency: FAIL pg: package.json=8.23.1 deno.lock=8.22.0'
  );
  assert.doesNotMatch(result.stdout, /PASS/);
  writeFileSync(
    path.join(root, 'deno.lock'),
    JSON.stringify({ workspace: { packageJson: { dependencies: ['npm:pg@8.23.1'] } } })
  );
  assert.deepEqual(runCheck(root).errors, []);
  t.diagnostic(
    `Deno dependency drift: rejected exit=${result.status}; restored errors=${runCheck(root).errors.length}`
  );
});

test('FR-021 Deno parity fails closed on a missing or unreadable lock', (t) => {
  const root = fixture({ qs: '1' }, { qs: '1' });
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const contents of [null, '{invalid json']) {
    if (contents === null) rmSync(path.join(root, 'deno.lock'));
    else writeFileSync(path.join(root, 'deno.lock'), contents);
    const result = runCheck(root);
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0], /^deno.lock unreadable:/);
  }
});

test('FR-021 removing Deno workspace metadata cannot bypass dependency parity', (t) => {
  const root = fixture({ qs: '1' }, { qs: '1' }, { manifest: { dependencies: { pg: '8.23.1' } } });
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.deepEqual(runCheck(root).errors, ['pg: package.json=8.23.1 deno.lock=missing']);
  writeFileSync(path.join(root, 'deno.lock'), '{}');
  assert.deepEqual(runCheck(root).errors, [
    'deno.lock workspace.packageJson.dependencies must be an array of npm specifiers',
  ]);
});

test('FR-021 Deno parity checks exact scoped pins without interpreting ranges', (t) => {
  const root = fixture(
    { qs: '1' },
    { qs: '1' },
    {
      manifest: { dependencies: { '@scope/pkg': '1.2.3-rc.1', ranged: '^2.0.0' } },
      denoDependencies: ['npm:@scope/pkg@1.2.3-rc.0', 'npm:ranged@^2.0.0'],
    }
  );
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.deepEqual(runCheck(root).errors, [
    '@scope/pkg: package.json=1.2.3-rc.1 deno.lock=1.2.3-rc.0',
  ]);
});
