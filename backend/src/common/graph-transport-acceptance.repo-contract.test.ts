import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * BPA-TRANSPORT repository half: the migration copy bundled with the acceptance
 * spec must be byte-identical to
 * supabase/migrations/20261020000100_bpa_transport.sql, so the in-mount
 * assertions in graph-transport-acceptance.spec.ts (RLS enabled, client role
 * revoked, no sensitive field) describe the migration the repository ships.
 *
 * The canonical backend receipt mounts only backend/ (INV-VERIFY-010), so this
 * comparison lives here, in a *.repo-contract.test.ts run on the host by gate
 * [84], where the migration is read unconditionally: an absent file throws
 * instead of skipping (INV-VERIFY-097).
 */

const REPO_ROOT = join(__dirname, '../../..');
const LIVE_MIGRATION = join(
  REPO_ROOT,
  'supabase/migrations/20261020000100_bpa_transport.sql',
);
const BUNDLED_MIGRATION = join(
  __dirname,
  'fixtures/20261020000100_bpa_transport.sql',
);

describe('transport migration bundle matches the repository migration', () => {
  it('the bundled copy is the live migration, byte for byte', () => {
    expect(readFileSync(BUNDLED_MIGRATION, 'utf8')).toBe(
      readFileSync(LIVE_MIGRATION, 'utf8'),
    );
  });
});
