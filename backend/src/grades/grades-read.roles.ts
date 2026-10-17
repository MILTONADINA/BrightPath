import { UserRole } from '../auth/roles.decorator';

// Exam officers verify and publish tenant-wide grade data, so the list feed
// they review must authorize the same canonical role.
export const GRADE_LIST_ROLES = [
  UserRole.TEACHER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_ACADEMICS,
  UserRole.DIRECTOR_OF_STUDIES,
  UserRole.HOD,
  UserRole.EXAM_OFFICER,
  UserRole.PARENT,
  UserRole.STUDENT,
] as const;
