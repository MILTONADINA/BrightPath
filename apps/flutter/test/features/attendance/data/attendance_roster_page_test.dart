import 'package:brightpath/features/attendance/data/attendance_roster_page.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('decodes the nested paginated roster envelope', () {
    final page = decodeAttendanceRosterPage({
      'success': true,
      'data': {
        'data': [
          {'id': 'student-1'},
        ],
        'meta': {'hasMore': true},
      },
    });
    expect(page.rows.single['id'], 'student-1');
    expect(page.hasMore, isTrue);
  });

  test('wrong-shaped success is an error, not an empty roster', () {
    expect(
      () => decodeAttendanceRosterPage({
        'success': true,
        'data': const <String, dynamic>{},
      }),
      throwsFormatException,
    );
  });
}
