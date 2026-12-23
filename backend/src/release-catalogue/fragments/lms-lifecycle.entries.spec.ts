/** The other LMS lifecycle routes are catalogued DISABLED, row for row. */
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { LMS_LIFECYCLE_CATALOGUE_ENTRIES as ROWS } from './lms-lifecycle.entries';

const ids = ROWS.map((row) => row.catalogue_operation_id);

describe('the LMS lifecycle catalogue rows', () => {
  it('pass the validator and are the same in the catalogue the release reads', () => {
    expect(ROWS).toHaveLength(28);
    expect(ROWS.flatMap(validateCatalogueEntry)).toEqual([]);
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter((row) =>
        ids.includes(row.catalogue_operation_id),
      ),
    ).toEqual(ROWS);
  });

  it('refuses every row while no manifest admits its id', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    for (const { binding } of ROWS)
      expect(
        decideCatalogueGate({ binding, index, admitted: new Set<string>() }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
  });
});
