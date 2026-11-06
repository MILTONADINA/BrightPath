import { UserRole } from '../auth/roles.decorator';

/**
 * Roles permitted to read GET /analytics/dashboard/stats.
 *
 * This is exactly the set of management-tier roles the native app routes to the
 * management home dashboard (home_role.dart → HomeRole.management). The stats
 * are tenant-scoped, read-only operational counts (students, staff, classes,
 * attendance/collection rates, pending invites) derived from the caller's own
 * userId, so any management-tier staff member may read them.
 *
 * Without these roles on the route, a user holding ONLY one of
 * owner/registrar/exam_officer/finance/librarian/counselor gets a hard 403 on
 * their ONLY native landing screen (HomeScreen), which then renders the
 * "Failed to load dashboard" error state — a fully broken core workflow.
 *
 * (school_admin normalizes to admin and school_owner to owner via ROLE_ALIASES;
 * both canonical and alias forms are listed for explicitness.)
 */
export const DASHBOARD_STATS_ROLES = [
  UserRole.PLATFORM_ADMIN,
  UserRole.OWNER,
  UserRole.ORG_ADMIN,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_PRINCIPAL,
  UserRole.DEPUTY_ACADEMICS,
  UserRole.DIRECTOR_OF_STUDIES,
  UserRole.SENIOR_MASTER,
  UserRole.REGISTRAR,
  UserRole.EXAM_OFFICER,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.LIBRARIAN,
  UserRole.COUNSELOR,
  UserRole.TEACHER,
] as const;

// Subset of DASHBOARD_STATS_ROLES allowed to see school-wide revenue + collection
// rate. Excludes TEACHER (native HomeScreen) + non-finance mgmt (LIBRARIAN/COUNSELOR).
export const FINANCE_VIEW_ROLES: string[] = [
  UserRole.OWNER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.PLATFORM_ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.REGISTRAR,
  UserRole.EXAM_OFFICER,
];
