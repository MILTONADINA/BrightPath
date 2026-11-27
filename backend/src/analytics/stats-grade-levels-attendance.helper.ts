import {
  type ActorOrganizationScope,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { ATTENDANCE_SCHOOL_WIDE_READ_ROLES } from '../attendance/attendance-access';
import type { AnalyticsAccessContext } from './analytics-access-scope.helper';

/**
 * Schools whose school-wide attendance the caller may read, resolved from the
 * same leadership role rows the dashboard attendanceRate uses. `null` is the
 * legacy no-context path, which keeps its prior tenant-wide behaviour.
 * INV-TENANCY-020.
 */
export function gradeAttendanceScope(
  context?: AnalyticsAccessContext,
): ActorOrganizationScope | null {
  if (!context) return null;
  return scopeFromRoleRows(
    roleRowsAuthorizingCapabilities(
      context.authorizedRoleRows,
      ATTENDANCE_SCHOOL_WIDE_READ_ROLES,
    ),
  );
}

/** A grade's avgAttendance is served only when leadership covers its school. */
export function gradeAttendanceCovered(
  scope: ActorOrganizationScope | null,
  gradeOrganizationId: string | null,
): boolean {
  if (scope === null || scope.tenantWide) return true;
  return (
    gradeOrganizationId !== null &&
    scope.organizationIds.includes(gradeOrganizationId)
  );
}
