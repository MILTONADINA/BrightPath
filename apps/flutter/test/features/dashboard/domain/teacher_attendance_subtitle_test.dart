import 'package:brightpath/features/dashboard/domain/teacher_attendance_subtitle.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('class subtitle never invents enrollment or marking state', () {
    expect(teacherAttendanceSubtitle('Grade 4'), 'Grade 4');
    expect(teacherAttendanceSubtitle(null), 'Tap to mark attendance');
  });
}
