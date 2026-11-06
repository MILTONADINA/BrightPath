import { ROLES_KEY } from '../auth/roles.decorator';
import { AttendanceStatsController } from './attendance-stats.controller';

/**
 * INV-TENANCY-020 — school-wide attendance figures are school-leadership
 * figures. GET /attendance/stats/school and GET /attendance/trends aggregate
 * every register of the caller's school; the route must not admit a plain
 * teacher (or any other staff-read role) to them. The portal already documents
 * the stats route as ADMIN/PRINCIPAL-only (apps/portal/src/lib/api/preprimary.ts).
 */
describe('attendance school-wide routes — leadership-only role gate', () => {
  const rolesOf = (handler: 'getSchoolStats' | 'getTrends'): string[] =>
    (Reflect.getMetadata(
      ROLES_KEY,
      AttendanceStatsController.prototype[handler],
    ) ?? []) as string[];

  it.each(['getSchoolStats', 'getTrends'] as const)(
    '%s refuses plain teachers and class teachers',
    (handler) => {
      const roles = rolesOf(handler);
      expect(roles).not.toContain('teacher');
      expect(roles).not.toContain('class_teacher');
    },
  );

  it.each(['getSchoolStats', 'getTrends'] as const)(
    '%s admits only school leadership roles',
    (handler) => {
      expect([...rolesOf(handler)].sort()).toEqual([
        'admin',
        'deputy_principal',
        'principal',
        'school_admin',
        'senior_master',
      ]);
    },
  );
});
