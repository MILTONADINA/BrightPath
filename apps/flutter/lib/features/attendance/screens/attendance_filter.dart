import 'attendance_models.dart';

List<AttendanceStudent> filterAttendanceStudents(
  List<AttendanceStudent> students,
  String query,
) {
  if (query.isEmpty) return students;
  final normalized = query.toLowerCase();
  return students
      .where(
        (student) =>
            student.name.toLowerCase().contains(normalized) ||
            student.admissionNumber.toLowerCase().contains(normalized),
      )
      .toList();
}
