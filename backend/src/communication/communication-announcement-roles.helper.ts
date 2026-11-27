import { UserRole } from '../auth/roles.decorator';

export const ANNOUNCEMENT_READER_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.PARENT,
  UserRole.STUDENT,
  UserRole.HOD,
] as const;
