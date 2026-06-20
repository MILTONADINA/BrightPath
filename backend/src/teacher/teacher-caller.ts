/**
 * Caller identity for object-level (teaching-assignment / class-membership)
 * authorization on teacher read endpoints. Threaded from the controller
 * (req.user.sub + req.userRoles) so the service can gate a plain TEACHER to the
 * classes/subjects they actually teach (cross-class IDOR). Privileged roles
 * (admin/principal/HOD/exam_officer/…) bypass inside the assertion helpers.
 *
 * `undefined` means "internal caller, already authorized" — the gate is skipped.
 */
export interface TeacherCaller {
  userId: string;
  roles?: string[];
}
