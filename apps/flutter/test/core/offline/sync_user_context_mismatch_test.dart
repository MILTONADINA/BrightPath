import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart';

class _ContextMismatchApiClient extends ApiClient {
  _ContextMismatchApiClient(this.errorCode)
      : super(storage: FakeSecureStorage());

  final String errorCode;

  int calls = 0;

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls++;
    final request = RequestOptions(path: path);
    throw DioException(
      requestOptions: request,
      response: Response<dynamic>(
        requestOptions: request,
        statusCode: 403,
        data: <String, Object?>{
          'success': false,
          'data': null,
          'error': <String, Object?>{
            'code': errorCode,
            'message': 'Sync replay context mismatch',
          },
        },
      ),
      type: DioExceptionType.badResponse,
    );
  }
}

void main() {
  group('sync replay context mismatch', () {
    test('user mismatch preserves retry budgets and stops before siblings',
        () async {
      final api = _ContextMismatchApiClient('SYNC.USER_CONTEXT.MISMATCH');
      final queue = await makeQueue([
        makeOp(id: 'op-1'),
        makeOp(id: 'op-2'),
      ]);

      await SyncService(
              enabledLegacyOperations: kTestEnabledLegacyReplays,
              api: api,
              queue: queue,)
          .processQueue();

      expect(api.calls, 1);
      expect(queue.pendingCount, 2);
      expect(queue.failedCount, 0);
      expect(queue.all.every((operation) => operation.retries == 0), isTrue);
    });

    test('tenant mismatch preserves retry budgets and stops before siblings',
        () async {
      final api = _ContextMismatchApiClient('SYNC.TENANT_CONTEXT.MISMATCH');
      final queue = await makeQueue([
        makeOp(id: 'op-1'),
        makeOp(id: 'op-2'),
      ]);

      await SyncService(
              enabledLegacyOperations: kTestEnabledLegacyReplays,
              api: api,
              queue: queue,)
          .processQueue();

      expect(api.calls, 1);
      expect(queue.pendingCount, 2);
      expect(queue.failedCount, 0);
      expect(queue.all.every((operation) => operation.retries == 0), isTrue);
    });

    test('ordinary forbidden responses remain retryable failures', () async {
      final request = RequestOptions(path: '/sync/record/grades');
      final api = _PlainForbiddenApiClient(request);
      final queue = await makeQueue([makeOp(id: 'op-1')]);

      await SyncService(
              enabledLegacyOperations: kTestEnabledLegacyReplays,
              api: api,
              queue: queue,)
          .processQueue();

      expect(api.calls, 1);
      expect(queue.pendingCount, 1);
      expect(queue.all.single.retries, 1);
    });
  });
}

class _PlainForbiddenApiClient extends ApiClient {
  _PlainForbiddenApiClient(this.request) : super(storage: FakeSecureStorage());

  final RequestOptions request;
  int calls = 0;

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls++;
    throw DioException(
      requestOptions: request,
      response: Response<T>(requestOptions: request, statusCode: 403),
      type: DioExceptionType.badResponse,
    );
  }
}
