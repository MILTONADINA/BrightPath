import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * FR-021 / BP-BLUEPRINT-0050-R01..R03: two enrolments racing for one remaining seat
 * while the cohort is superseded yield at most one membership. The guard is DDL, so
 * this spec pins its shape; the race itself is proven by the migration replay gate.
 */
describe('FR-021 cohort capacity guard', () => {
  const sql = readFileSync(
    join(__dirname, '../../../supabase/migrations/20261110182419_31_academic_version_intents.sql'),
    'utf8',
  );

  it('counts active memberships across every version of the cohort identity', () => {
    expect(sql).toMatch(/c\.cohort_key = v_cohort_key/);
    expect(sql).toMatch(/m\.status = 'active'/);
  });

  it('takes the same per-cohort advisory lock the cohort supersede takes', () => {
    expect(sql).toContain("'academic_cohort:' || NEW.tenant_id::text || ':' || v_cohort_key::text");
  });

  it('refuses with a typed reason when no seat remains', () => {
    expect(sql).toContain("RAISE EXCEPTION 'academic.cohort_capacity_full'");
    expect(sql).toMatch(/BEFORE INSERT ON public\.enrolment_memberships/);
  });

  it('uses no dynamic SQL', () => {
    expect(sql).not.toMatch(/\bEXECUTE\s+(format|'|\$)/i);
    expect(sql).not.toMatch(/\bDO\s+\$\$/);
  });
});
