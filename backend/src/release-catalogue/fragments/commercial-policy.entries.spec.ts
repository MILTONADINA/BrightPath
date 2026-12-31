import 'reflect-metadata';
import { LIST_A_OPERATION_IDS } from '../../auth/role-grants/first-school-role.catalogue';
import { CommercialPolicyController } from '../../commercial-policies/commercial-policy.controller';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { discoverReleaseControllers } from '../adr007-release-inventory.helper';
import { handlerBindings } from '../release-catalogue-binding.helper';
import {
  reachableIds,
  releaseLists,
} from '../release-catalogue-excluded-family.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { COMMERCIAL_POLICY_CATALOGUE_ENTRIES as ROWS } from './commercial-policy.entries';

/** J136 AC3: catalogued DISABLED, one row per mounted route. */
jest.setTimeout(120_000);

const ids = ROWS.map((row) => row.catalogue_operation_id);
const mounted = discoverReleaseControllers([CommercialPolicyController])
  .flatMap((controller) =>
    controller.handlers.flatMap((handler) =>
      handlerBindings(controller.metatype, handler),
    ),
  )
  .sort();

describe('the cancellation policy catalogue rows', () => {
  it('holds one row for every mounted route, and no other', () => {
    expect(mounted).toHaveLength(4);
    expect(ROWS.map((row) => row.binding).sort()).toEqual(mounted);
    expect(ROWS.flatMap(validateCatalogueEntry)).toEqual([]);
  });

  it('is the same, row for row, in the catalogue the release reads', () => {
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter((row) =>
        ids.includes(row.catalogue_operation_id),
      ),
    ).toEqual(ROWS);
    for (const row of ROWS)
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (other) => other.binding === row.binding,
        ),
      ).toHaveLength(1);
  });

  it('cites a pending requirement on no release list', () => {
    expect(new Set(ROWS.map((row) => row.requirement_id))).toEqual(
      new Set(['BP-TENANT-CANCEL-POLICY-001']),
    );
    expect(LIST_A_OPERATION_IDS).not.toContain('BP-TENANT-CANCEL-POLICY-001');
    const reachable = reachableIds(RELEASE_CATALOGUE_ENTRIES, releaseLists());
    expect(ids.filter((id) => reachable.has(id))).toEqual([]);
    for (const row of ROWS) expect(row.boot_rule).toBeUndefined();
  });

  it('refuses every row while no manifest admits its id', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    for (const { binding } of ROWS)
      expect(
        decideCatalogueGate({ binding, index, admitted: new Set<string>() }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
  });
});
