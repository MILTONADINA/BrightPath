import {
  compiledRoutesOf,
  loadAppModule,
} from '../common/testing/app-module-routes.spec-helper';
import { APPROVER_NOMINATION_CATALOGUE_ENTRIES } from '../release-catalogue/fragments/approver-nominations.entries';

/** feature-30 FR-039: the application serves the three naming routes. */
jest.setTimeout(300_000);

describe('the approver naming routes of the application (FR-039)', () => {
  it('are compiled from the application module, each catalogued', () => {
    const served = compiledRoutesOf(loadAppModule())
      .map((route) => route.binding)
      .filter((binding) => binding.includes('/approvers'));
    expect(served.sort()).toEqual(
      APPROVER_NOMINATION_CATALOGUE_ENTRIES.map((row) => row.binding).sort(),
    );
  });
});
