import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/api/snapshot_materialization_limit.dart';
import 'package:brightpath/features/grades/providers/grade_base_versions.dart';

import '../../../helpers/fake_secure_storage.dart';

class _PagedGradeApi extends ApiClient {
  _PagedGradeApi() : super(storage: FakeSecureStorage());

  final List<Map<String, dynamic>?> queries = [];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    queries.add(queryParameters);
    final page = queryParameters?['page'] ?? 1;
    final firstPage = [
      for (var i = 0; i < 100; i++)
        {
          'student_id': 'student-$i',
          'updated_at': '2026-07-29T10:00:00.000Z',
          'marks_obtained': '80.00',
        },
    ];
    final rows = page == 1
        ? firstPage
        : [
            {
              'student_id': 'student-100',
              'updated_at': '2026-07-29T11:00:00.000Z',
              'marks_obtained': '91.00',
            },
          ];
    final data = {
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
      'meta': {'timestamp': '2026-07-29T10:00:00.000Z'},
    };
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: data as T,
    );
  }
}

class _FailingLaterPageApi extends _PagedGradeApi {
  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) {
    if (queryParameters?['page'] == 2) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      );
    }
    return super.get<T>(path, queryParameters: queryParameters);
  }
}

void main() {
  test('loads base versions beyond the first 100 assessment grades', () async {
    final api = _PagedGradeApi();

    final versions = await fetchGradeBaseVersions(
      api,
      'assessment-1',
      maxRows: 101,
    );

    expect(versions, isNotNull);
    expect(versions, hasLength(101));
    expect(versions!['student-100']?.marks, 91);
    expect(api.queries.map((query) => query?['page']), [1, 2]);
  });

  test('base-version snapshot propagates its materialization ceiling',
      () async {
    await expectLater(
      fetchGradeBaseVersions(
        _PagedGradeApi(),
        'assessment-1',
        maxRows: 100,
      ),
      throwsA(
        isA<SnapshotMaterializationLimitExceeded>()
            .having((error) => error.maxRows, 'maxRows', 100)
            .having((error) => error.attemptedRows, 'attemptedRows', 101),
      ),
    );
  });

  test('reports an incomplete snapshot when a later page fails', () async {
    final versions =
        await fetchGradeBaseVersions(_FailingLaterPageApi(), 'assessment-1');

    expect(versions, isNull);
  });
}
