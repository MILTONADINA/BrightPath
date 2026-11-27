import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_attention_state.dart';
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
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls++;
    if (calls == 1) throw _indeterminate(path);
    return Response<T>(requestOptions: RequestOptions(path: path));
  }
}

void main() {
  // Feature 25 FR-009 / BP-BLUEPRINT-0390: a lost or unrecorded outcome keeps
  // the same intent and request key. The client never rotates the key; the
  // intent waits in attention for an authenticated status read by intent.
  test(
      'FR-009: an unknown effect keeps the same request key and stays in attention',
      () async {
    final original = makeOp(id: 'poisoned-key');
    final queue = await makeQueue([original]);
    final api = _IndeterminateOnceApi();
    final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,);

    await service.processQueue(force: true);

    expect(queue.all, hasLength(1));
    final retained = queue.all.single;
    expect(retained.id, original.id, reason: 'no new request key');
    expect(retained.entityId, original.entityId);
    expect(retained.data, original.data);
    expect(retained.status, SyncStatus.failed);
    expect(retained.lastError, attentionMarkerIndeterminate);

    await service.processQueue(force: true);
    expect(api.calls, 1, reason: 'the possibly completed effect is not resent');
  });

  test('FR-009: file confirmation keeps its stable path and its request key',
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
      enabledLegacyOperations: kTestEnabledLegacyReplays,
      api: _IndeterminateOnceApi(),
      queue: queue,
      uploadReplay: (operation) async {
        replayed.add(operation);
        if (replayed.length == 1) throw _indeterminate('/files/confirm');
      },
    );

    await service.processQueue(force: true);
    await service.processQueue(force: true);

    expect(replayed, hasLength(1));
    expect(queue.all.single.id, original.id);
    expect(queue.all.single.data['uploadedPath'],
        'tenant-1/user-1/stable-object.jpg',);
  });

  test('FR-009: a generic retry does not resend an indeterminate intent',
      () async {
    final queue = await makeQueue([makeOp(id: 'first-key')]);
    final api = _IndeterminateOnceApi();
    final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,);

    await service.processQueue(force: true);

    expect(queue.all.single.status, SyncStatus.failed);
    expect(await queue.requeueFailed(), 0);
    expect(queue.all.single.status, SyncStatus.failed);
    expect(queue.all.single.id, 'first-key');
  });
}
