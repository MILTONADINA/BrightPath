import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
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

test('the mutation proof fails when a required kill actually survives', () => {
  const run = spawnSync(process.execPath, [
    'scripts/library-mutation-proof.mjs', '--selftest-survivor', '--no-write',
  ], { encoding: 'utf8', timeout: 600_000 });
  assert.equal(run.status, 1, `${run.stdout}\n${run.stderr}`);
  assert.match(run.stdout, /baseline: \d+\/\d+ tests, 6\/6 suites/);
  assert.match(run.stdout, /FAIL SURVIVED tenant:recordLibraryReturn:inner/);
  assert.match(run.stdout, /"unexpected":1/);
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

test('the spec states the same floor the gate pins', () => {
  const spec = readFileSync(
    new URL(
      '../docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md',
      import.meta.url,
    ),
    'utf8',
  );
  const stated = /gate `\[62\]` pins a (\d+)-mutant floor/.exec(spec);
  assert.ok(stated, 'the spec must state the gate [62] mutant floor');
  assert.equal(Number(stated[1]), LIBRARY_MUTANT_FLOOR);
});

test('the clauses the library gate scripts cite are the ones the spec names for gate [62]', () => {
  const spec = readFileSync(
    new URL(
      '../docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md',
      import.meta.url,
    ),
    'utf8',
  );
  const named = (id) => {
    const start = spec.indexOf(`### ${id} `);
    assert.notEqual(start, -1, `${id} must exist`);
    const next = spec.indexOf('\n### ', start + 1);
    return spec.slice(start, next === -1 ? undefined : next).includes('`[62]`');
  };
  for (const file of [
    'check-library-mutation-gate.mjs',
    'library-mutation-catalogue.py',
    'library-mutation-proof.mjs',
    'run-r23-library-postgres-proof.sh',
    'run-r23-library-postgres-container.sh',
  ]) {
    const text = readFileSync(new URL(`./${file}`, import.meta.url), 'utf8');
    const cited = new Set(text.match(/INV-[A-Z]+-\d{3}/g) ?? []);
    assert.ok(cited.size > 0, `${file} cites no INV- clause, so this check would pass vacuously`);
    for (const id of cited) {
      assert.ok(named(id), `${file} cites ${id}, which the spec does not name for gate [62]`);
    }
  }
});

test('the clause the regression gate cites for its library step is one the spec names for gate [62]', () => {
  const spec = readFileSync(
    new URL('../docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md', import.meta.url),
    'utf8',
  );
  const gate = readFileSync(
    new URL('./run-migration-regression-gate.sh', import.meta.url),
    'utf8',
  );
  const comment = gate.match(/# (INV-[^\n]*?) \(BPA-LIBRARY\):[^\n]*/);
  assert.ok(comment, 'the library step must carry its (BPA-LIBRARY) clause comment');
  const ids = comment[1].match(/INV-[A-Z]+-\d{3}/g) ?? [];
  assert.ok(ids.length > 0, `no full clause id in "${comment[1]}"`);
  for (const id of ids) {
    const start = spec.indexOf(`### ${id} `);
    assert.notEqual(start, -1, `${id} must exist`);
    const next = spec.indexOf('\n### ', start + 1);
    assert.ok(
      spec.slice(start, next === -1 ? undefined : next).includes('`[62]`'),
      `run-migration-regression-gate.sh cites ${id}, which the spec does not name for gate [62]`,
    );
  }
});

