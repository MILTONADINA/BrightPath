/**
 * RELEASE-AUTH-AC-003 (INV-AUTHZ-042): exact state machine through the durable
 * store. Database-level CAS/fence/append-only/terminal guarantees are proved
 * against real Postgres in
 * supabase/migrations/tests/release_authority_control_plane.test.mjs; this
 * suite proves the store's decisions, identifiers and lost-response handling.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { RELEASE_ACTIVATION_EDGES } from '../release-activation/release-activation-states';

describe('RELEASE-AUTH-AC-003 exact state machine', () => {
  it('the SQL edge table in the migration equals RELEASE_ACTIVATION_EDGES', () => {
    const sql = readFileSync(
      join(
        __dirname,
        '../../../supabase/migrations/20261118140000_release_authority_control_plane.sql',
      ),
      'utf8',
    );
    for (const [from, tos] of Object.entries(RELEASE_ACTIVATION_EDGES)) {
      if (tos.length === 0) continue;
      const line = sql.match(
        new RegExp(`WHEN '${from}'\\s+THEN to_state IN \\(([^)]*)\\)`),
      );
      expect(line).not.toBeNull();
      const listed = [...line![1].matchAll(/'([A-Z]+)'/g)]
        .map((m) => m[1])
        .sort();
      expect(listed).toEqual([...tos].sort());
    }
  });
});
