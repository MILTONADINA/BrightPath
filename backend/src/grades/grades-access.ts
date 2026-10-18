import { UserRole } from '../auth/roles.decorator';

/**
 * INV-AUTHZ-002 — every assignable role MUST be reachable.
 *
 * The grade endpoints admitted only school-sector roles, so a UNIVERSITY
 * instructor could not enter a mark online. `professor` is the plainest case:
 * it is assignable (portal staff picker; `getStaffRoles()`; staff-create
 * enforces no ceiling), the portal routes it to /university/lecturer/dashboard
 * advertising `enter_grades`, and the backend itself expects a professor to
 * teach — university-fk-guards.ts accepts
 * `['teacher','lecturer','professor','associate_professor','senior_lecturer',
 * 'assistant_lecturer','tutorial_assistant']` when an admin assigns a course
 * instructor. So an admin could assign a professor to a course whose grades the
 * professor could then never enter: POST /grades/upsert answered
 * "Insufficient permissions. Required: teacher or admin".
 *
 * Worse, the same write was already ACCEPTED offline: `professor` is in
 * SYNC_WRITE_ROLES, /sync/record/grades has no UPSERT_ROLE_MAP entry, and
 * assertSyncGradeAuthorized only checks `class_subjects.teacher_id`. Identical
 * data therefore succeeded through the offline replay and 403'd online.
 *
 * This is a ROUTE gate only. Object-level authority is unchanged and is
 * role-agnostic: GradesOwnershipService.privileged() does NOT list any of these
 * roles, so a university instructor may still only touch grades they entered
 * (`entered_by`) or a class+subject they are assigned to
 * (`class_subjects.teacher_id`) — everything else is a 403 from
 * assertCanImport/assertCanMutate, exactly as for a plain teacher.
 */
export const UNIVERSITY_INSTRUCTOR_ROLES = [
  UserRole.PROFESSOR,
  UserRole.ASSOCIATE_PROFESSOR,
  UserRole.SENIOR_LECTURER,
  UserRole.LECTURER,
  UserRole.ASSISTANT_LECTURER,
  UserRole.TUTORIAL_ASSISTANT,
] as const;

/** Create / edit / delete a grade record. */
export const GRADE_WRITE_ROLES = [
  UserRole.TEACHER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  ...UNIVERSITY_INSTRUCTOR_ROLES,
] as const;

/** Enter marks through the (bulk) upsert path used by the grade-entry sheet. */
export const GRADE_UPSERT_ROLES = [
  UserRole.TEACHER,
  UserRole.ADMIN,
  ...UNIVERSITY_INSTRUCTOR_ROLES,
] as const;
