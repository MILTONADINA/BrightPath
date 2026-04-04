/// Data models and helpers shared across attendance feature screens.
library;

/// A class/section that appears in the teacher's attendance list.
class AttendanceClassItem {
  final String id;
  final String name;
  final String subject;
  final int students;
  final String time;
  final bool marked;

  const AttendanceClassItem({
    required this.id,
    required this.name,
    required this.subject,
    required this.students,
    required this.time,
    required this.marked,
  });
}

/// A student enrolled in a class, used for marking attendance.
class AttendanceStudent {
  final String id;
  final String name;
  final String admissionNumber;

  const AttendanceStudent({
    required this.id,
    required this.name,
    required this.admissionNumber,
  });
}

/// Formats a [DateTime] as "Mon DD, YYYY".
String formatAttendanceDate(DateTime date) {
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  return '${months[date.month - 1]} ${date.day}, ${date.year}';
}
