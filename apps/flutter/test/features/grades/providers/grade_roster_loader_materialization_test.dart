import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/api/snapshot_materialization_limit.dart';
import 'package:brightpath/features/grades/providers/grade_roster_loader.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../helpers/fake_secure_storage.dart';

class _PagedRosterApi extends ApiClient {
  _PagedRosterApi() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    final page = queryParameters?['page'] as int? ?? 1;
    final start = (page - 1) * 100;
    final rows = page == 1
        ? [
            for (var index = 0; index < 100; index++) {'id': 'student-$index'},
          ]
        : [
            {'id': 'student-100'},
          ];
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: {
        'data': rows,
        'meta': {'hasMore': start == 0},
      } as T,
    );
  }
}

void main() {
  test('grade roster accepts a snapshot exactly at its ceiling', () async {
    final rows = await loadCompleteGradeRoster(
      _PagedRosterApi(),
      'class-1',
      maxRows: 101,
    );

    expect(rows, hasLength(101));
  });

  test('grade roster fails when the next page crosses its ceiling', () async {
    await expectLater(
      loadCompleteGradeRoster(
        _PagedRosterApi(),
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
}
