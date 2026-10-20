import {
  liveStudentSql,
  TERMINAL_STUDENT_STATUSES,
} from './boarding-live-student.sql';

/**
 * Every boarding-house reader guarded on `s.deleted_at IS NULL`, which catches
 * a DELETED student but not a WITHDRAWN, GRADUATED or TRANSFERRED one — those
 * go through transitionStudentStatus, which sets `current_status` and never
 * touches `deleted_at`. A graduating cohort therefore kept its house places
 * against a fixed capacity, and no writer existed that could free them.
 */
describe('liveStudentSql', () => {
  const text = (a = 's', b = 'x') => liveStudentSql(a, b).strings.join('');

  it('excludes soft-deleted students', () => {
    expect(text()).toContain('s.deleted_at IS NULL');
  });

  it('REGRESSION: excludes every terminal lifecycle status', () => {
    // Named unconditionally: a loop over a list that could be emptied would
    // make this test pass while the predicate excluded nothing at all.
    expect([...TERMINAL_STUDENT_STATUSES]).toEqual([
      'withdrawn',
      'graduated',
      'transferred',
    ]);
    const sql = text();
    expect(sql).toContain("'withdrawn'");
    expect(sql).toContain("'graduated'");
    expect(sql).toContain("'transferred'");
    expect(sql).toContain('NOT IN');
  });

  it('keeps a NULL current_status (never set) counted as live', () => {
    // Otherwise a tenant that never writes the column loses its whole roster.
    expect(text()).toContain('current_status IS NULL');
  });

  it('scopes the join to the same tenant', () => {
    expect(text('s', 'a')).toContain('s.tenant_id = a.tenant_id');
  });

  it('interpolates the aliases it is given', () => {
    // The aliases are the members of the closed STUDENT_ALIASES / ALLOCATION_ALIASES
    // sets in liveStudentSql; any other alias (such as `stu`) is refused by design.
    const sql = text('s', 'a');
    expect(sql).toContain('s.deleted_at IS NULL');
    expect(sql).toContain('s.tenant_id = a.tenant_id');
  });

  it('refuses an alias that is not a bare identifier', () => {
    // Prisma.raw is unparameterised by construction, so the only safe contract
    // is that these are compile-time literals. Assert it rather than trust it.
    expect(() => liveStudentSql('s; DROP TABLE students; --', 'a')).toThrow(
      /unsafe student alias identifier "s; DROP TABLE students; --"/,
    );
    expect(() => liveStudentSql('s', '1)')).toThrow(
      /unsafe allocation alias identifier "1\)"/,
    );
  });
});
