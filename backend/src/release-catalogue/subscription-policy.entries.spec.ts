import { decideCatalogueGate } from './release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

/** J201 (PROVISIONAL): the four rows stay refused in a release-restricted runtime. */
describe('platform subscription policy catalogue rows', () => {
  const rows = RELEASE_CATALOGUE_ENTRIES.filter((e) =>
    e.catalogue_operation_id.startsWith('platform.subscription_policy.'),
  );
  const index = new Map(rows.map((e) => [e.binding, e]));

  it('lists four rows, all under the pending requirement', () => {
    expect(rows).toHaveLength(4);
  });

  it.each(rows.map((e) => [e.catalogue_operation_id, e]))(
    '%s is refused even when its id is admitted',
    (id, row) => {
      expect(
        decideCatalogueGate({
          binding: row.binding,
          index,
          admitted: new Set([id]),
        }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
    },
  );
});
