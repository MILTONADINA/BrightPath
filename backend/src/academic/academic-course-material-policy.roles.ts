import { UserRole } from '../auth/roles.decorator';

export const ACADEMIC_COURSE_MATERIAL_WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.HOD,
] as const;

export const ACADEMIC_COURSE_MATERIAL_READ_ROLES = [
  ...ACADEMIC_COURSE_MATERIAL_WRITE_ROLES,
  UserRole.STUDENT,
] as const;
