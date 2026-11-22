import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  APPLIED_THROUGH,
  PENDING_LEDGER_CHILDREN,
} from './live-cascade-pending-ledger.helper';

/**
 * Cascade-drift repository half: every pending ledger entry must be backed by
 * its own migration under supabase/migrations, which declares the compound
 * (cohort_grade_level_id, tenant_id) cascade to grade_levels.
 *
 * The canonical backend receipt mounts only backend/ (INV-VERIFY-010), so this
 * read lives here, in a *.repo-contract.test.ts run on the host by gate [84],
 * and each migration is read unconditionally: an absent file throws instead of
 * skipping, which is what the previous `existsSync(migrationsDir)) return` did
 * in the mount (INV-VERIFY-097). The in-mount ordering assertion stays in
 * live-cascade-children.helper.spec.ts.
 */

const REPO_ROOT = join(__dirname, '../../..');
const MIGRATIONS_DIR = join(REPO_ROOT, 'supabase/migrations');

describe('each pending cascade entry is backed by its own migration', () => {
  it('the named migration sits after the ledger and declares the compound cascade', () => {
    expect(Object.keys(PENDING_LEDGER_CHILDREN).length).toBeGreaterThan(0);
    for (const [table, file] of Object.entries(PENDING_LEDGER_CHILDREN)) {
      expect(file.slice(0, 14) > APPLIED_THROUGH).toBe(true);
      const sql = readFileSync(join(MIGRATIONS_DIR, file), 'utf8');
      expect(sql).toMatch(
        new RegExp(
          `ALTER TABLE public\\.${table} ADD CONSTRAINT \\w+\\s+` +
            'FOREIGN KEY \\(cohort_grade_level_id, tenant_id\\)\\s+' +
            'REFERENCES public\\.grade_levels \\(id, tenant_id\\) ON DELETE CASCADE',
        ),
      );
    }
  });
});
