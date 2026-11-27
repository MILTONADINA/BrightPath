import 'package:brightpath/features/attendance/screens/attendance_save_guard.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('an empty roster cannot report a successful attendance save', () {
    expect(attendanceSaveRosterError(0), isNotNull);
    expect(attendanceSaveRosterError(1), isNull);
  });
}
