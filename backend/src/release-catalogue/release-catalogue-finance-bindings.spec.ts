import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import {
  FINANCE_ADJUSTMENTS_BINDINGS,
  FINANCE_BINDINGS,
  FINANCE_COLLECTION_BINDINGS,
} from './release-catalogue-finance-bindings.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from './release-catalogue-gate.helper';

/**
 * E5 (ADR-007 finance journey): every binding the feature-18 and feature-19
 * finance catalogues declare is a typed release-catalogue entry that names its
 * real requirement row.
 *
 * Listing is not enabling. Each entry still needs an activated manifest that
 * admits its exact catalogue_operation_id, so the global ReleaseOperationGuard
 * keeps answering 404 RELEASE.OPERATION.DISABLED and every release-restricted
 * runtime keeps refusing a staging boot policy (INV-AUTHZ-045).
 *
 * The entries' acceptance_ids must also equal the register row's acceptance
 * ids. That register is docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, which
 * the canonical backend mount does not carry (INV-VERIFY-097), so the
 * agreement is asserted by release-catalogue-finance-bindings.repo-contract
 * .test.ts at gate [84]; this spec proves the in-mount half: the entries, their
 * rows, the generated inventory and the acceptance-id shape.
 */

const INVENTORY_PATH = join(__dirname, '../../operation-catalogue.json');

function inventoryBindings(): Set<string> {
  const doc = JSON.parse(readFileSync(INVENTORY_PATH, 'utf8')) as {
    operations: { id: string }[];
  };
  return new Set(doc.operations.map((op) => op.id));
}

const INVENTORY_BINDINGS = inventoryBindings();

const feature18 = FINANCE_ADJUSTMENTS_BINDINGS;
const feature19 = FINANCE_COLLECTION_BINDINGS;

const FINANCE_IDS = new Set(FINANCE_BINDINGS.map((row) => row.id));
const FINANCE_ENTRIES = RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
  FINANCE_IDS.has(entry.catalogue_operation_id),
);
const BY_BINDING = new Map(
  RELEASE_CATALOGUE_ENTRIES.map((entry) => [entry.binding, entry]),
);

describe('E5 finance bindings in the typed release catalogue', () => {
  it('FR-007 every declared finance binding has exactly one entry over the generated inventory', () => {
    expect(feature18.length).toBe(23);
    expect(feature19.length).toBe(21);
    expect(FINANCE_BINDINGS.length).toBe(44);
    for (const row of FINANCE_BINDINGS) {
      expect({
        binding: row.binding,
        inInventory: INVENTORY_BINDINGS.has(`backend:${row.binding}`),
      }).toEqual({
        binding: row.binding,
        inInventory: true,
      });
      expect({
        id: row.id,
        binding: BY_BINDING.get(row.binding)?.catalogue_operation_id,
      }).toEqual({
        id: row.id,
        binding: row.id,
      });
    }
    expect(FINANCE_ENTRIES.length).toBe(44);
    expect(new Set(FINANCE_ENTRIES.map((entry) => entry.binding)).size).toBe(
      44,
    );
  });

  it('FR-007 each finance entry carries its catalogue requirement row, never BP-RELEASE-TCB-001', () => {
    expect(Array.from(FINANCE_BINDINGS).length).toBeGreaterThan(0);
    for (const row of FINANCE_BINDINGS) {
      const entry = BY_BINDING.get(row.binding)!;
      expect({
        id: entry.catalogue_operation_id,
        requirement: entry.requirement_id,
      }).toEqual({ id: row.id, requirement: row.requirement });
      expect(entry.requirement_id).not.toBe('BP-RELEASE-TCB-001');
    }
  });

  it('BP-RELEASE-AC-005 each finance entry carries a non-empty acceptance-id shape', () => {
    expect(Array.from(FINANCE_BINDINGS).length).toBeGreaterThan(0);
    for (const row of FINANCE_BINDINGS) {
      const entry = BY_BINDING.get(row.binding)!;
      expect(Array.isArray(entry.acceptance_ids)).toBe(true);
      expect(entry.acceptance_ids.length).toBeGreaterThan(0);
      for (const acceptance of entry.acceptance_ids) {
        expect(typeof acceptance).toBe('string');
        expect(acceptance).not.toBe('');
      }
      expect(validateCatalogueEntry(entry)).toEqual([]);
    }
  });

  it('US-39.3 a listed finance operation is still denied until a manifest admits its exact id', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    expect(Array.from(FINANCE_BINDINGS).length).toBeGreaterThan(0);
    for (const row of FINANCE_BINDINGS) {
      expect(
        decideCatalogueGate({
          binding: row.binding,
          index,
          admitted: new Set(),
        }),
      ).toMatchObject({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        reason: 'NOT_ADMITTED',
      });
      expect(
        decideCatalogueGate({
          binding: row.binding,
          index,
          admitted: new Set([row.id]),
        }),
      ).toMatchObject({
        allow: true,
        catalogue_operation_id: row.id,
        via: 'MANIFEST',
      });
    }
  });

  it('FR-008 deleting one finance mapping makes its binding unlisted again', () => {
    const removed = 'POST /api/v1/finance/fee-items';
    const entries = RELEASE_CATALOGUE_ENTRIES.filter(
      (entry) => entry.binding !== removed,
    );
    const verdict = decideCatalogueGate({
      binding: removed,
      index: buildGateIndex(entries),
      admitted: new Set(FINANCE_IDS),
    });
    expect(verdict).toMatchObject({
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'UNLISTED_BINDING',
    });
  });
});
