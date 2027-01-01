/**
 * The programme drafter choice entries: one per route, carried unchanged, on no release
 * list, and refused by a restricted runtime.
 */
import { authenticationClassFindings } from '../../common/release-operation-authentication-class.helper';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import {
  reachableIds,
  releaseLists,
} from '../release-catalogue-excluded-family.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { PROGRAMME_CHOICE_CATALOGUE_ENTRIES as entries } from './academic-programme-choices.entries';

const reachable = reachableIds(RELEASE_CATALOGUE_ENTRIES, releaseLists());

describe('programme drafter choice release-catalogue entries', () => {
  it('passes the entry rules', () => {
    expect(entries).toHaveLength(2);
    expect(entries.flatMap(validateCatalogueEntry)).toEqual([]);
    expect(authenticationClassFindings(entries)).toEqual([]);
  });

  it('is carried unchanged by the shared catalogue and is on no release list', () => {
    for (const entry of entries) {
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (other) =>
            other.catalogue_operation_id === entry.catalogue_operation_id ||
            other.binding === entry.binding,
        ),
      ).toEqual([entry]);
      expect(reachable.has(entry.catalogue_operation_id)).toBe(false);
    }
  });

  it.each(entries.map((entry) => entry.binding))(
    'a restricted runtime refuses %s, with every release list admitted too',
    (binding) => {
      const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
      for (const admitted of [new Set<string>(), reachable]) {
        expect(decideCatalogueGate({ binding, index, admitted })).toMatchObject(
          {
            allow: false,
            code: 'RELEASE.OPERATION.DISABLED',
            reason: 'NOT_ADMITTED',
          },
        );
      }
    },
  );
});
