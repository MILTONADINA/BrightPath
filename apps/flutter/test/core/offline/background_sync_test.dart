import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/background_sync.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_payloads_field_ops.dart';

import '../../helpers/fake_secure_storage.dart';

/// A queued offline file-upload op, exactly as
/// `FileUploadService._queueForLater` enqueues it.
SyncOperation _uploadOp({String id = 'upload_1'}) => SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: 'file_uploads',
      entityId: '/cache/img_$id.jpg',
      tenantId: '',
      // A path that does not exist on disk: replayQueued treats a missing
      // source as "done" (cache evicted) and completes WITHOUT network — so the
      // assertion is deterministic and isolate-friendly.
      data: {'filePath': '/cache/does_not_exist_$id.jpg', 'context': 'message'},
    );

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

  // R6-02: the background isolate built its SyncService WITHOUT an uploadReplay,
  // so a queued `file_uploads` op null-crashed on `_uploadReplay!`, was caught
  // generically and burned via markFailed. After 5 background cycles the op was
  // permanently `failed` and silently dropped — despite the "will retry" promise.
  test(
      'runQueueFlush drains a queued file_uploads op without crashing or '
      'marking it failed', () async {
    final storage = FakeSecureStorage();
    final seed = SyncQueueManager(storage: storage);
    await seed.init();
    await seed.enqueue(_uploadOp());

    final api = _RecordingApi();
    final queue = SyncQueueManager(storage: storage);

    final processed = await runQueueFlush(api: api, queue: queue);

    // The op was replayed (source missing → treated as done) and left the queue.
    expect(processed, 1, reason: 'upload op must be processed, not crashed');
    expect(queue.failedCount, 0, reason: 'upload op must not be burned to failed');
    expect(queue.pendingCount, 0);
    // It must NOT have been POSTed to the generic sync endpoint (backend 400s).
    expect(
      api.posts.any((p) => p.contains('file_uploads')),
      isFalse,
      reason: 'file_uploads must never hit /sync/record',
    );
  });

  test('runQueueFlush honours an explicitly supplied uploadReplay', () async {
    final storage = FakeSecureStorage();
    final seed = SyncQueueManager(storage: storage);
    await seed.init();
    await seed.enqueue(_uploadOp());

    final api = _RecordingApi();
    final queue = SyncQueueManager(storage: storage);

    final replayed = <SyncOperation>[];
    final processed = await runQueueFlush(
      api: api,
      queue: queue,
      uploadReplay: (op) async => replayed.add(op),
    );

    expect(processed, 1);
    expect(replayed, hasLength(1));
    expect(replayed.single.table, 'file_uploads');
  });
}
