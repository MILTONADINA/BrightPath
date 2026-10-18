import { UserRole } from '../auth/roles.decorator';

export const STUDENT_COURSE_ENROLLMENT_READ_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_ACADEMICS,
  UserRole.DIRECTOR_OF_STUDIES,
  UserRole.TEACHER,
  UserRole.HOD,
  UserRole.STUDENT,
  UserRole.PARENT,
] as const;

/** Shared by canonical grades and legacy subjects routes over the same table. */
export const STUDENT_COURSE_ENROLLMENT_WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.REGISTRAR,
  UserRole.DIRECTOR_OF_STUDIES,
] as const;
