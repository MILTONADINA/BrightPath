import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import { FINANCE_BINDINGS } from './release-catalogue-finance-bindings.helper';

/**
 * E5 (ADR-007 finance journey), repository half: each finance release-catalogue
 * entry's acceptance_ids are the acceptance ids of its row in
 * docs/product/PRODUCT_REQUIREMENT_REGISTER.csv.
 *
 * The canonical backend receipt mounts only backend/ (INV-VERIFY-010), so this
 * cross-tree agreement lives here, in a *.repo-contract.test.ts run by gate
 * [84] on the host, where an absent register throws instead of skipping
 * (INV-VERIFY-097). The in-mount shape half is
 * release-catalogue-finance-bindings.spec.ts.
 */

const REPO_ROOT = join(__dirname, '../../..');
const REGISTER = join(
  REPO_ROOT,
  'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
);

/**
 * requirement_id -> acceptance_ids of the register. The register is a plain
 * CSV (no quoted fields, no comma inside acceptance_ids), so a split is exact.
 */
function registerAcceptanceIds(): Map<string, string[]> {
  const [header, ...lines] = readFileSync(REGISTER, 'utf8')
    .trim()
    .split(/\r?\n/);
  const columns = header.split(',');
  const requirement = columns.indexOf('requirement_id');
  const acceptance = columns.indexOf('acceptance_ids');
  expect(requirement).toBeGreaterThanOrEqual(0);
  expect(acceptance).toBeGreaterThanOrEqual(0);
  const out = new Map<string, string[]>();
  for (const line of lines) {
    const cells = line.split(',');
    out.set(cells[requirement], cells[acceptance].split('|'));
  }
  return out;
}

const REGISTER_ACCEPTANCE = registerAcceptanceIds();
const BY_BINDING = new Map(
  RELEASE_CATALOGUE_ENTRIES.map((entry) => [entry.binding, entry]),
);

describe('E5 finance bindings agree with the product requirement register', () => {
  it('BP-RELEASE-AC-005 each finance entry carries the register acceptance ids of its row', () => {
    // 44 + 6 (batch 40): the F18 plan-referral, sponsorship and sponsor-credit bindings.
    expect(FINANCE_BINDINGS.length).toBe(50);
    for (const row of FINANCE_BINDINGS) {
      const entry = BY_BINDING.get(row.binding);
      expect(entry).toBeDefined();
      const expected = REGISTER_ACCEPTANCE.get(entry!.requirement_id);
      expect({
        id: entry!.catalogue_operation_id,
        registerRow: expected === undefined,
      }).toEqual({
        id: entry!.catalogue_operation_id,
        registerRow: false,
      });
      expect(entry!.acceptance_ids).toEqual(expected);
      expect(entry!.acceptance_ids.length).toBeGreaterThan(0);
      expect(validateCatalogueEntry(entry!)).toEqual([]);
    }
  });
});
