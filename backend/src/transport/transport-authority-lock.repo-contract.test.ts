import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * BPA-TRANSPORT custody-lock repository half: the SQL fixture bundled with
 * transport-authority-lock.spec.ts must be byte-identical to the PostgreSQL
 * proof's fixture under supabase/migrations/tests/fixtures, so the statement the
 * unit spec asserts is the statement the database proof runs.
 *
 * The canonical backend receipt mounts only backend/ (INV-VERIFY-010), so this
 * comparison lives here, in a *.repo-contract.test.ts run on the host by gate
 * [84], and both files are read unconditionally: an absent file throws instead
 * of skipping (INV-VERIFY-096).
 */

const REPO_ROOT = join(__dirname, '../../..');
const BUNDLED = join(__dirname, 'fixtures', 'bpa_transport_authority_lock.sql');
const PROOF = join(
  REPO_ROOT,
  'supabase/migrations/tests/fixtures/bpa_transport_authority_lock.sql',
);

describe('transport authority lock fixture matches the PostgreSQL proof', () => {
  it('the bundled copy is the proof fixture, byte for byte', () => {
    expect(readFileSync(BUNDLED, 'utf8')).toBe(readFileSync(PROOF, 'utf8'));
  });
});
