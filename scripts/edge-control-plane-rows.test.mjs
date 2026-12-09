// Row 84c hostile fixtures for scripts/check-edge-control-plane-rows.mjs
// (INV-VERIFY-090: catalogue completeness for Edge Functions and control-plane
// operations). Pure verdict fixtures plus one run over the real tree.

import assert from 'node:assert/strict';
import { fixtureRestoreProof, guardRemovalProof } from './revert-proof-fixture.mjs';

test('G6.2 catalogue enforcement removal fails the existing NO_ROW assertion and restores', (t) => {
  guardRemovalProof(t, {
    testFile: import.meta.url,
    checker: 'check-edge-control-plane-rows.mjs',
    testName: 'fixture: a new Edge Function with no row and no allowlist entry fails',
    needle:
      "if (!rowBindings.has(id) && !listed.has(id)) failures.push({ defect: 'NO_ROW', subject: id });",
    replacement: 'if (!rowBindings.has(id) && !listed.has(id)) void id;',
    dependencies: [
      'shrink-only-ratchet.mjs',
      'generate-operation-catalogue.mjs',
      'check-release-catalogue.mjs',
    ],
  });
});

test('G6.2 catalogue disk fixture rejects an uncovered Edge operation and restores', (t) => {
  fixtureRestoreProof(t, 'edge-control-plane-rows',
    [...OPS, { id: 'edge:new-fn', surface: 'edge-function' }], OPS,
    (ops) => checkEdgeControlPlaneRows(ops, new Set(), ALLOW).failures);
});
import { test } from 'node:test';

import {
  ALLOWLIST_RELATIVE_PATH,
  DEFAULT_ROOT,
  checkEdgeControlPlaneRows,
  loadAllowlist,
  main,
} from './check-edge-control-plane-rows.mjs';
import { join } from 'node:path';

const OPS = [
  { id: 'edge:health', surface: 'edge-function' },
  { id: 'edge:send-sms', surface: 'edge-function' },
  { id: 'control-plane:release.admit', surface: 'control-plane' },
  { id: 'backend:GET /api/v1/x', surface: 'backend-http' },
];
const ALLOW = { ceiling: 3, ids: ['edge:health', 'edge:send-sms', 'control-plane:release.admit'] };
const BASE = { ceiling: 3, ids: ['edge:health', 'edge:send-sms', 'control-plane:release.admit'] };
const defects = (verdict) => verdict.failures.map((f) => `${f.defect} ${f.subject}`).sort();

test('every Edge Function and control-plane operation allowlisted passes', () => {
  const verdict = checkEdgeControlPlaneRows(OPS, new Set(), ALLOW);
  assert.deepEqual(defects(verdict), []);
  assert.equal(verdict.checked, 3);
});

test('a row instead of an allowlist entry passes', () => {
  const rows = new Set(['edge:health']);
  const verdict = checkEdgeControlPlaneRows(OPS, rows, { ceiling: 3, ids: ALLOW.ids.slice(1) });
  assert.deepEqual(defects(verdict), []);
});

test('fixture: a new Edge Function with no row and no allowlist entry fails', () => {
  const ops = [...OPS, { id: 'edge:new-fn', surface: 'edge-function' }];
  assert.deepEqual(defects(checkEdgeControlPlaneRows(ops, new Set(), ALLOW)), ['NO_ROW edge:new-fn']);
});

test('fixture: a new control-plane operation with no row and no allowlist entry fails', () => {
  const ops = [...OPS, { id: 'control-plane:release.new', surface: 'control-plane' }];
  assert.deepEqual(defects(checkEdgeControlPlaneRows(ops, new Set(), ALLOW)), [
    'NO_ROW control-plane:release.new',
  ]);
});

test('fixture: an allowlist entry for a removed function is stale', () => {
  const allow = { ceiling: 4, ids: [...ALLOW.ids, 'edge:gone'] };
  assert.deepEqual(defects(checkEdgeControlPlaneRows(OPS, new Set(), allow)), ['STALE edge:gone']);
});

test('fixture: an allowlisted operation that gained a row must leave the allowlist', () => {
  const rows = new Set(['edge:health']);
  assert.deepEqual(defects(checkEdgeControlPlaneRows(OPS, rows, ALLOW)), ['ROW_EXISTS edge:health']);
});

test('fixture: an allowlist that grew past its ceiling fails', () => {
  const ops = [...OPS, { id: 'edge:new-fn', surface: 'edge-function' }];
  const allow = { ceiling: 3, ids: [...ALLOW.ids, 'edge:new-fn'] };
  assert.deepEqual(defects(checkEdgeControlPlaneRows(ops, new Set(), allow)), ['GROWN 4 > 3']);
});

test('fixture: a repeated allowlist id fails', () => {
  const allow = { ceiling: 4, ids: [...ALLOW.ids, 'edge:health'] };
  assert.deepEqual(defects(checkEdgeControlPlaneRows(OPS, new Set(), allow)), ['DUPLICATE edge:health']);
});

test('fixture: an empty walk fails closed, for each surface', () => {
  assert.deepEqual(defects(checkEdgeControlPlaneRows([], new Set(), { ceiling: 0, ids: [] })), [
    'EMPTY_WALK control-plane',
    'EMPTY_WALK edge-function',
  ]);
  const onlyEdge = OPS.filter((o) => o.surface === 'edge-function');
  assert.deepEqual(
    defects(checkEdgeControlPlaneRows(onlyEdge, new Set(), { ceiling: 2, ids: ['edge:health', 'edge:send-sms'] })),
    ['EMPTY_WALK control-plane'],
  );
});

test('fixture: a non-integer ceiling fails', () => {
  const verdict = checkEdgeControlPlaneRows(OPS, new Set(), { ceiling: undefined, ids: ALLOW.ids });
  assert.deepEqual(defects(verdict), ['GROWN 3 > undefined']);
});

test('the committed allowlist has a recognised schema and a ceiling equal to its length', () => {
  const doc = loadAllowlist(join(DEFAULT_ROOT, ALLOWLIST_RELATIVE_PATH));
  assert.equal(doc.ids.length, doc.ceiling);
  assert.ok(doc.ids.length > 0);
});

test('the real tree passes', () => {
  assert.equal(main(DEFAULT_ROOT), 0);
});

test('reviewer case: a new id and a raised ceiling in one edit fails against the base', () => {
  const ops = [...OPS, { id: 'edge:new-fn', surface: 'edge-function' }];
  const grown = { ceiling: 4, ids: [...ALLOW.ids, 'edge:new-fn'] };
  assert.deepEqual(defects(checkEdgeControlPlaneRows(ops, new Set(), grown, BASE)), [
    'CEILING_RAISED debt grew 3 -> 4',
    'GROWN_VS_BASE edge:new-fn grew 0 -> 1',
  ]);
});

test('a raised ceiling with no new id fails against the base', () => {
  const raised = { ceiling: 9, ids: ALLOW.ids };
  assert.deepEqual(defects(checkEdgeControlPlaneRows(OPS, new Set(), raised, BASE)), [
    'CEILING_RAISED debt grew 3 -> 9',
  ]);
});

test('shrinking the list and the ceiling together passes against the base', () => {
  const shrunk = { ceiling: 2, ids: ALLOW.ids.slice(1) };
  const rows = new Set(['edge:health']);
  assert.deepEqual(defects(checkEdgeControlPlaneRows(OPS, rows, shrunk, BASE)), []);
});

test('without a base allowlist the current list is the ceiling', () => {
  assert.deepEqual(defects(checkEdgeControlPlaneRows(OPS, new Set(), ALLOW, null)), []);
});
