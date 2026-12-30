#!/usr/bin/env node
/** CLI mutation proof for INV-TENANCY-029's shrink-only --write-baseline path. */
import { mkdtempSync } from './test-temp-root.mjs';
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHECKER = join(REPO_ROOT, 'scripts', 'check-domain-persistence-contract.mjs');
const BASELINE = 'scripts/domain-persistence-contract-baseline.json';

function fixtureRoot() {
  const root = mkdtempSync(join(tmpdir(), 'dpc-'));
  mkdirSync(join(root, 'scripts'));
  symlinkSync(join(REPO_ROOT, 'backend'), join(root, 'backend'));
  symlinkSync(join(REPO_ROOT, 'supabase'), join(root, 'supabase'));
  return root;
}

function run(root, ...args) {
  return spawnSync(process.execPath, [CHECKER, '--root', root, ...args], {
    encoding: 'utf8',
    cwd: REPO_ROOT,
  });
}

function writeBaseline(root, baseline) {
  writeFileSync(join(root, BASELINE), `${JSON.stringify(baseline, null, 2)}\n`);
}

function readBaseline(root) {
  return JSON.parse(readFileSync(join(root, BASELINE), 'utf8'));
}

function seeded(root) {
  writeBaseline(root, { version: 1, seeded: false, entries: [] });
  const result = run(root, '--write-baseline');
  assert.equal(result.status, 0, result.stderr);
  const baseline = readBaseline(root);
  assert.equal(baseline.seeded, true);
  assert.ok(baseline.entries.length > 0, 'fixture needs recorded debt');
  return baseline;
}

test('a seeded baseline refuses to grow through --write-baseline', () => {
  const root = fixtureRoot();
  try {
    const baseline = seeded(root);
    const shrunk = { ...baseline, entries: baseline.entries.slice(1) };
    writeBaseline(root, shrunk);
    const result = run(root, '--write-baseline');
    assert.equal(result.status, 1);
    assert.match(result.stderr, /refused \(BASELINE_WOULD_GROW\)/);
    assert.deepEqual(readBaseline(root), shrunk);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('--write-baseline drops stale entries (shrink) and is idempotent at equality', () => {
  const root = fixtureRoot();
  try {
    const baseline = seeded(root);
    writeBaseline(root, { ...baseline, entries: [...baseline.entries, 'FR-001|zz_stale.column|STALE'] });
    assert.equal(run(root, '--write-baseline').status, 0);
    assert.deepEqual(readBaseline(root), baseline);
    assert.equal(run(root, '--write-baseline').status, 0);
    assert.deepEqual(readBaseline(root), baseline);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the read-only gate fails on a stale entry and does not rewrite the baseline', () => {
  const root = fixtureRoot();
  try {
    const baseline = seeded(root);
    const stale = { ...baseline, entries: [...baseline.entries, 'FR-001|zz_stale.column|STALE'] };
    writeBaseline(root, stale);
    const result = run(root);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /STALE FR-001\|zz_stale\.column\|STALE/);
    assert.deepEqual(readBaseline(root), stale);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
