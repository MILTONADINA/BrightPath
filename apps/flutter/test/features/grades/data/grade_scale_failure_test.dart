import 'package:brightpath/features/grades/data/grade_scale_failure.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('only connectivity failures may use a cached grading scale', () {
    final request = RequestOptions(path: '/grading/scale/effective');
    expect(
      mayUseCachedGradeScale(
        DioException(
          requestOptions: request,
          type: DioExceptionType.connectionError,
        ),
      ),
      isTrue,
    );
    expect(
      mayUseCachedGradeScale(
        DioException(
          requestOptions: request,
          response: Response<void>(requestOptions: request, statusCode: 500),
          type: DioExceptionType.badResponse,
        ),
      ),
      isFalse,
    );
    expect(mayUseCachedGradeScale(const FormatException('bad scale')), isFalse);
  });
}
