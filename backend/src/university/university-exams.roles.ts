import { UserRole } from '../auth/roles.decorator';

/**
 * Roles permitted to administer tertiary exam resources. Shared by
 * UniversityExamsController and UniversityExamVenuesController (split apart for
 * the controller god-files limit) so the list stays defined in one place.
 */
export const EXAM_ADMIN_ROLES = [
  UserRole.ADMIN,
  UserRole.REGISTRAR,
  UserRole.EXAM_OFFICER,
  UserRole.DEAN,
  UserRole.VICE_CHANCELLOR,
] as const;
