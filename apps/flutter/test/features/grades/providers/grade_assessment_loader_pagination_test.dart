import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/api/snapshot_materialization_limit.dart';
import 'package:brightpath/features/grades/providers/grade_assessment_loader.dart';

import '../../../helpers/fake_secure_storage.dart';

class _PagedAssessmentApi extends ApiClient {
  _PagedAssessmentApi() : super(storage: FakeSecureStorage());

  final List<Map<String, dynamic>?> queries = [];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    queries.add(queryParameters);
    final page = queryParameters?['page'] ?? 1;
    final rows = page == 1
        ? [
            for (var i = 0; i < 100; i++)
              {
                'id': 'assessment-$i',
                'name': 'Assessment $i',
                'max_marks': 100,
                'class_section_id': 'class-1',
              },
          ]
        : [
            {
              'id': 'assessment-100',
              'name': 'Assessment 100',
              'max_marks': 100,
              'class_section_id': 'class-1',
            },
          ];
    final body = {
      'success': true,
      'data': {
        'data': rows,
        'meta': {
          'page': page,
          'limit': 100,
          'total': 101,
          'hasMore': page == 1,
        },
      },
    };
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: body as T,
    );
  }
}

class _StaticAssessmentApi extends ApiClient {
  _StaticAssessmentApi(this.body) : super(storage: FakeSecureStorage());

  final dynamic body;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: body as T,
    );
  }
}

void main() {
  test('loads class assessments beyond the first 100 rows', () async {
    final api = _PagedAssessmentApi();

    final assessments = await loadGradeAssessmentsForClass(
      api,
      'class-1',
      maxRows: 101,
    );

    expect(assessments, hasLength(101));
    expect(assessments.last.id, 'assessment-100');
    expect(api.queries.map((query) => query?['page']), [1, 2]);
    expect(api.queries.every((query) => query?['limit'] == 100), isTrue);
  });

  test('assessment catalog fails when the next page crosses its ceiling',
      () async {
    await expectLater(
      loadGradeAssessmentsForClass(
        _PagedAssessmentApi(),
        'class-1',
        maxRows: 100,
      ),
      throwsA(
        isA<SnapshotMaterializationLimitExceeded>()
            .having((error) => error.maxRows, 'maxRows', 100)
            .having((error) => error.attemptedRows, 'attemptedRows', 101),
      ),
    );
  });

  test('production loader rejects a malformed list envelope', () async {
    final api = _StaticAssessmentApi({
      'success': true,
      'data': {
        'data': {'id': 'not-a-list'},
      },
    });

    await expectLater(
      loadGradeAssessmentsForClass(api, 'class-1'),
      throwsFormatException,
    );
  });

  test('production loader rejects a row missing max_marks', () async {
    final api = _StaticAssessmentApi({
      'success': true,
      'data': {
        'data': [
          {'id': 'assessment-1', 'name': 'Midterm'},
        ],
        'meta': {'hasMore': false},
      },
    });

    await expectLater(
      loadGradeAssessmentsForClass(api, 'class-1'),
      throwsFormatException,
    );
  });
}
