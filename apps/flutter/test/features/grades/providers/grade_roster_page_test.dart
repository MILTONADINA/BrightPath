import 'package:brightpath/features/grades/providers/grade_roster_page.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('student page decodes the interceptor-wrapped pagination shape', () {
    final page = decodeGradeRosterPage({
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

  test('wrong-shaped student response is not an empty roster', () {
    expect(
      () => decodeGradeRosterPage({
        'success': true,
        'data': const <String, dynamic>{},
      }),
      throwsFormatException,
    );
  });
}
