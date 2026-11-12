// Feature 80 FR-021 (INV-STRUCT-005, gate [78]): a security override pinned in
// both the root and backend manifests pins the same specifier, and an emptied
// or missing manifest is a removed target, not agreement.
// Run: node --test scripts/feature-80-fr-021-override-consistency.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { flatten, runCheck, underpopulated } from './check-override-consistency.mjs';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'check-override-consistency.mjs');

function fixture(rootOverrides, backendOverrides, { backend = true } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'bp80-fr021-'));
  writeFileSync(path.join(root, 'package.json'), JSON.stringify({ pnpm: { overrides: rootOverrides } }));
  if (backend) {
    mkdirSync(path.join(root, 'backend'));
    writeFileSync(path.join(root, 'backend/package.json'), JSON.stringify(backendOverrides === undefined ? {} : { overrides: backendOverrides }));
  }
  return root;
}

test('FR-021 agreeing manifests pass', () => {
  assert.deepEqual(runCheck(fixture({ qs: '6.16.1', multer: '2.5.0' }, { qs: '6.16.1' })).errors, []);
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
  const r = runCheck(fixture({ '@nestjs/swagger>js-yaml': '5.4.3' }, { '@nestjs/swagger': { 'js-yaml': '5.4.2' } }));
  assert.equal(r.errors.length, 1);
});

test('FR-021 the CLI exits non-zero and never prints PASS on a mismatch', () => {
  const r = spawnSync(process.execPath, [SCRIPT, '--root', fixture({ qs: '1' }, { qs: '2' })], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.doesNotMatch(r.stdout, /PASS/);
});
