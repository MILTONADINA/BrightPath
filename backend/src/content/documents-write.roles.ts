import { UserRole } from '../auth/roles.decorator';

/** Roles that may create a Document-Manager row (and label it). */
export const DOCUMENT_WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.HOD,
  UserRole.REGISTRAR,
] as const;
