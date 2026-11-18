import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * FR-005 database-level proof (test time, no live Postgres): the reservation
 * table declares a gist exclusion constraint so concurrent publishers cannot
 * commit overlapping room, staff or cohort claims.
 */
describe('FR-005 exclusion constraint is declared in SQL', () => {
  const sql = readFileSync(
    join(
      __dirname,
      '../../../supabase/migrations/20261110124353_timetable_versions_tables.sql',
    ),
    'utf8',
  );

  it('FR-005 EXCLUDE USING gist covers tenant, kind, resource and range while the claim is live', () => {
    const body = sql.slice(sql.indexOf('CREATE TABLE IF NOT EXISTS public.timetable_reservations'));
    expect(body).toContain('CONSTRAINT timetable_reservations_no_overlap EXCLUDE USING gist');
    expect(body).toContain('tenant_id WITH =');
    expect(body).toContain('resource_kind WITH =');
    expect(body).toContain('resource_id WITH =');
    expect(body).toContain('during WITH &&');
    expect(body).toContain('WHERE (released_at IS NULL)');
    expect(body).toContain('ENABLE ROW LEVEL SECURITY');
  });
});
