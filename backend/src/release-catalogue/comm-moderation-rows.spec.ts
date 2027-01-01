import {
  buildGateIndex,
  decideCatalogueGate,
} from './release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

/** Feature 09 FR-024.b, FR-024.c: catalogued DISABLED (deny-only), one row per
 * moderation route. */
describe('the moderation catalogue rows', () => {
  const rows = RELEASE_CATALOGUE_ENTRIES.filter((row) =>
    row.requirement_id.startsWith('BP-COMMS-MODERATION-'),
  );

  it('holds the nine routes, each deny-only and on manifest admission only', () => {
    expect(rows).toHaveLength(9);
    for (const row of rows) {
      expect(row.binding).toContain(' /api/v1/communication/moderation/');
      expect(row.deny_only).toBe(true);
      expect(row.boot_rule).toBeUndefined();
      expect(row.control_plane).toBeUndefined();
      expect(row.gates).toContain('manifest-admission');
    }
  });

  it('refuses every route while no manifest admits its id', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    for (const { binding } of rows)
      expect(
        decideCatalogueGate({ binding, index, admitted: new Set<string>() }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
  });
});
