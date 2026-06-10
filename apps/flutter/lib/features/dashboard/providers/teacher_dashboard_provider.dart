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

  final todays = entries.where((e) {
    final day = e['day_of_week'] as int? ?? 0;
    return day == today;
  }).toList()
    ..sort(
      (a, b) => (a['start_time'] as String? ?? '')
          .compareTo(b['start_time'] as String? ?? ''),
    );

  return todays.map((e) {
    final start = e['start_time'] as String? ?? '';
    final subject =
        e['subject_name'] as String? ?? e['subject'] as String? ?? 'Class';
    final cls = e['class_name'] as String? ?? e['class'] as String? ?? '';
    return TeacherScheduleSlot(
      time: start.length >= 5 ? start.substring(0, 5) : start,
      label: cls.isNotEmpty ? cls : subject,
      subject: subject,
    );
  }).toList();
});
