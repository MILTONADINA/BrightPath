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

/** Roles that may read a Document-Manager row (list, view, download, logs). */
export const DOCUMENT_READ_ROLES = [
  ...DOCUMENT_WRITE_ROLES,
  UserRole.TEACHER,
  UserRole.BURSAR,
  UserRole.LIBRARIAN,
] as const;

/** Roles that may soft-delete a Document-Manager row. */
export const DOCUMENT_DELETE_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.HOD,
] as const;
