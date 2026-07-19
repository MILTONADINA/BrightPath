// test/core/offline/sync_service_test_helpers.dart
//
// Shared fakes and helpers for SyncService split tests.

import 'package:dio/dio.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

import '../../helpers/fake_secure_storage.dart';

class RecordingApiClient extends ApiClient {
  final List<String> calls = [];
  bool shouldThrow = false;
  int? conflictStatusCode;

  RecordingApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> post<T>(String path, {dynamic data}) async {
    calls.add('POST $path');
    if (shouldThrow) {
      final statusCode = conflictStatusCode;
      throw DioException(
        requestOptions: RequestOptions(path: path),
        response: statusCode != null
            ? Response<T>(
                statusCode: statusCode,
                requestOptions: RequestOptions(path: path),
              )
            : null,
        message: 'network error',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> patch<T>(String path, {dynamic data}) async {
    calls.add('PATCH $path');
    if (shouldThrow) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        message: 'network error',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> delete<T>(String path, {Object? data}) async {
    calls.add('DELETE $path');
    if (shouldThrow) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        message: 'network error',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

SyncOperation makeOp({
  String id = 'op-1',
  SyncOperationType type = SyncOperationType.create,
  String table = 'grades',
  String tenantId = 'tenant-1',
  int retries = 0,
  int? timestamp,
}) =>
    SyncOperation(
      id: id,
      type: type,
      table: table,
      entityId: 'entity-$id',
      data: {'id': 'entity-$id', 'key': 'value'},
      tenantId: tenantId,
      retries: retries,
      timestamp: timestamp,
    );

Future<SyncQueueManager> makeQueue(List<SyncOperation> ops) async {
  final mgr = SyncQueueManager(storage: FakeSecureStorage());
  await mgr.init();
  for (final op in ops) {
    await mgr.enqueue(op);
  }
  return mgr;
}
