import '../../../core/offline/attendance_class_scope.dart';

/// Roles for which the grade-entry picker must stay unfiltered.
///
/// Mirrors `PRIVILEGED_GRADE_ROLES` in backend `grades-ownership.service.ts`
/// (tenant-wide grade mutation) plus `HOD_DEPT_ROLES` from
/// `hod-department-guard.ts`: an HOD may import grades for a subject in the
/// department they head with NO `class_subjects` row at all, so no
/// assignment-derived marker can model their scope. `school_admin`,
/// `school_owner` and `platform_admin` are the client-side aliases/superset of
/// the same bypasses. Filtering for any of these would hide work the backend
/// accepts, which is the mirror-image defect of offering work it refuses.
const _unfilteredGradeRoles = <String>{
  'admin',
  'school_admin',
  'principal',
  'owner',
  'school_owner',
  'platform_admin',
  'exam_officer',
  'hod',
  'hod_tvet',
};

/// Whether the assignment filter applies to a caller holding [roles].
bool gradeClassFilterApplies(List<String> roles) =>
    !roles.any(_unfilteredGradeRoles.contains);

/// The classes the grade-entry picker may offer.
///
/// `GET /classes` is tenant-scoped only, so the picker used to list every class
/// in the school while the write is gated per (class_section, subject) on
/// `class_subjects.teacher_id = userId` (`GradesOwnershipService.assertCanImport`,
/// reached from `POST /grades/bulk-upsert` and repeated on the `/sync` replay).
/// Online that surfaced as a 403 after a full set of marks had been typed;
/// offline the batch was accepted, queued, and then DEAD-LETTERED on reconnect,
/// because a 403 is not a connectivity error and consumes the retry budget —
/// the identical loss `attendance_class_scope.dart` was written to stop.
///
/// The shared `_attendance_markable` marker is the filter: every class a
/// teacher may write grades for also satisfies attendance's
/// `assertCanMarkClass`, whose third branch is that same `class_subjects` row
/// (`attendance-class-ownership.helper.ts`), so grade-writable ⊆
/// attendance-markable and using it here can only be conservative. Its
/// "absent means not established" semantics carry over unchanged: a class is
/// hidden only where the client positively established the teacher's scope and
/// this class was not in it, and the marker is stamped before the shared
/// snapshot is cached, so the OFFLINE picker tells the same truth.
List<Map<String, dynamic>> gradeEntryClasses(
  List<Map<String, dynamic>> rows,
  List<String> roles,
) =>
    gradeClassFilterApplies(roles)
        ? rows.where(isAttendanceMarkable).toList()
        : rows;
