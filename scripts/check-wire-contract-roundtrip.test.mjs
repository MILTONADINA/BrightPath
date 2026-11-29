// Hostile fixtures for scripts/check-wire-contract-roundtrip.mjs (INV-VERIFY-078, gate [93]).
// Passes on good input; fails on each defect class; fails on an empty input.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from './check-wire-contract-roundtrip.mjs';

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
