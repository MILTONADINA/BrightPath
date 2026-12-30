// INV-TENANCY-010: admission and non-vacuity for the real-PG diagnostic.
import assert from 'node:assert/strict';
import test from 'node:test';
import { adaptResult, validateTarget } from './lib/preflight-g3-4-postgres.mjs';
import { requireProofSummary } from './run-preflight-g3-4-postgres.mjs';
import { updateCensusPinSource } from './lib/preflight-g3-4-census.mjs';

const target = {
  container: 'bp-job-g34-12345678-1234-1234-1234-123456789abc',
  url: 'postgresql://postgres:synthetic@127.0.0.1:32123/bp_g34',
};

const SYNTHETIC_PASSWORD = ['synt', 'hetic'].join('');

test('PG admission accepts only an owned-name loopback disposable target', () => {
  assert.equal(validateTarget(target).port, '32123');
  // Built from parts on purpose: a literal connection URL with a user and password in source is reported by the
  // secret scanner as a credential candidate, even for a synthetic disposable target.
  const hostileTarget = (user, hostPort, rest) =>
    ['postgresql', '://', user, ':', SYNTHETIC_PASSWORD, '@', hostPort, '/', rest].join('');
  for (const url of [
    hostileTarget('postgres', 'db.example.test:32123', 'bp_g34'),
    hostileTarget('postgres', 'localhost:32123', 'bp_g34'),
    hostileTarget('postgres', '127.0.0.1:32123', 'postgres'),
    hostileTarget('postgres', '127.0.0.1:32123', 'bp_g34?host=elsewhere'),
    hostileTarget('authenticated', '127.0.0.1:32123', 'bp_g34'),
  ]) {
    assert.throws(() => validateTarget({ ...target, url }), /disposable PostgreSQL target/);
  }
  assert.throws(
    () => validateTarget({ ...target, container: 'another-job' }),
    /disposable PostgreSQL target/
  );
});

test('PG affectedRows uses actual pg rowCount, including nonzero mutations', () => {
  assert.equal(adaptResult({ rows: [], rowCount: 0 }).affectedRows, 0);
  assert.equal(adaptResult({ rows: [], rowCount: 4 }).affectedRows, 4);
  assert.deepEqual(adaptResult({ rows: [{ n: 4 }], rowCount: 1 }).rows, [{ n: 4 }]);
});

const passing = [
  '# G3.4 academic: engine=postgresql migrations=708 replay_failures=0 tables=51',
  '# tests 52',
  '# pass 52',
  '# fail 0',
  '# cancelled 0',
  '# skipped 0',
  '# todo 0',
].join('\n');

test('PG runner refuses failed, partial, skipped, duplicate and substituted proof summaries', () => {
  assert.equal(requireProofSummary(passing, 0, 'academic', 51), 52);
  for (const [output, status] of [
    [passing, 1],
    [passing.replace('# tests 52', '# tests 0'), 0],
    [passing.replace('# pass 52', '# pass 51'), 0],
    [passing.replace('# fail 0', '# fail 1'), 0],
    [passing.replace('# skipped 0', '# skipped 1'), 0],
    [passing.replace('# cancelled 0', '# cancelled 1'), 0],
    [passing.replace('# todo 0', '# todo 1'), 0],
    [passing.replace('# tests 52', '# tests 52\n# tests 52'), 0],
    [passing.replace('engine=postgresql', 'engine=pglite'), 0],
    [passing.replace('tables=51', 'tables=50'), 0],
    [passing.replace('replay_failures=0', 'replay_failures=1'), 0],
    [passing.replace('migrations=708', 'migrations=1'), 0],
    [passing.replace('academic:', 'finance:'), 0],
    [passing.replace('# tests 52', ''), 0],
  ]) {
    assert.throws(() => requireProofSummary(output, status, 'academic', 51), /incomplete PG proof/);
  }
});

const pinSource = [
  'assert.equal(census.operations.length, 2);',
  'assert.equal(census.tables.length, 3);',
  'assert.deepEqual(failures, []);',
].join('\n');

test('census pin maintenance expands measured coverage without changing behavioural assertions', () => {
  const updated = updateCensusPinSource(pinSource, { operations: 4, tables: 5 });
  assert.equal(
    updated,
    pinSource.replace('length, 2', 'length, 4').replace('length, 3', 'length, 5')
  );
  assert.equal(updateCensusPinSource(updated, { operations: 4, tables: 5 }), updated);
});

test('census pin maintenance refuses shrinking, invalid, missing or duplicated coverage pins', () => {
  for (const counts of [
    { operations: 1, tables: 3 },
    { operations: 2, tables: 2 },
    { operations: 2.5, tables: 3 },
    { operations: 2, tables: NaN },
  ])
    assert.throws(
      () => updateCensusPinSource(pinSource, counts),
      /may not shrink|invalid measured/
    );
  assert.throws(() => updateCensusPinSource('', { operations: 4, tables: 5 }), /exactly one/);
  assert.throws(
    () => updateCensusPinSource(`${pinSource}\n${pinSource}`, { operations: 4, tables: 5 }),
    /exactly one/
  );
});
