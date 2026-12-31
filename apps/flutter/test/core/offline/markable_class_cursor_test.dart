import 'package:brightpath/core/offline/attendance_class_scope.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';

class _CursorApiClient extends ApiClient {
  _CursorApiClient() : super(storage: FakeSecureStorage());

  final queries = <Map<String, dynamic>>[];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    queries.add(Map<String, dynamic>.of(queryParameters!));
    final first = queryParameters['cursor'] == null;
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      // The envelope's `data` is one LIVE_KEYSET page.
      data: {
        'success': true,
        'data': {
          'data': [
            {'id': first ? 'class-1' : 'class-2'},
          ],
          'meta': {'hasMore': first, 'nextCursor': first ? 'class-1' : null},
        },
      } as T,
    );
  }
}

void main() {
  test('INV-VERIFY-202: the markable class feed follows the cursor, no page',
      () async {
    final api = _CursorApiClient();
    expect(await markableAttendanceClassIds(api), {'class-1', 'class-2'});
    expect(api.queries, [
      {'limit': 100},
      {'limit': 100, 'cursor': 'class-1'},
    ]);
  });
}
