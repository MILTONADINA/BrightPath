import { APP_ROLES, type AppRole } from '../auth/app-roles';

export type { AppRole };

/**
 * Roles permitted to read UNPUBLISHED (draft) announcements. Any other role
 * (notably PARENT / STUDENT) is restricted to published announcements whose
 * publish_at has already elapsed.
 */
const ANNOUNCEMENT_STAFF_ROLES: readonly string[] = [
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.DEPUTY_PRINCIPAL,
  APP_ROLES.DEPUTY_ACADEMICS,
  APP_ROLES.TEACHER,
  APP_ROLES.CLASS_TEACHER,
  APP_ROLES.HOD,
  APP_ROLES.OWNER,
  APP_ROLES.SCHOOL_OWNER,
  APP_ROLES.ORG_ADMIN,
  APP_ROLES.PLATFORM_ADMIN,
];

/**
 * True when at least one of the caller's roles may see draft announcements.
 */
export function isAnnouncementStaff(roles: readonly AppRole[]): boolean {
  return roles.some((r) => ANNOUNCEMENT_STAFF_ROLES.includes(r));
}
