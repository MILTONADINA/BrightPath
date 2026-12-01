import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/attendance_class_scope.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';

/// GET /attendance/markable-classes is cursor-bound (G4.2): page 2 is refused by
/// number, so the client must follow meta.nextCursor exactly as the server sent it.
class _CursorFeedApi extends ApiClient {
  _CursorFeedApi({this.omitNextCursor = false}) : super(storage: FakeSecureStorage());

  final bool omitNextCursor;
  final requested = <Map<String, dynamic>>[];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    final query = Map<String, dynamic>.from(queryParameters ?? const {});
    requested.add(query);
    final Map<String, dynamic> data;
    if (query['cursor'] == null) {
      data = {
        'data': [
          {'id': 'class-a'},
        ],
        'meta': {
          'hasMore': true,
          'nextCursor': omitNextCursor ? null : 'opaque-page-2',
        },
      };
    } else if (query['cursor'] == 'opaque-page-2') {
      data = {
        'data': [
          {'id': 'class-b'},
        ],
        'meta': {'hasMore': false, 'nextCursor': null},
      };
    } else {
      throw StateError('unexpected cursor ${query['cursor']}');
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: data as T,
    );
  }
}

void main() {
  test('reads every page by the server cursor and never sends a page number',
      () async {
    final api = _CursorFeedApi();

    final ids = await markableAttendanceClassIds(api);

    expect(ids, {'class-a', 'class-b'});
    expect(api.requested, hasLength(2));
    expect(api.requested.first, {'limit': 100});
    expect(api.requested.last, {'limit': 100, 'cursor': 'opaque-page-2'});
    for (final query in api.requested) {
      expect(query.containsKey('page'), isFalse);
    }
  });

  test('a page that claims more rows but gives no cursor fails closed',
      () async {
    final api = _CursorFeedApi(omitNextCursor: true);

    final ids = await markableAttendanceClassIds(api);

    expect(
      ids,
      isNull,
      reason: 'without a cursor the scope cannot be read completely',
    );
    expect(api.requested, hasLength(1));
  });
}
