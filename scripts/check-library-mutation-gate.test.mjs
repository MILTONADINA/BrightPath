import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import {
  LIBRARY_MUTANT_FLOOR,
  libraryMutationGateFailures,
} from './check-library-mutation-gate.mjs';

const listing = (count, stated = count) =>
  [
    ...Array.from({ length: count }, (_, i) => `m${i}\tbackend/src/x.ts\tdescription ${i}`),
    `${stated} mutants`,
  ].join('\n');

test('the floor is pinned at the catalogue size', () => {
  assert.equal(LIBRARY_MUTANT_FLOOR, 61);
});

test('a current catalogue at the floor passes', () => {
  assert.deepEqual(
    libraryMutationGateFailures({ catalogueStatus: 0, listOutput: listing(61) }),
    [],
  );
});

test('a stale catalogue fails', () => {
  const failures = libraryMutationGateFailures({ catalogueStatus: 1, listOutput: listing(61) });
  assert.equal(failures.length, 1);
  assert.match(failures[0], /stale/);
});

test('one mutant below the floor fails', () => {
  const failures = libraryMutationGateFailures({ catalogueStatus: 0, listOutput: listing(60) });
  assert.equal(failures.length, 1);
  assert.match(failures[0], /lists 60 mutants; floor is 61/);
});

test('a count that disagrees with the printed mutants fails', () => {
  const failures = libraryMutationGateFailures({ catalogueStatus: 0, listOutput: listing(10, 61) });
  assert.match(failures.join('\n'), /states 61 mutants but prints 10/);
});

test('an empty or unreadable listing fails', () => {
  for (const listOutput of ['', 'garbage', undefined]) {
    const failures = libraryMutationGateFailures({ catalogueStatus: 0, listOutput });
    assert.match(failures.join('\n'), /no "<n> mutants" line/);
  }
});

test('the real tree passes at the pinned floor and fails one above the catalogue size', () => {
  const run = (...extra) =>
    spawnSync(process.execPath, ['scripts/check-library-mutation-gate.mjs', ...extra], {
      encoding: 'utf8',
    });
  const pass = run();
  assert.equal(pass.status, 0, pass.stderr);
  assert.match(pass.stdout, /PASS: library mutation proof lists 61 mutants \(floor 61\)/);
  const fail = run('--floor', '62');
  assert.equal(fail.status, 1);
  assert.match(fail.stderr, /floor is 62/);
});
