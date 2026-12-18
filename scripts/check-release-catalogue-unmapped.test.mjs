/**
 * PREFLIGHT G2.1 (INV-VERIFY-090, INV-AUTHZ-028): the release-catalogue check
 * fails on an UNMAPPED route that is not in the committed ratchet baseline, and
 * on a baseline row that no longer names an unmapped route (so the baseline can
 * only shrink). The real baseline must equal the real unmapped set.
 */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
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
  checkControlPlaneBindings,
  loadControlPlaneContract,
} from './check-release-catalogue.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

test('P2 two-way control binding check rejects missing, orphaned, duplicate and incorrectly authorized entries', () => {
  const real = loadCatalogueEntries(resolve(ROOT, ENTRIES_RELATIVE_PATH), ROOT);
  const mounted = loadInventoryBindings(resolve(ROOT, INVENTORY_RELATIVE_PATH));
  const contract = loadControlPlaneContract(ROOT);
  assert.deepEqual(checkControlPlaneBindings(real, mounted, contract), []);
  const controls = real.filter((e) => e.control_plane !== undefined);
  assert.equal(controls.length, 10);
  assert.deepEqual(contract.bindings['control-plane:release-authority.change-cohort'],
    ['PLATFORM_RELEASE_CONTROL', 'LIVE_RELEASE_OWNER']);
  assert.deepEqual(contract.bindings['identity.platform_administrator.invitation_issue'],
    ['PLATFORM_ROLE_GRANT', 'FIRST_SCHOOL_AND_PROVISION_GRANT']);
  assert.equal(contract.routes.some(([, , operation]) => operation === 'identity.platform_administrator.invitation_issue'), false);
  assert.ok(contract.routes.some(([method, path, operation]) =>
    method === 'POST' && path === '/api/v1/release-authority/cohorts/changes' &&
    operation === 'release-authority.change-cohort'));
  for (const control of controls) {
    assert.ok(
      checkControlPlaneBindings(
        real.filter((e) => e !== control),
        mounted,
        contract
      ).some((f) => f.defect === 'CONTROL_ROUTE_ENTRY_COUNT')
    );
    assert.ok(
      checkControlPlaneBindings([...real, control], mounted, contract).some(
        (f) => f.defect === 'CONTROL_ROUTE_ENTRY_COUNT'
      )
    );
    const absent = new Set([...mounted].filter((b) => b !== control.binding));
    assert.ok(
      checkControlPlaneBindings(real, absent, contract).some(
        (f) => f.defect === 'CONTROL_ROUTE_NOT_MOUNTED'
      )
    );
    const wrong = real.map((e) =>
      e === control ? { ...e, control_plane: { ...e.control_plane, bindings: [] } } : e
    );
    assert.ok(
      checkControlPlaneBindings(wrong, mounted, contract).some(
        (f) => f.defect === 'CONTROL_AUTHORITY_BINDING_MISMATCH'
      )
    );
  }
  const orphan = { ...controls[0], binding: 'POST /api/v1/release-authority/not-mounted' };
  assert.ok(
    checkControlPlaneBindings([...real, orphan], mounted, contract).some(
      (f) => f.defect === 'CONTROL_ENTRY_NOT_MOUNTED'
    )
  );
  assert.ok(
    checkControlPlaneBindings(real, new Set([...mounted, orphan.binding]), contract).some(
      (f) => f.defect === 'CONTROL_ROUTE_UNBOUND'
    )
  );
  const widened = real.map((e) =>
    e.catalogue_operation_id === 'release.control.admit_manifest' ? { ...e, deny_only: false } : e
  );
  assert.ok(
    checkControlPlaneBindings(widened, mounted, contract).some(
      (f) => f.defect === 'LEGACY_CONTROL_NOT_DENY_ONLY'
    )
  );
  const scratch = mkdtempSync(join(tmpdir(), 'p2-catalogue-gate-'));
  try {
    const entriesPath = join(scratch, 'entries.ts');
    const source = readFileSync(resolve(ROOT, ENTRIES_RELATIVE_PATH), 'utf8');
    writeFileSync(
      entriesPath,
      source.replace(
        "extra_authority: 'LIVE_RELEASE_OWNER'",
        "extra_authority: 'FIRST_SCHOOL_AND_PROVISION_GRANT'"
      )
    );
    assert.equal(
      main(['--entries', entriesPath]),
      1,
      'the existing CLI gate enforces the authority pair'
    );
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('SEC-127 dual-use prerequisites are exact, closed and remain boot prerequisites', () => {
  const real = loadCatalogueEntries(resolve(ROOT, ENTRIES_RELATIVE_PATH), ROOT);
  const mounted = loadInventoryBindings(resolve(ROOT, INVENTORY_RELATIVE_PATH));
  const contract = loadControlPlaneContract(ROOT);
  const dualBindings = [
    'POST /api/v1/auth/web-session/elevate',
    'POST /api/v1/auth/web-session/mfa/challenge',
    'POST /api/v1/auth/web-session/mfa/verify',
  ];
  const dualFields = {
    operation_class: 'AUTHENTICATION_BFF',
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    idempotency: 'INTENT_ID',
    effect_class: 'ZERO_OR_ONE',
    boot_rule: 'TCB_ONLY',
  };
  assert.deepEqual(checkControlPlaneBindings(real, mounted, contract), []);
  for (const binding of dualBindings) {
    for (const [field, value] of Object.entries(dualFields)) {
      const target = real.find((e) => e.binding === binding);
      assert.equal(target[field], value);
      for (const wrong of ['RELEASE_CONTROL', 'READ', 'WRITE', 'CONTROL_PLANE', 'NONE', undefined]) {
        if (wrong === value) continue;
        const mutated = real.map((e) => e === target ? { ...e, [field]: wrong } : e);
        assert.ok(checkControlPlaneBindings(mutated, mounted, contract).some(
          (f) => f.defect === 'CONTROL_ENTRY_CONTRACT_MISMATCH' && f.subject === `${binding}:${field}`
        ));
      }
    }
    const removed = {
      ...contract,
      prerequisites: contract.prerequisites.filter(([method, path]) => `${method} ${path}` !== binding),
    };
    assert.ok(checkControlPlaneBindings(real, mounted, removed).some(
      (f) => f.defect === 'DUAL_USE_PREREQUISITE_MISSING' && f.subject === binding
    ));
  }
  for (const [method, path] of contract.routes) {
    const binding = `${method} ${path}`;
    for (const field of ['operation_class', 'scope_kind', 'authentication_class']) {
      const mutated = real.map((e) => e.binding === binding ? { ...e, [field]: dualFields[field] } : e);
      assert.ok(checkControlPlaneBindings(mutated, mounted, contract).some(
        (f) => f.defect === 'CONTROL_ENTRY_CONTRACT_MISMATCH' && f.subject === `${binding}:${field}`
      ));
    }
  }
  const fourth = 'POST /api/v1/auth/web-session/mfa/fourth';
  const extra = {
    ...real.find((e) => e.binding === dualBindings[0]),
    catalogue_operation_id: 'auth.bff.fourth',
    binding: fourth,
  };
  assert.ok(checkControlPlaneBindings([...real, extra], new Set([...mounted, fourth]), contract).some(
    (f) => f.defect === 'CONTROL_ENTRY_NOT_MOUNTED'
  ));
  const widened = { ...contract, prerequisites: [...contract.prerequisites, ['POST', fourth.slice(5)]] };
  assert.ok(checkControlPlaneBindings([...real, extra], new Set([...mounted, fourth]), widened).some(
    (f) => f.defect === 'DUAL_USE_PREREQUISITE_UNEXPECTED' && f.subject === fourth
  ));
});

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

const KINDS = [
  'BOOTSTRAP',
  'HEALTH',
  'VERSION_POLICY',
  'LEAD',
  'AUTHENTICATION',
  'CALLBACK',
  'RECONCILIATION',
  'EMERGENCY_DISABLE',
];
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
  assert.deepEqual(verdict.failures, [
    { defect: 'UNMAPPED_ROUTE', subject: 'DELETE /api/v1/brand-new' },
  ]);
});

test('G2.1 a baseline row that is now mapped or gone fails so the baseline only shrinks', () => {
  const mapped = [...entries, entry('known', 'POST /api/v1/known-unmapped')];
  assert.deepEqual(defects(checkReleaseCatalogue(mapped, inventory, baseline)), [
    'STALE_UNMAPPED_BASELINE',
  ]);
  const gone = new Set(entries.map((e) => e.binding));
  assert.deepEqual(defects(checkReleaseCatalogue(entries, gone, baseline)), [
    'STALE_UNMAPPED_BASELINE',
  ]);
});

test('G2.1 without a baseline the old report-only behaviour is unchanged (unit callers)', () => {
  assert.deepEqual(checkReleaseCatalogue(entries, inventory).failures, []);
});

test('G2.1 a missing baseline file is an error, never an empty baseline', () => {
  assert.throws(
    () => loadUnmappedBaseline(resolve(ROOT, 'backend/does-not-exist.baseline')),
    /unmapped baseline/
  );
});

test('G2.1 the committed baseline equals the real unmapped route set exactly', () => {
  const bindings = loadInventoryBindings(resolve(ROOT, INVENTORY_RELATIVE_PATH));
  const real = loadCatalogueEntries(resolve(ROOT, ENTRIES_RELATIVE_PATH), ROOT);
  const committed = loadUnmappedBaseline(resolve(ROOT, UNMAPPED_BASELINE_RELATIVE_PATH));
  const verdict = checkReleaseCatalogue(real, bindings, committed);
  assert.deepEqual(verdict.failures, []);
  assert.equal(verdict.unmapped_count, committed.size);
  const lines = readFileSync(resolve(ROOT, UNMAPPED_BASELINE_RELATIVE_PATH), 'utf8')
    .trimEnd()
    .split('\n');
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

test('G2.1 --tighten refuses to grow the baseline and still shrinks it', () => {
  const root = mkdtempSync(join(tmpdir(), 'release-catalogue-tighten-'));
  try {
    mkdirSync(join(root, 'backend'));
    symlinkSync(resolve(ROOT, 'backend/node_modules'), join(root, 'backend/node_modules'));
    symlinkSync(resolve(ROOT, 'backend/src'), join(root, 'backend/src'));
    mkdirSync(join(root, 'supabase'));
    symlinkSync(resolve(ROOT, 'supabase/functions'), join(root, 'supabase/functions'));
    const baselinePath = join(root, UNMAPPED_BASELINE_RELATIVE_PATH);
    // Hermetic: the baseline is the tree's own unmapped set, so the test proves
    // refusal-on-growth whatever the committed baseline currently holds.
    const realEntries = loadCatalogueEntries(resolve(ROOT, ENTRIES_RELATIVE_PATH), ROOT);
    const realInventory = loadInventoryBindings(resolve(ROOT, INVENTORY_RELATIVE_PATH));
    const unmapped = checkReleaseCatalogue(realEntries, realInventory).unmapped;
    writeFileSync(baselinePath, unmapped.map((b) => `${b}\n`).join(''));
    const before = readFileSync(baselinePath, 'utf8');
    const doc = JSON.parse(readFileSync(resolve(ROOT, INVENTORY_RELATIVE_PATH), 'utf8'));
    const withInventory = (operations) => {
      const path = join(root, 'inventory.json');
      writeFileSync(path, JSON.stringify({ ...doc, operations }));
      return path;
    };
    const tighten = (inventory) =>
      main([
        '--root',
        root,
        '--entries',
        resolve(ROOT, ENTRIES_RELATIVE_PATH),
        '--inventory',
        inventory,
        '--tighten',
        '--json',
      ]);
    const grown = withInventory([
      ...doc.operations,
      { id: 'backend:DELETE /api/v1/brand-new-unmapped', surface: 'backend-http' },
    ]);
    assert.throws(() => tighten(grown), /--tighten refused: 1 new unmapped route/);
    assert.equal(
      readFileSync(baselinePath, 'utf8'),
      before,
      'a refused --tighten leaves the baseline untouched'
    );

    const first = before.split('\n')[0];
    assert.ok(first, 'the committed baseline has a row to shrink');
    const shrunk = withInventory(doc.operations.filter((op) => op.id !== `backend:${first}`));
    const original = process.stdout.write.bind(process.stdout);
    process.stdout.write = () => true;
    try {
      tighten(shrunk);
    } finally {
      process.stdout.write = original;
    }
    assert.equal(readFileSync(baselinePath, 'utf8'), before.slice(first.length + 1));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
