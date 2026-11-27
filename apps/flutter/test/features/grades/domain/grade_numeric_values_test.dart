import 'package:brightpath/features/grades/domain/grade_numeric_values.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('parses a Decimal string and nested assessment max marks', () {
    final values = requireGradeNumericValues({
      'marks_obtained': '42.50',
      'assessments': {'max_marks': 50},
    });

    expect(values.score, 42.5);
    expect(values.total, 50);
  });

  test('missing numbers are rejected instead of becoming 0/100', () {
    expect(
      () => requireGradeNumericValues({'subject_name': 'Mathematics'}),
      throwsFormatException,
    );
  });
}
