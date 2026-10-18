import { UserRole } from '../auth/roles.decorator';

/**
 * Canonical staff roles that operate the activities and sports domain.
 *
 * INV-AUTHZ-002 — `patron` is the club owner the domain itself models:
 * `jss_clubs.patron_id` is a staff FK and jss-clubs.service.ts resolves it via
 * `assertPatronInTenant`. The role is assignable (it is in `getStaffRoles()`,
 * ROLE_HIERARCHY level 52 clears every staff ceiling, and staff-core-create
 * writes it verbatim) and the portal advertises manage_club_activities /
 * schedule_activity at /admin/activities — yet it appeared in no `@Roles(...)`
 * in the whole API, so every activities call answered 403, including the club
 * row that names the caller as its patron. Its welfare siblings (warden,
 * matron) are wired into their own dashboards the same way.
 */
export const ACTIVITIES_OPERATOR_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.SENIOR_MASTER,
  UserRole.GAMES_MASTER,
  UserRole.PATRON,
] as const;

/** Activities managers may create domain records without gaining unrelated powers. */
export const ACTIVITIES_MANAGER_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.SENIOR_MASTER,
  UserRole.GAMES_MASTER,
  UserRole.PATRON,
] as const;

/** Roles whose own school row may contribute to the activity register. */
export const ACTIVITIES_READ_ROLES = [
  ...ACTIVITIES_OPERATOR_ROLES,
  UserRole.STUDENT,
  UserRole.PARENT,
] as const;
