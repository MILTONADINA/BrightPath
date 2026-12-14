// INV-SEC-123 / SEC-122: the public provider edge's multi-scope budget charges every scope or none.
// The scope lists below are the ones deploy/selfhost/provider-edge/server.mjs passes for sign-in,
// refresh and logout (source 60/min, global 300/min) and for recovery (source 10, global 60,
// identity 2 per 15 minutes). Before the fix a refused request still spent the shared global budget,
// so one source exhausted sign-in for everyone every minute and recovery for 15 minutes.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openBudget } from '../provider-edge/budget.mjs';

const signIn = (source) => [
  ['source', source, 60, 60],
  ['global', 'all', 300, 60],
];
const password = (source, email) => [...signIn(source), ['password-identity', email, 5, 900]];
const recovery = (source, email) => [
  ['recover-source', source, 10, 900],
  ['recover-global', 'all', 60, 900],
  ['recover-identity', email, 2, 900],
];
const admitted = (budget, times, scopes) => {
  let n = 0;
  for (let i = 0; i < times; i += 1) if (budget.admit(scopes(i))) n += 1;
  return n;
};

test('SEC-122 a source refused by its own budget never spends the shared sign-in budget', () => {
  const budget = openBudget(':memory:');
  assert.equal(admitted(budget, 300, () => signIn('203.0.113.7')), 60);
  assert.equal(budget.admit(signIn('198.51.100.9')), true, 'another source must still sign in');
  assert.equal(admitted(budget, 238, (i) => signIn(`198.51.100.${10 + (i % 200)}`)), 238);
});

test('SEC-122 a source refused by its own recovery budget never spends the shared recovery budget', () => {
  const budget = openBudget(':memory:');
  assert.equal(admitted(budget, 60, (i) => recovery('203.0.113.7', `victim${i}@example.test`)), 10);
  assert.equal(budget.admit(recovery('198.51.100.9', 'real.user@example.test')), true);
});

test('SEC-122 a refused admission charges no scope, not even the narrower ones', () => {
  const budget = openBudget(':memory:');
  assert.equal(admitted(budget, 55, () => password('203.0.113.7', 'target@example.test')), 5);
  // 50 identity refusals above spent nothing, so this source still has 55 of its 60 left.
  assert.equal(admitted(budget, 60, (i) => password('203.0.113.7', `other${i}@example.test`)), 55);
});

test('SEC-122 a scope named twice in one request is charged twice and checked against both charges', () => {
  const budget = openBudget(':memory:');
  const twice = [['source', '203.0.113.7', 1, 60], ['source', '203.0.113.7', 1, 60]];
  assert.equal(budget.admit(twice), false, 'two charges cannot fit a limit of one');
  assert.equal(budget.admit([['source', '203.0.113.7', 1, 60]]), true, 'the refusal charged nothing');
});

test('SEC-122 the 10,000-row cap counts the rows a request would add, and a refusal writes nothing', () => {
  const budget = openBudget(':memory:');
  assert.equal(admitted(budget, 9999, (i) => [['fill', `row-${i}`, 1, 900]]), 9999);
  assert.equal(budget.admit(signIn('203.0.113.7')), false, '9,999 rows plus two new rows would pass the cap');
  assert.equal(budget.admit([['fill', 'row-0', 2, 900]]), true, 'an existing row still fits: it adds no row');
  assert.equal(budget.admit([['fill', 'new-row', 1, 900]]), true, 'the 10,000th row still fits');
  assert.equal(budget.admit([['fill', 'one-more', 1, 900]]), false, 'nothing beyond the cap');
});

test('INV-SEC-241 bounds still hold: the global budget, the identity budget and the source budget', () => {
  const budget = openBudget(':memory:');
  assert.equal(admitted(budget, 300, (i) => signIn(`10.0.${Math.floor(i / 250)}.${i % 250}`)), 300);
  assert.equal(budget.admit(signIn('10.9.9.9')), false, 'the 301st request in the window is refused');
  const fresh = openBudget(':memory:');
  assert.equal(admitted(fresh, 6, (i) => password(`10.1.0.${i}`, 'same@example.test')), 5);
  assert.equal(admitted(fresh, 61, () => signIn('10.2.0.1')), 60);
});
