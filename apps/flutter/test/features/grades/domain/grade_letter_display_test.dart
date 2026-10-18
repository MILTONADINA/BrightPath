import 'package:brightpath/features/grades/domain/grade_letter_display.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('missing letter stays unassigned instead of being inferred', () {
    expect(authoritativeGradeLetter(null), isNull);
    expect(authoritativeGradeLetter('  '), isNull);
    expect(authoritativeGradeLetter(' B+ '), 'B+');
  });
}
