// scripts/census-pins.mjs: the writer of the G5.5 and G3.3 census pin files.
// Measurements are injected here; the CLI always measures through jest.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';

import { PIN_FILES, runCensusPins } from './census-pins.mjs';

const MEASURED = Object.freeze({
  g55: { compiledBindings: 30, typedCatalogueBindings: 8 },
  g33: {
    cataloguedTenantRoutes: 5,
    deciderCounts: { RoleGrantsController: 2, SchoolCapabilityGuard: 3 },
  },
});
const clone = () => structuredClone(MEASURED);

/** A temp tree whose two pin files hold MEASURED. */
function tree(t) {
  const root = mkdtempSync(join(tmpdir(), 'census-pins-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [set, path] of Object.entries(PIN_FILES)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), `${JSON.stringify(MEASURED[set], null, 2)}\n`);
  }
  return root;
}

const contents = (root) =>
  Object.values(PIN_FILES).map((path) => readFileSync(join(root, path), 'utf8'));
const run = (mode, root, measured, named = []) => runCensusPins(mode, { root, measured, named });

test('fresh pins pass --check and --write changes no byte', (t) => {
  const root = tree(t);
  const before = contents(root);
  const check = run('--check', root, clone());
  assert.equal(check.code, 0);
  assert.match(check.lines.join('\n'), /PASS.*compiledBindings=30.*cataloguedTenantRoutes=5/);
  assert.equal(run('--write', root, clone()).code, 0);
  assert.deepEqual(contents(root), before);
});

test('a stale pin fails --check naming it, and --write with its name fixes it', (t) => {
  const root = tree(t);
  const measured = clone();
  measured.g55.compiledBindings = 31;
  measured.g33.cataloguedTenantRoutes = 6;
  measured.g33.deciderCounts.TimetableCapabilityGuard = 1;

  const before = contents(root);
  const check = run('--check', root, measured);
  assert.equal(check.code, 1);
  const report = check.lines.join('\n');
  assert.match(report, /compiledBindings: pinned 30, measured 31/);
  assert.match(report, /cataloguedTenantRoutes: pinned 5, measured 6/);
  assert.match(report, /deciderCounts\.TimetableCapabilityGuard: pinned 0, measured 1/);
  assert.deepEqual(contents(root), before, '--check writes nothing');

  const named = [
    'compiledBindings',
    'cataloguedTenantRoutes',
    'deciderCounts.TimetableCapabilityGuard',
  ];
  assert.equal(run('--write', root, measured, named).code, 0);
  assert.equal(run('--check', root, measured).code, 0);
});

/** Every pin, moved by `delta`; a decider pin moved to 0 is absent. */
const MOVES = {
  compiledBindings: (m, d) => (m.g55.compiledBindings += d),
  typedCatalogueBindings: (m, d) => (m.g55.typedCatalogueBindings += d),
  cataloguedTenantRoutes: (m, d) => (m.g33.cataloguedTenantRoutes += d),
  'deciderCounts.SchoolCapabilityGuard': (m, d) => (m.g33.deciderCounts.SchoolCapabilityGuard += d),
  'deciderCounts.RoleGrantsController': (m, d) => {
    m.g33.deciderCounts.RoleGrantsController += d > 0 ? d : -2;
    if (d < 0) delete m.g33.deciderCounts.RoleGrantsController;
  },
};

for (const [direction, delta] of [
  ['growth', 1],
  ['shrink', -1],
]) {
  test(`an unnamed ${direction} of any pin is refused and nothing is written`, (t) => {
    for (const [name, move] of Object.entries(MOVES)) {
      const root = tree(t);
      const measured = clone();
      move(measured, delta);
      const before = contents(root);
      const result = run('--write', root, measured);
      assert.equal(result.code, 1, name);
      assert.ok(
        result.lines.some((line) => line.startsWith(`REFUSED ${name}:`)),
        `${name}: ${result.lines.join(' | ')}`
      );
      assert.deepEqual(contents(root), before, name);
    }
  });

  test(`a ${direction} of a pin is written when the writer is called with its name`, (t) => {
    for (const [name, move] of Object.entries(MOVES)) {
      const root = tree(t);
      const measured = clone();
      move(measured, delta);
      const result = run('--write', root, measured, [name]);
      assert.equal(result.code, 0, `${name}: ${result.lines.join(' | ')}`);
      assert.equal(run('--check', root, measured).code, 0, name);
    }
  });
}

test('naming one pin does not carry another: the unnamed move refuses the whole write', (t) => {
  const root = tree(t);
  const measured = clone();
  measured.g55.compiledBindings = 31;
  measured.g33.cataloguedTenantRoutes = 4;
  const before = contents(root);
  const result = run('--write', root, measured, ['compiledBindings']);
  assert.equal(result.code, 1);
  assert.match(result.lines.join('\n'), /REFUSED cataloguedTenantRoutes:/);
  assert.doesNotMatch(result.lines.join('\n'), /REFUSED compiledBindings/);
  assert.deepEqual(contents(root), before);
});

test('a name that is no pin is an error and nothing is written', (t) => {
  const root = tree(t);
  const before = contents(root);
  for (const name of ['compiledBinding', 'deciderCounts', 'deciderCounts.Nobody', '--force'])
    assert.throws(() => run('--write', root, clone(), [name]), /unknown pin name/);
  assert.deepEqual(contents(root), before);
});

test('a route with no decider is never written, even when named', (t) => {
  const root = tree(t);
  const measured = clone();
  measured.g33.cataloguedTenantRoutes = 6;
  measured.g33.deciderCounts.NONE = 1;
  const before = contents(root);
  const result = run('--write', root, measured, ['cataloguedTenantRoutes', 'deciderCounts.NONE']);
  assert.equal(result.code, 1);
  assert.match(result.lines.join('\n'), /REFUSED.*NONE/);
  assert.deepEqual(contents(root), before);
});

test('a missing or unparsable measurement or pin file is an error, never a pass', (t) => {
  const root = tree(t);
  const missing = clone();
  delete missing.g55.compiledBindings;
  assert.throws(() => run('--check', root, missing), /compiledBindings/);
  writeFileSync(join(root, PIN_FILES.g55), '<<<<<<< ours\n');
  assert.throws(() => run('--write', root, clone()), /release-operation-disabled/);
});

test('only --check and --write are accepted, and --check takes no pin name', (t) => {
  const root = tree(t);
  for (const mode of ['--force', '', undefined]) {
    assert.throws(() => run(mode, root, clone()), /usage/);
  }
  assert.throws(() => run('--check', root, clone(), ['compiledBindings']), /usage/);
});
