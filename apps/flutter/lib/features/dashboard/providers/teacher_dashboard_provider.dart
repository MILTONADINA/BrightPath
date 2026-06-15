import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../attendance/screens/attendance_list_screen.dart';
import '../../attendance/screens/attendance_models.dart';
import '../../timetable/screens/timetable_screen.dart';

/// A single lesson on the teacher's day, derived from the real timetable
/// (`GET /timetables/entries`).
class TeacherScheduleSlot {
  final String time;
  final String label;
  final String subject;

  const TeacherScheduleSlot({
    required this.time,
    required this.label,
    required this.subject,
  });
}

/// The teacher's first class today (used for the "Mark Attendance" tile
/// subtitle). Reuses [attendanceClassesProvider] (`GET /classes`). Returns
/// null when the teacher has no classes — the UI then shows an empty state.
final teacherPrimaryClassProvider =
    FutureProvider.autoDispose<AttendanceClassItem?>((ref) async {
  final classes = await ref.watch(attendanceClassesProvider.future);
  if (classes.isEmpty) return null;
  return classes.first;
});

/// Today's lessons for the teacher, derived from the shared timetable
/// provider and filtered to the current weekday. Empty list → empty state.
final teacherScheduleProvider =
    FutureProvider.autoDispose<List<TeacherScheduleSlot>>((ref) async {
  final entries = await ref.watch(timetableProvider.future);
  final today = DateTime.now().weekday; // 1=Mon … 7=Sun

  // The backend returns raw `timetable_entries` rows. `day_of_week` is a
  // lowercase day-NAME string ('monday'..'sunday'), NOT an int — map it to a
  // 1..7 weekday number (shared helper from the timetable screen) before
  // comparing to today, otherwise the strip is always empty.
  final todays = entries.where((e) {
    return weekdayFromDayOfWeek(e['day_of_week']) == today;
  }).toList()
    ..sort(
      (a, b) => (a['start_time'] as String? ?? '')
          .compareTo(b['start_time'] as String? ?? ''),
    );

  return todays.map((e) {
    final start = e['start_time'] as String? ?? '';
    // Subject is nested (`subjects.name`) and the class label is nested
    // (`class_sections.name`) — there are NO flat subject_name/class_name keys.
    // Fall back to any legacy flat keys, then to a sensible default.
    final subjects = e['subjects'];
    final subject = (subjects is Map ? subjects['name'] as String? : null) ??
        e['subject_name'] as String? ??
        e['subject'] as String? ??
        'Class';
    final section = e['class_sections'];
    final cls = (section is Map ? section['name'] as String? : null) ??
        e['class_name'] as String? ??
        e['class'] as String? ??
        '';
    return TeacherScheduleSlot(
      time: start.length >= 5 ? start.substring(0, 5) : start,
      label: cls.isNotEmpty ? cls : subject,
      subject: subject,
    );
  }).toList();
});
