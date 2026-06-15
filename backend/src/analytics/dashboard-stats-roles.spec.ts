import { DASHBOARD_STATS_ROLES } from './dashboard-stats-roles';
import { UserRole } from '../auth/roles.decorator';

describe('DASHBOARD_STATS_ROLES', () => {
  it('is a non-empty role list', () => {
    expect(Array.isArray(DASHBOARD_STATS_ROLES)).toBe(true);
    expect(DASHBOARD_STATS_ROLES.length).toBeGreaterThan(0);
  });

  it('includes the six management-tier roles that previously 403d on the native home dashboard', () => {
    expect(DASHBOARD_STATS_ROLES).toEqual(
      expect.arrayContaining([
        UserRole.OWNER,
        UserRole.REGISTRAR,
        UserRole.EXAM_OFFICER,
        UserRole.FINANCE,
        UserRole.LIBRARIAN,
        UserRole.COUNSELOR,
      ]),
    );
  });

  it('preserves the pre-existing admin/teacher/principal/school_admin access', () => {
    expect(DASHBOARD_STATS_ROLES).toEqual(
      expect.arrayContaining([
        UserRole.ADMIN,
        UserRole.TEACHER,
        UserRole.PRINCIPAL,
        UserRole.SCHOOL_ADMIN,
      ]),
    );
  });

  it('does NOT grant end-user roles (student/parent stay off the management dashboard)', () => {
    const roles = DASHBOARD_STATS_ROLES as readonly string[];
    expect(roles).not.toContain('student');
    expect(roles).not.toContain('parent');
  });

  it('contains no duplicate roles', () => {
    const unique = new Set(DASHBOARD_STATS_ROLES);
    expect(unique.size).toBe(DASHBOARD_STATS_ROLES.length);
  });
});
