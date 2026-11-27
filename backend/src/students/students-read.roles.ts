import { APP_ROLES, type AppRole } from '../auth/app-roles';
import { studentListReader } from '../common/student-list-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import type { StudentsListReadRequest } from './students-list-read.guard';

/**
 * Roles admitted to the student LIST read (GET /students).
 *
 * This is the narrow STUDENTS_LIST_SELECT projection — name, admission
 * number, enrolled class and a primary-guardian display line — NOT the PII
 * detail path (date_of_birth / national_id / medical live behind
 * GET /students/:id and the decrypted medical endpoints).
 *
 * LIBRARIAN is on the list because book circulation needs a borrower
 * selector: IssueBookDialog renders this list and POST /library/borrow
 * already admits UserRole.LIBRARIAN. Without the read, the librarian's
 * student dropdown 403s and renders permanently empty while the mutation
 * behind it would have succeeded — the same reason NURSE and COUNSELOR are
 * here. WARDEN needs only identity for boarding allocation. Because Prisma
 * selects one projection for the whole response, any request authorized by a
 * WARDEN row is clamped to that identity projection; otherwise a TEACHER@A +
 * WARDEN@B actor would receive teacher-only relations for school B.
 *
 * Lives outside the controller so the allowlist can carry its rationale
 * without pushing students.controller.ts past the 150-line controller cap.
 */
export const STUDENT_LIST_ROLES: AppRole[] = [
  APP_ROLES.ADMIN,
  APP_ROLES.TEACHER,
  APP_ROLES.FINANCE,
  APP_ROLES.NURSE,
  APP_ROLES.COUNSELOR,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.LIBRARIAN,
  APP_ROLES.WARDEN,
  APP_ROLES.DEPUTY_PRINCIPAL,
  APP_ROLES.SENIOR_MASTER,
  APP_ROLES.DISCIPLINE_MASTER,
];

/** Clamp the shared response whenever any route-authorizing row is WARDEN. */
export function requiresWardenStudentIdentity(
  authorizedRoles?: readonly AppRole[],
): boolean {
  return authorizedRoles?.includes(APP_ROLES.WARDEN) ?? false;
}

/** Roles whose mounted /students page makes the aggregate stats call. */
export const STUDENT_STATS_ROLES: AppRole[] = [
  APP_ROLES.ADMIN,
  APP_ROLES.TEACHER,
  APP_ROLES.DEPUTY_PRINCIPAL,
  APP_ROLES.SENIOR_MASTER,
  APP_ROLES.DISCIPLINE_MASTER,
];

/**
 * The list reader of an authenticated request, carrying the tenant the request
 * authenticated in (the service compares it) and, on the grant path only, the
 * schools of the live operation grant that admitted the read-back. Lives here
 * so the student controller stays inside its 150-line cap.
 */
export const studentsReader = (req: StudentsListReadRequest) => ({
  ...studentListReader(req),
  tenantId: requireTenantId(req.user?.tenant_id),
  grantedSchoolIds: req.studentsListGrantSchools,
});
