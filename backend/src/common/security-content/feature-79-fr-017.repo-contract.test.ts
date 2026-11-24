import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  GLOBAL_AC_CELLS,
  evaluateActivationApplicability,
} from '../graph-institution-model-policy-helper';

/**
 * Feature 79 FR-017 (features/feature-79-security-content-headers.md): the three
 * owned rows are `CONTROL_PREREQUISITE` rows whose `BP_GLOBAL_AC_001..012` cells
 * are `PENDING` and `013` is `APPLIES`; a `PENDING` cell blocks activation, so no
 * row may be reported `RELEASE-READY` until the LB-06 review replaces each cell
 * with `APPLIES` or `N/A:<decision-receipt-ref>`. Until then the implementation
 * must satisfy the cells as if they applied — including AC-008 WCAG 2.2 AA,
 * which is a rendered-surface obligation of the portal, not of backend/src.
 *
 * The register row is a governed repository file, so this lives in a
 * *.repo-contract.test.ts run on the host by gate [84] (INV-VERIFY-097).
 */

const REPO_ROOT = join(__dirname, '../../../..');
const REGISTER = join(
  REPO_ROOT,
  'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
);

const OWNED = [
  'BP-BLUEPRINT-0422-001',
  'BP-BLUEPRINT-0423-001',
  'BP-BLUEPRINT-0424-001',
] as const;

const CELLS = Array.from(
  { length: 13 },
  (_, index) => `BP_GLOBAL_AC_${String(index + 1).padStart(3, '0')}`,
);

function rows(): Map<string, Record<string, string>> {
  const lines = readFileSync(REGISTER, 'utf8').split(/\r?\n/);
  const header = (lines[0] ?? '').split(',');
  const found = new Map<string, Record<string, string>>();
  for (const line of lines.slice(1)) {
    const columns = line.split(',');
    if (columns.length !== header.length) continue;
    found.set(
      columns[3],
      Object.fromEntries(header.map((name, index) => [name, columns[index]])),
    );
  }
  return found;
}

describe('feature 79 FR-017 control-prerequisite applicability', () => {
  it('BP-BLUEPRINT-0422-001 BP-BLUEPRINT-0423-001 BP-BLUEPRINT-0424-001 BP-GLOBAL-AC-013 FR-017 NOT_PROVEN (AC-008 WCAG 2.2 AA evidence is a portal rendered-surface obligation outside backend/src, and each row\u2019s twelve PENDING cells await the LB-06 owner disposition, so no RELEASE-READY claim is possible): the three rows carry 001-012 PENDING and 013 APPLIES and the real activation gate refuses each of them', () => {
    const register = rows();
    for (const requirement of OWNED) {
      const row = register.get(requirement);
      expect({ requirement, present: row !== undefined }).toEqual({
        requirement,
        present: true,
      });
      expect(row?.record_kind).toBe('CONTROL_PREREQUISITE');
      const cells = Object.fromEntries(
        CELLS.map((cell) => [cell, row?.[cell]]),
      );
      expect(
        CELLS.filter(
          (cell) => !/^(PENDING|APPLIES|N\/A:\S+)$/.test(row?.[cell] ?? ''),
        ),
      ).toEqual([]);
      expect(
        CELLS.filter(
          (cell) => cell !== 'BP_GLOBAL_AC_013' && cells[cell] !== 'PENDING',
        ),
      ).toEqual([]);
      expect(cells.BP_GLOBAL_AC_013).toBe('APPLIES');

      // A PENDING cell blocks: the gate refuses the row before activation, and
      // it can only clear through a reviewed state, never by reading as absent.
      const verdict = evaluateActivationApplicability(cells);
      expect({ requirement, activatable: verdict.activatable }).toEqual({
        requirement,
        activatable: false,
      });
      expect(
        verdict.blockers
          .filter((blocker) => blocker.reason === 'PENDING')
          .map((blocker) => blocker.cell),
      ).toEqual([...GLOBAL_AC_CELLS]);
    }
  });
});
