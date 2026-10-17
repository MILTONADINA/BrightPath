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

/// Filter the tenant class directory through the canonical assessment list.
/// That list is backend-scoped to exact class-section/subject assignments; an
/// attendance/timetable marker is not grade authorization.
List<Map<String, dynamic>> gradeEntryClasses(
  List<Map<String, dynamic>> rows,
  List<String> roles,
  Set<String> authorizedParentClassIds,
) =>
    gradeClassFilterApplies(roles)
        ? rows
            .where(
              (row) => authorizedParentClassIds.contains(row['id']?.toString()),
            )
            .toList()
        : rows;
