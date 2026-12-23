import { Module } from '@nestjs/common';
import { LIST_A_OPERATION_IDS } from '../auth/role-grants/first-school-role.catalogue';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { compiledRoutesOf } from '../common/testing/app-module-routes.spec-helper';
import { FinanceGovernanceController } from '../finance/finance-governance.controller';
import { FINANCE_GOVERNANCE_CATALOGUE_FRAGMENT } from '../finance/finance-governance.release-fragment';
import { ProcurementGovernanceController } from '../finance/procurement-governance.controller';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import {
  buildGateIndex,
  decideCatalogueGate,
} from './release-catalogue-gate.helper';

/**
 * Feature 19 FR-031/FR-032/FR-035 with FR-005 and FR-035-AC-5: the governed
 * finance routes are typed release-catalogue entries that are DISABLED. The
 * piece keeps a fragment; release-catalogue.entries.ts keeps a literal copy.
 */

@Module({
  controllers: [FinanceGovernanceController, ProcurementGovernanceController],
})
class GovernedModule {}

const FRAGMENT = FINANCE_GOVERNANCE_CATALOGUE_FRAGMENT;
const IDS = new Set(FRAGMENT.map((entry) => entry.catalogue_operation_id));
const LISTED = RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
  IDS.has(entry.catalogue_operation_id),
);

describe('FR-005 governed finance operations are listed and DISABLED', () => {
  it('FR-035-AC-5 the literal copy in the release catalogue equals the fragment', () => {
    expect(IDS.size).toBe(6);
    expect(LISTED).toEqual(FRAGMENT);
  });

  it('FR-035-AC-5 the listed entries name exactly the compiled governed routes', () => {
    const compiled = compiledRoutesOf(GovernedModule)
      .map((route) => route.binding)
      .sort();
    expect(compiled).toHaveLength(6);
    expect(LISTED.map((entry) => entry.binding).sort()).toEqual(compiled);
    for (const entry of LISTED)
      expect({
        id: entry.catalogue_operation_id,
        findings: validateCatalogueEntry(entry),
      }).toEqual({ id: entry.catalogue_operation_id, findings: [] });
  });

  it('FR-005 each listed operation is refused until a manifest admits it, and no first-release row carries it', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    const listA = new Set<string>(LIST_A_OPERATION_IDS);
    for (const entry of FRAGMENT) {
      expect(listA.has(entry.requirement_id)).toBe(false);
      expect(
        decideCatalogueGate({
          binding: entry.binding,
          index,
          admitted: new Set(),
        }),
      ).toMatchObject({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        reason: 'NOT_ADMITTED',
      });
    }
  });
});
