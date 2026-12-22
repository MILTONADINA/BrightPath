import { UserRole } from '../auth/roles.decorator';

/**
 * Roles allowed to write an exam-timetable slot.
 *
 * Lives in its own file, not in the controller, so the /academic/courses read
 * routes can be asserted against it without importing a controller — and so the
 * controller stays under its 150-line cap.
 *
 * The Course picker on the timetable screen reads /academic/courses, and the id
 * it yields is submitted here as a mandatory course_id. Any role that may write
 * a slot must therefore be able to list courses, or it gets an empty dropdown
 * on a screen it is authorized to use. That is exactly what happened to
 * EXAM_OFFICER; academic-courses-roles.spec.ts now derives its expectation from
 * this list so the two cannot drift again.
 */
export const EXAM_TIMETABLE_SLOT_ROLES = [
  UserRole.ADMIN,
  UserRole.TEACHER,
  UserRole.EXAM_OFFICER,
  UserRole.PRINCIPAL,
] as const;

/** DLP-8 / PEC-1, PEC-2: what the practice routes declare for their 503. */
export const PRACTICE_UNAVAILABLE =
  'EXAMS.PRACTICE_CATALOGUE.NOT_AVAILABLE: refused until the owner approves the content scope and rights';

/** Who may submit a practice attempt: staff, and the student who sat it. */
export const PRACTICE_SUBMIT_ROLES = [
  ...EXAM_TIMETABLE_SLOT_ROLES,
  UserRole.STUDENT,
] as const;

/** Student-facing prep reads: staff + the students/parents who sit the tests. */
export const PRACTICE_READ_ROLES = [
  ...EXAM_TIMETABLE_SLOT_ROLES,
  UserRole.STUDENT,
  UserRole.PARENT,
] as const;
