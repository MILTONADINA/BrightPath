/**
 * J130: one exact DISABLED release-catalogue entry for the appointment pickers,
 * carried unchanged by the shared catalogue and on no release list.
 */
import 'reflect-metadata';
import { authenticationClassFindings } from '../../common/release-operation-authentication-class.helper';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { SecurityRoundOptionsController } from '../../security-ops/security-round-options.controller';
import { discoverReleaseControllers } from '../adr007-release-inventory.helper';
import { handlerBindings } from '../release-catalogue-binding.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import {
  reachableIds,
  releaseLists,
} from '../release-catalogue-excluded-family.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { SECURITY_ROUND_OPTION_CATALOGUE_ENTRIES } from './security-round-options.entries';

const [entry] = SECURITY_ROUND_OPTION_CATALOGUE_ENTRIES;

describe('J130 appointment pickers release-catalogue entry', () => {
  it('names the one mounted route and passes the catalogue rules', () => {
    const mounted = discoverReleaseControllers([
      SecurityRoundOptionsController,
    ]).flatMap((controller) =>
      controller.handlers.flatMap((handler) =>
        handlerBindings(controller.metatype, handler),
      ),
    );
    expect(mounted).toEqual([entry.binding]);
    expect(validateCatalogueEntry(entry)).toEqual([]);
    expect(authenticationClassFindings([entry])).toEqual([]);
  });

  it('is carried unchanged by the shared catalogue, once', () => {
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter(
        (e) =>
          e.catalogue_operation_id === entry.catalogue_operation_id ||
          e.binding === entry.binding,
      ),
    ).toEqual([entry]);
  });

  it('is selected by no release list and refused with nothing admitted', () => {
    const reachable = reachableIds(RELEASE_CATALOGUE_ENTRIES, releaseLists());
    expect(reachable.size).toBeGreaterThan(0);
    expect(reachable.has(entry.catalogue_operation_id)).toBe(false);
    expect(
      decideCatalogueGate({
        binding: entry.binding,
        index: buildGateIndex(RELEASE_CATALOGUE_ENTRIES),
        admitted: new Set(),
      }),
    ).toMatchObject({
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'NOT_ADMITTED',
    });
  });
});
