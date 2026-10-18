import { UserRole } from '../auth/roles.decorator';

/** Route capability roles; object-level school/teaching authority is enforced in services. */
export const ASSIGNMENT_MANAGER_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.TEACHER,
  UserRole.CLASS_TEACHER,
  UserRole.HOD,
  UserRole.HOD_TVET,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_PRINCIPAL,
  UserRole.EXAM_OFFICER,
  UserRole.OWNER,
  UserRole.ORG_ADMIN,
  UserRole.PLATFORM_ADMIN,
] as const;

export const ASSIGNMENT_GRADER_ROLES = ASSIGNMENT_MANAGER_ROLES;
