import { UserRole } from '../auth/roles.decorator';

/** Roles admitted to the Document-Manager reads (GET /documents...). */
export const DOCUMENT_READ_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.HOD,
  UserRole.REGISTRAR,
  UserRole.TEACHER,
  UserRole.BURSAR,
  UserRole.LIBRARIAN,
] as const;

/** Roles admitted to the Document-Manager metadata update (PATCH). */
export const DOCUMENT_WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.HOD,
  UserRole.REGISTRAR,
] as const;
