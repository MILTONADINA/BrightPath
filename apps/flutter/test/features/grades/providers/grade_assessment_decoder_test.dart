import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/features/grades/providers/grade_assessment_decoder.dart';

Map<String, dynamic> _response(Map<String, dynamic> row) => {
      'success': true,
      'data': {
        'data': [row],
        'meta': {'hasMore': false},
      },
    };

Map<String, dynamic> _validRow() => {
      'id': 'assessment-1',
      'name': 'Midterm',
      'max_marks': 60,
      'class_section_id': 'class-1',
    };

void main() {
  test('decodes the canonical paginated assessment envelope', () {
    final assessments = decodeGradeAssessmentPage(_response(_validRow()));

    expect(assessments, hasLength(1));
    expect(assessments.single.id, 'assessment-1');
    expect(assessments.single.name, 'Midterm');
    expect(assessments.single.maxMarks, 60);
  });

  test('rejects a response whose page data is not a list', () {
    expect(
      () => decodeGradeAssessmentPage({
        'success': true,
        'data': {'data': <String, dynamic>{}},
      }),
      throwsFormatException,
    );
  });

  test('requires non-empty assessment id and name', () {
    final missingId = _validRow()..remove('id');
    final blankName = _validRow()..['name'] = '   ';

    expect(
      () => decodeGradeAssessmentPage(_response(missingId)),
      throwsFormatException,
    );
    expect(
      () => decodeGradeAssessmentPage(_response(blankName)),
      throwsFormatException,
    );
  });

  test('never substitutes 100 for invalid max_marks', () {
    for (final invalid in <dynamic>[null, 0, -1, 60.0, '60']) {
      final row = _validRow()..['max_marks'] = invalid;
      expect(
        () => decodeGradeAssessmentPage(_response(row)),
        throwsFormatException,
        reason: 'max_marks=$invalid must be rejected',
      );
    }
  });
}
