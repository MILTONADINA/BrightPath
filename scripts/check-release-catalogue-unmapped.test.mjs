/**
 * PREFLIGHT G2.1 (INV-VERIFY-090, INV-AUTHZ-028): the release-catalogue check
 * fails on an UNMAPPED route that is not in the committed ratchet baseline, and
 * on a baseline row that no longer names an unmapped route (so the baseline can
 * only shrink). The real baseline must equal the real unmapped set.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  UNMAPPED_BASELINE_RELATIVE_PATH,
  checkReleaseCatalogue,
  loadCatalogueEntries,
  loadInventoryBindings,
  loadUnmappedBaseline,
  main,
  ENTRIES_RELATIVE_PATH,
  INVENTORY_RELATIVE_PATH,
} from './check-release-catalogue.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

function entry(id, binding, extra = {}) {
  return {
    catalogue_operation_id: id,
    binding,
    artifact_member: 'backend',
    semantic_digest: `sha256:${id}`,
    operation_class: 'READ',
    scope_kind: 'TENANT',
    effect_class: 'NONE',
    ...extra,
  };
}

const KINDS = ['BOOTSTRAP', 'HEALTH', 'VERSION_POLICY', 'LEAD', 'AUTHENTICATION', 'CALLBACK', 'RECONCILIATION', 'EMERGENCY_DISABLE'];
const entries = [
  ...KINDS.map((kind, i) => entry(`boot.${i}`, `GET /api/v1/boot/${i}`, { boot_route_kind: kind })),
  entry('read', 'GET /api/v1/read'),
];
const inventory = new Set([...entries.map((e) => e.binding), 'POST /api/v1/known-unmapped']);
const baseline = new Set(['POST /api/v1/known-unmapped']);
const defects = (verdict) => verdict.failures.map((f) => f.defect);

test('G2.1 an unmapped route listed in the baseline is admitted', () => {
  const verdict = checkReleaseCatalogue(entries, inventory, baseline);
  assert.deepEqual(verdict.failures, []);
  assert.equal(verdict.unmapped_count, 1);
});

test('G2.1 a NEW unmapped route outside the baseline fails the check', () => {
  const grown = new Set([...inventory, 'DELETE /api/v1/brand-new']);
  const verdict = checkReleaseCatalogue(entries, grown, baseline);
  assert.deepEqual(verdict.failures, [{ defect: 'UNMAPPED_ROUTE', subject: 'DELETE /api/v1/brand-new' }]);
});

test('G2.1 a baseline row that is now mapped or gone fails so the baseline only shrinks', () => {
  const mapped = [...entries, entry('known', 'POST /api/v1/known-unmapped')];
  assert.deepEqual(defects(checkReleaseCatalogue(mapped, inventory, baseline)), ['STALE_UNMAPPED_BASELINE']);
  const gone = new Set(entries.map((e) => e.binding));
  assert.deepEqual(defects(checkReleaseCatalogue(entries, gone, baseline)), ['STALE_UNMAPPED_BASELINE']);
});

test('G2.1 without a baseline the old report-only behaviour is unchanged (unit callers)', () => {
  assert.deepEqual(checkReleaseCatalogue(entries, inventory).failures, []);
});

test('G2.1 a missing baseline file is an error, never an empty baseline', () => {
  assert.throws(() => loadUnmappedBaseline(resolve(ROOT, 'backend/does-not-exist.baseline')), /unmapped baseline/);
});

test('G2.1 the committed baseline equals the real unmapped route set exactly', () => {
  const bindings = loadInventoryBindings(resolve(ROOT, INVENTORY_RELATIVE_PATH));
  const real = loadCatalogueEntries(resolve(ROOT, ENTRIES_RELATIVE_PATH), ROOT);
  const committed = loadUnmappedBaseline(resolve(ROOT, UNMAPPED_BASELINE_RELATIVE_PATH));
  const verdict = checkReleaseCatalogue(real, bindings, committed);
  assert.deepEqual(verdict.failures, []);
  assert.equal(verdict.unmapped_count, committed.size);
  const lines = readFileSync(resolve(ROOT, UNMAPPED_BASELINE_RELATIVE_PATH), 'utf8').trimEnd().split('\n');
  assert.deepEqual(lines, [...lines].sort(), 'baseline is sorted');
  assert.equal(new Set(lines).size, lines.length, 'baseline has no duplicate row');
});

test('G2.1 the real check exits 0 with the baseline and its selftest is clean', () => {
  const written = [];
  const original = process.stdout.write.bind(process.stdout);
  process.stdout.write = (chunk) => {
    written.push(String(chunk));
    return true;
  };
  try {
    assert.equal(main(['--selftest']), 0);
    assert.equal(main([]), 0);
  } finally {
    process.stdout.write = original;
  }
  assert.match(written.join(''), /unmapped_new=0/);
});
