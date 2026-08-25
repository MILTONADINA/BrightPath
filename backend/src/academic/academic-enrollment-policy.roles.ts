import { UserRole } from '../auth/roles.decorator';

/** Canonical capability for creating or changing a student's enrollment. */
export const ACADEMIC_ENROLLMENT_WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_PRINCIPAL,
  UserRole.HOD,
  UserRole.REGISTRAR,
  UserRole.DIRECTOR_OF_STUDIES,
] as const;
