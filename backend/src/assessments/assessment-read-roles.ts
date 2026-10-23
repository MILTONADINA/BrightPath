import { UserRole } from '../auth/roles.decorator';

export const ASSESSMENT_READ_ROLES = [
  UserRole.TEACHER,
  UserRole.CLASS_TEACHER,
  UserRole.ADMIN,
  UserRole.HOD,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_PRINCIPAL,
  UserRole.EXAM_OFFICER,
];
