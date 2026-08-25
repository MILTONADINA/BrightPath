import { APP_ROLES, type AppRole } from '../auth/app-roles';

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
 * here.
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

/** Roles whose mounted /students page makes the aggregate stats call. */
export const STUDENT_STATS_ROLES: AppRole[] = [
  APP_ROLES.ADMIN,
  APP_ROLES.TEACHER,
  APP_ROLES.DEPUTY_PRINCIPAL,
  APP_ROLES.SENIOR_MASTER,
  APP_ROLES.DISCIPLINE_MASTER,
];
