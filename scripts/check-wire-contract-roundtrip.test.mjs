// Hostile fixtures for scripts/check-wire-contract-roundtrip.mjs (INV-VERIFY-078, gate [93]).
// Passes on good input; fails on each defect class; fails on an empty input.
import { mkdtempSync } from './test-temp-root.mjs';
import { test } from 'node:test';
import { fixtureRestoreProof } from './revert-proof-fixture.mjs';

test('G6.2 wire disk fixture rejects a stale projection and restores', (t) => {
  const clean = good();
  const violating = structuredClone(clean);
  violating.committed.mapped = [{ ...mapping, property: 'renamed' }];
  fixtureRestoreProof(t, 'wire-contract-roundtrip', violating, clean, evaluate);
});
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { evaluate, updateBaseline } from './check-wire-contract-roundtrip.mjs';

const mapping = { model: 'invoices', field: 'amount', kind: 'Decimal', dto: 'D', property: 'amount' };
const un = (model, field) => ({ model, field, kind: 'Date', serializer: 'backend/src/x.ts:1' });

function good() {
  const fresh = {
    totals: { fields: 3, decimal: 1, date: 2, mappedFields: 1, mappings: 1, unmapped: 2 },
    mapped: [mapping],
    unmapped: [un('a', 'x'), un('b', 'y')],
  };
  return {
    fresh,
    committed: JSON.parse(JSON.stringify(fresh)),
    baseline: {
      inventoryFloor: 3, mappedFloor: 1, unmapped: ['a.x', 'b.y'], knownMismatches: [],
    },
  };
}
const fails = (input, needle) => {
  const out = evaluate(input);
  assert.ok(out.length > 0, 'expected a failure');
  if (needle) assert.ok(out.some((f) => f.includes(needle)), `no failure containing "${needle}" in ${JSON.stringify(out)}`);
};

test('good input passes', () => assert.deepEqual(evaluate(good()), []));

test('empty inventory (zero fields, no mapping) fails closed', () => {
  const g = good();
  g.fresh = { totals: { fields: 0, mappedFields: 0, unmapped: 0 }, mapped: [], unmapped: [] };
  g.committed = JSON.parse(JSON.stringify(g.fresh));
  fails(g, 'empty walk');
});

test('zero mapped fields fails even when the field count is fine', () => {
  const g = good();
  g.fresh.mapped = [];
  g.fresh.totals.mappedFields = 0;
  g.fresh.unmapped = [un('a', 'x'), un('b', 'y'), un('c', 'z')];
  g.fresh.totals.unmapped = 3;
  g.committed = JSON.parse(JSON.stringify(g.fresh));
  fails(g, 'empty mapping');
});

test('fields total below the floor fails', () => {
  const g = good();
  g.baseline.inventoryFloor = 4;
  fails(g, 'inventory floor');
});

test('mapped fields below the floor fails', () => {
  const g = good();
  g.baseline.mappedFloor = 2;
  fails(g, 'mapped floor');
});

test('a new unmapped field not in the baseline fails (the list may only shrink)', () => {
  const g = good();
  g.baseline.unmapped = ['a.x'];
  fails(g, 'new unmapped field not in baseline: b.y');
});

test('a baseline entry that is no longer unmapped must be removed', () => {
  const g = good();
  g.baseline.unmapped = ['a.x', 'b.y', 'gone.field'];
  fails(g, 'gone.field');
});

test('a stale committed inventory fails', () => {
  const g = good();
  g.committed.mapped = [{ ...mapping, property: 'renamed' }];
  fails(g, 'stale');
});

test('a missing committed inventory fails', () => {
  const g = good();
  g.committed = null;
  fails(g, 'missing or malformed');
});

test('a missing or malformed baseline fails', () => {
  const g = good();
  g.baseline = null;
  fails(g, 'baseline is missing');
  const h = good();
  h.baseline.knownMismatches = 'none';
  fails(h, 'baseline is missing');
});

test('a zero floor in the baseline fails (it would certify an empty walk)', () => {
  const g = good();
  g.baseline.inventoryFloor = 0;
  fails(g, 'floors must be positive');
});

test('an unparseable regenerated inventory fails', () => {
  const g = good();
  g.fresh = null;
  fails(g, 'regenerated inventory');
});

test('inconsistent totals fail', () => {
  const g = good();
  g.fresh.totals.mappedFields = 2;
  g.committed = JSON.parse(JSON.stringify(g.fresh));
  fails(g, 'inconsistent');
});

// --update goes only through scripts/shrink-only-ratchet.mjs: the helper, not
// private code, refuses growth.
function baselineFile(baseline) {
  const path = join(mkdtempSync(join(tmpdir(), 'wire-baseline-')), 'wire-contract-baseline.json');
  writeFileSync(path, `${JSON.stringify(baseline, null, 2)}\n`);
  return path;
}
const reviewed = (over = {}) => ({
  inventoryFloor: 3, mappedFloor: 1, unmapped: ['a.x', 'b.y'], knownMismatches: [], ...over,
});
const update = (baseline, mutate = () => {}, knownMismatches = baseline.knownMismatches) => {
  const fresh = good().fresh;
  mutate(fresh);
  const baselinePath = baselineFile(baseline);
  const before = readFileSync(baselinePath, 'utf8');
  return { baselinePath, before, run: () => updateBaseline({ baselinePath, fresh, knownMismatches }) };
};

test('--update lowers the unmapped list and keeps the baseline parseable', () => {
  const u = update(reviewed({ unmapped: ['a.x', 'b.y', 'c.z'] }));
  const out = u.run();
  assert.equal(out.changed, true);
  const after = JSON.parse(readFileSync(u.baselinePath, 'utf8'));
  assert.deepEqual(after.unmapped, ['a.x', 'b.y']);
  assert.deepEqual(evaluate({ ...good(), baseline: after }), []);
});

test('--update on an equal baseline is a byte-for-byte no-op', () => {
  const u = update(reviewed());
  assert.equal(u.run().changed, false);
  assert.equal(readFileSync(u.baselinePath, 'utf8'), u.before);
});

test('--update refuses to grow the unmapped list (helper refusal, file untouched)', () => {
  const u = update(reviewed({ unmapped: ['a.x'] }));
  assert.throws(u.run, /refusing baseline growth.*unmapped b\.y grew 0 -> 1/);
  assert.equal(readFileSync(u.baselinePath, 'utf8'), u.before);
});

test('--update refuses to re-add a field already removed from the unmapped list', () => {
  const u = update(reviewed({ unmapped: ['b.y'] }), (fresh) => { fresh.unmapped = [un('a', 'x'), un('b', 'y')]; });
  assert.throws(u.run, /unmapped a\.x grew 0 -> 1/);
  assert.equal(readFileSync(u.baselinePath, 'utf8'), u.before);
});

test('--update refuses to add a known mismatch', () => {
  const u = update(reviewed(), () => {}, ['invoices.amount']);
  assert.throws(u.run, /known mismatch invoices\.amount grew 0 -> 1/);
  assert.equal(readFileSync(u.baselinePath, 'utf8'), u.before);
});

test('--update refuses a measured total below a reviewed floor', () => {
  const u = update(reviewed({ inventoryFloor: 4 }));
  assert.throws(u.run, /inventoryFloor fell 4 -> 3/);
  assert.equal(readFileSync(u.baselinePath, 'utf8'), u.before);
});

test('--update refuses a missing or malformed baseline instead of creating one', () => {
  const u = update(reviewed());
  writeFileSync(u.baselinePath, '{"unmapped":[]}\n');
  assert.throws(u.run, /reviewed baseline is malformed/);
  assert.throws(() => updateBaseline({
    baselinePath: join(tmpdir(), 'wire-baseline-does-not-exist.json'), fresh: good().fresh, knownMismatches: [],
  }), /cannot read an existing reviewed baseline/);
});

test('a hand-edited larger baseline fails the check', () => {
  const g = good();
  g.baseline.unmapped = ['a.x', 'b.y', 'extra.field'];
  fails(g, 'extra.field');
  const h = good();
  h.baseline.inventoryFloor = 99;
  fails(h, 'inventory floor');
});

test('F5: floors hand-lowered below the measured totals fail (a floor may only rise)', () => {
  const g = good();
  g.baseline.inventoryFloor = 1;
  g.baseline.mappedFloor = 1;
  fails(g, 'inventoryFloor 1 is below the measured 3');
  const h = good();
  h.baseline.inventoryFloor = 3;
  h.baseline.mappedFloor = 0 + 1;
  h.fresh.totals.mappedFields = 1;
  assert.deepEqual(evaluate(h), []);
  const m = good();
  m.fresh.mapped = [mapping, { ...mapping, field: 'b' }];
  m.fresh.totals = { ...m.fresh.totals, fields: 4, mappedFields: 2 };
  m.fresh.unmapped = [un('a', 'x'), un('b', 'y')];
  m.committed = JSON.parse(JSON.stringify(m.fresh));
  m.baseline.inventoryFloor = 4;
  m.baseline.mappedFloor = 1;
  fails(m, 'mappedFloor 1 is below the measured 2');
});
