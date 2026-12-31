/**
 * The calls of the academic set-up and role-grant screens each have one
 * DISABLED release-catalogue entry, carried unchanged by the shared catalogue.
 */
import { authenticationClassFindings } from '../../common/release-operation-authentication-class.helper';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import {
  reachableIds,
  releaseLists,
} from '../release-catalogue-excluded-family.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { ACADEMIC_SCREEN_CATALOGUE_ENTRIES as entries } from './academic-screen-calls.entries';

describe('academic screen calls release-catalogue entries', () => {
  it('passes the entry and authentication-class rules under its own id', () => {
    expect(entries).toHaveLength(6);
    expect(entries.flatMap(validateCatalogueEntry)).toEqual([]);
    expect(authenticationClassFindings(entries)).toEqual([]);
    for (const entry of entries) {
      expect(entry.requirement_id).toBe(entry.catalogue_operation_id);
      expect(entry.acceptance_ids).toEqual([entry.catalogue_operation_id]);
    }
  });

  it('is carried unchanged by the shared catalogue, no id or binding twice', () => {
    for (const entry of entries) {
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (other) =>
            other.catalogue_operation_id === entry.catalogue_operation_id ||
            other.binding === entry.binding,
        ),
      ).toEqual([entry]);
    }
  });

  it('is on no release list and refused while nothing admits it', () => {
    const reachable = reachableIds(RELEASE_CATALOGUE_ENTRIES, releaseLists());
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    for (const entry of entries) {
      expect(reachable.has(entry.catalogue_operation_id)).toBe(false);
      expect(
        decideCatalogueGate({
          binding: entry.binding,
          index,
          admitted: new Set(),
        }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
    }
  });
});
