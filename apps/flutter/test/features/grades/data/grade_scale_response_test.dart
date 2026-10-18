import 'package:brightpath/features/grades/data/grade_scale_response.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('decodes the interceptor-wrapped tenant scale', () {
    final scale = decodeGradeScaleResponse({
      'success': true,
      'data': [
        {'grade': 'A', 'min_score': 85},
        {'grade': 'F', 'min_score': 0},
      ],
    });

    expect(scale.map((band) => band.grade), ['A', 'F']);
    expect(scale.first.minScore, 85);
  });

  test('rejects a partially malformed scale', () {
    expect(
      () => decodeGradeScaleResponse([
        {'grade': 'A', 'min_score': 85},
        {'grade': '', 'min_score': 'bad'},
      ]),
      throwsFormatException,
    );
  });

  test('null is a contract failure rather than a fabricated default scale', () {
    expect(() => decodeGradeScaleResponse(null), throwsFormatException);
    expect(
      () => decodeGradeScaleResponse({'success': true, 'data': null}),
      throwsFormatException,
    );
  });
}
