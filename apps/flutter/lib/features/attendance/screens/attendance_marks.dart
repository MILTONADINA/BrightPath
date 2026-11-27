/// Deliberate-marking rules for the attendance register (FR-012,
/// BP-ATTENDANCE-POLICY-001, LB-07-ATTENDANCE).
///
/// Every learner starts UNMARKED. A learner is UNMARKED when the marks map has
/// no entry for them. There is no "mark all present" operation and no
/// default-present fallback anywhere in this feature; saving is refused until
/// every learner on the loaded roster has been marked deliberately.
library;

import 'attendance_models.dart';

/// Statuses a mark may hold. UNMARKED is the absence of a mark, never a status.
const attendanceMarkStatuses = {'present', 'absent', 'late', 'excused'};

/// Label for an UNMARKED learner. Pending an ARB key (see the feature notes),
/// kept here so no generated l10n file is hand-edited.
const attendanceUnmarkedLabel = 'Unmarked';

/// Marks the server holds for the loaded roster. A learner the server does not
/// mark, or marks with an unknown status, stays UNMARKED.
Map<String, String> attendanceMarksFromServer(
  List<AttendanceStudent> students,
  Map<String, String> serverStatuses,
) {
  return {
    for (final student in students)
      if (attendanceMarkStatuses.contains(serverStatuses[student.id]))
        student.id: serverStatuses[student.id]!,
  };
}

/// Learners on the roster who have no deliberate mark yet.
int attendanceUnmarkedCount(
  List<AttendanceStudent> students,
  Map<String, Object> marks,
) {
  return students
      .where((s) => !attendanceMarkStatuses.contains(marks[s.id]))
      .length;
}

/// The mark a tap on a learner row sets. An UNMARKED learner becomes present
/// only by this one deliberate tap on that learner; present and absent swap.
String nextDeliberateMark(String? current) {
  return current == 'present' ? 'absent' : 'present';
}

/// Refusal shown when a save is attempted with UNMARKED learners. Missing
/// learners are never filled in as present or absent (FR-008, FR-012).
String? attendanceUnmarkedError(
  List<AttendanceStudent> students,
  Map<String, Object> marks,
) {
  final unmarked = attendanceUnmarkedCount(students, marks);
  if (unmarked == 0) return null;
  return unmarked == 1
      ? '1 learner is not marked yet. Mark every learner before saving.'
      : '$unmarked learners are not marked yet. Mark every learner before saving.';
}
