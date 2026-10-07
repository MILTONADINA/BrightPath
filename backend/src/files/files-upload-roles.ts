import { UserRole } from '../auth/roles.decorator';

/**
 * Roles admitted to the canonical upload lifecycle: POST /files/upload-url,
 * the PUT to the issued capability, then POST /files/confirm.
 *
 * INV-STORAGE-006 moved assignment, submission, course-material and document
 * evidence onto this lifecycle, so INV-AUTHZ-002 requires it to admit every
 * role the evidence-binding routes admit; otherwise step one of that role's
 * own workflow answers 403. Admission here grants only a tenant-scoped,
 * single-purpose reservation whose confirmed row lands QUARANTINED. What a
 * file may attach to is still decided by the binding route's own @Roles plus
 * the uploader predicate. `auth/assignable-role-reachability.spec.ts` reads
 * the binding routes' @Roles metadata and fails when one of their roles is not
 * admitted here.
 */
export const FILE_UPLOAD_ROLES = [
  UserRole.ADMIN,
  UserRole.TEACHER,
  UserRole.STUDENT,
  UserRole.PARENT,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.BURSAR,
  UserRole.LIBRARIAN,
  UserRole.NURSE,
  UserRole.COUNSELOR,
  UserRole.HOD,
  UserRole.LECTURER,
  // Course-material authors (LMS_MATERIAL_AUTHOR_ROLES): the retired
  // POST /lms/materials/upload admitted them directly.
  UserRole.PROFESSOR,
  UserRole.ASSOCIATE_PROFESSOR,
  UserRole.SENIOR_LECTURER,
  UserRole.ASSISTANT_LECTURER,
  UserRole.TUTORIAL_ASSISTANT,
  UserRole.RESEARCH_ASSISTANT,
  // Document-manager writers: the retired POST /documents/upload-file
  // admitted the registrar directly.
  UserRole.REGISTRAR,
] as const;
