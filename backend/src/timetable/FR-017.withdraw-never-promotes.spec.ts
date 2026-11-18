import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * FR-017 database-level proof (test time): timetable_version_withdraw records a
 * withdrawal fact and never inserts or promotes a timetable version.
 */
function functionBody(sql: string, name: string): string {
  const start = sql.indexOf(`FUNCTION public.${name}(`);
  expect(start).toBeGreaterThan(-1);
  const end = sql.indexOf('\n$$;', start);
  return sql.slice(start, end);
}

describe('FR-017 withdraw never promotes a version', () => {
  const sql = readFileSync(
    join(
      __dirname,
      '../../../supabase/migrations/20261110124354_timetable_versions_functions.sql',
    ),
    'utf8',
  );

  it('FR-017 the withdraw function inserts a withdrawal fact and no timetable version', () => {
    const body = functionBody(sql, 'timetable_version_withdraw');
    expect(body).toContain('INSERT INTO public.timetable_withdrawals');
    expect(body).not.toContain('INSERT INTO public.timetable_versions');
    expect(body).not.toMatch(/SET\s+state\s*=\s*'published'/);
    expect(body).not.toMatch(/version_id\s*=\s*v_new/);
  });

  it('FR-017 a due withdrawal clears the publication pointer instead of advancing it', () => {
    const body = functionBody(sql, 'timetable_apply_due_withdrawals');
    expect(body).toContain('SET version_id = NULL');
    expect(body).not.toContain('INSERT INTO public.timetable_versions');
  });
});
