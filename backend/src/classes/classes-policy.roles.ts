import { UserRole } from '../auth/roles.decorator';

/** Roles whose own school-scoped row may authorize the class register. */
export const CLASSES_READ_ROLES = [
  UserRole.ADMIN,
  UserRole.TEACHER,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_ACADEMICS,
  UserRole.DIRECTOR_OF_STUDIES,
] as const;

export const CLASSES_WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_ACADEMICS,
  UserRole.DIRECTOR_OF_STUDIES,
] as const;
