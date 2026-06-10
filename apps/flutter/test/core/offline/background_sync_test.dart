import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/background_sync.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_payloads_field_ops.dart';

import '../../helpers/fake_secure_storage.dart';

/// Records every POST so the test can assert the flush hit /sync/record.
class _RecordingApi extends ApiClient {
  _RecordingApi() : super(storage: FakeSecureStorage());
  final List<String> posts = [];

  @override
  Future<Response<T>> post<T>(String path, {dynamic data}) async {
    posts.add(path);
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

void main() {
  test('runQueueFlush returns 0 and posts nothing for an empty queue',
      () async {
    final api = _RecordingApi();
    final queue = SyncQueueManager(storage: FakeSecureStorage());

    final processed = await runQueueFlush(api: api, queue: queue);

    expect(processed, 0);
    expect(api.posts, isEmpty);
  });

  test('runQueueFlush drains a persisted op via /sync/record/:table', () async {
    final storage = FakeSecureStorage();
    // Seed a pending clinic-visit op, then persist it.
    final seed = SyncQueueManager(storage: storage);
    await seed.init();
    await seed.enqueue(
      SyncFieldPayloads.clinicVisitOp(
        visitId: 'v1',
        studentId: 's1',
        complaint: 'fever',
        tenantId: 'tenant-1',
      ),
    );

    // A fresh manager reading the same storage — exactly what the background
    // isolate constructs.
    final api = _RecordingApi();
    final queue = SyncQueueManager(storage: storage);

    final processed = await runQueueFlush(api: api, queue: queue);

    expect(processed, 1);
    expect(api.posts, contains('/sync/record/clinic_visits'));
  });
}
