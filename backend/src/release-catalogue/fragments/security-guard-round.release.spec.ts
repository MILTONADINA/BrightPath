/** The four rows are refusing, on their own ids, and copied unchanged. */
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { SECURITY_GUARD_ROUND_CATALOGUE_ENTRIES as ROWS } from './security-guard-round.entries';

describe('the guard-round rows (PENDING REGISTRATION)', () => {
  it('are copied into the registry unchanged and admit nothing', () => {
    expect(ROWS).toHaveLength(4);
    for (const row of ROWS) {
      expect(row.deny_only).toBe(true);
      expect(RELEASE_CATALOGUE_ENTRIES).toContainEqual(row);
    }
  });
});
