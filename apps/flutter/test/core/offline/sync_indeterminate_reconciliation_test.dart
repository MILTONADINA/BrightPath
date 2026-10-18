import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart';

DioException _indeterminate(String path) {
  final request = RequestOptions(path: path);
  return DioException(
    requestOptions: request,
    response: Response<dynamic>(
      requestOptions: request,
      statusCode: 409,
      data: const {
        'error': {
          'code': 'IDEMPOTENCY_OUTCOME_INDETERMINATE',
          'message': 'The prior request did not record an outcome',
        },
      },
    ),
    type: DioExceptionType.badResponse,
  );
}

class _IndeterminateOnceApi extends ApiClient {
  _IndeterminateOnceApi() : super(storage: FakeSecureStorage());

  int calls = 0;

  @override
  Future<Response<T>> post<T>(String path, {dynamic data}) async {
    calls++;
    if (calls == 1) throw _indeterminate(path);
    return Response<T>(requestOptions: RequestOptions(path: path));
  }
}

void main() {
  test(
      'fresh request key reconciles the same stable entity after unknown effect',
      () async {
    final original = makeOp(id: 'poisoned-key');
    final queue = await makeQueue([original]);
    final api = _IndeterminateOnceApi();
    final service = SyncService(api: api, queue: queue);

    await service.processQueue(force: true);

    expect(queue.all, hasLength(1));
    final reconciliation = queue.all.single;
    expect(reconciliation.id, isNot(original.id));
    expect(reconciliation.entityId, original.entityId);
    expect(reconciliation.data, original.data);
    expect(reconciliation.status, SyncStatus.indeterminate);
    expect(reconciliation.indeterminateReconciliation, isTrue);

    await service.processQueue(force: true);

    expect(api.calls, 2);
    expect(queue.all, isEmpty);
  });

  test('file confirmation keeps its stable path while rotating the request key',
      () async {
    final original = SyncOperation(
      id: 'upload-poisoned-key',
      type: SyncOperationType.create,
      table: 'file_uploads',
      entityId: 'upload-entity',
      data: const {
        'uploadedPath': 'tenant-1/user-1/stable-object.jpg',
        'uploadCategory': 'chat_attachment',
      },
      tenantId: 'tenant-1',
      userId: 'user-1',
    );
    final queue = await makeQueue([original]);
    final replayed = <SyncOperation>[];
    final service = SyncService(
      api: _IndeterminateOnceApi(),
      queue: queue,
      uploadReplay: (operation) async {
        replayed.add(operation);
        if (replayed.length == 1) throw _indeterminate('/files/confirm');
      },
    );

    await service.processQueue(force: true);
    await service.processQueue(force: true);

    expect(replayed, hasLength(2));
    expect(replayed[1].id, isNot(replayed[0].id));
    expect(
      replayed.map((operation) => operation.data['uploadedPath']).toSet(),
      {'tenant-1/user-1/stable-object.jpg'},
    );
    expect(queue.all, isEmpty);
  });

  test('a second unknown outcome dead-letters instead of reusing its key',
      () async {
    final queue = await makeQueue([makeOp(id: 'first-key')]);
    final api = _IndeterminateOnceApi();
    final service = SyncService(api: api, queue: queue);

    await service.processQueue(force: true);
    api.calls = 0;
    await service.processQueue(force: true);

    expect(queue.all.single.status, SyncStatus.failed);
    expect(await queue.requeueFailed(), 0);
    expect(queue.all.single.status, SyncStatus.failed);
  });
}
