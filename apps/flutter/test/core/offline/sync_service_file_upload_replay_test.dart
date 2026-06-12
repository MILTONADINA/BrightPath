// test/core/offline/sync_service_file_upload_replay_test.dart
//
// R4-05 regression: the offline file-upload queue MUST be drained via the
// injected presigned-replay, NOT POSTed verbatim to /sync/record/file_uploads
// (the backend's ALLOWED_SYNC_TABLES rejects `file_uploads` → HTTP 400, which
// would burn the op to `failed` and silently drop the user's attachment).
//
// Before the fix: a `file_uploads` op hit the generic create path
// (`POST /sync/record/file_uploads`) and was lost. After: the op is handed to
// the injected [FileUploadReplay] and, on success, removed from the queue.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import 'sync_service_test_helpers.dart';

SyncOperation _uploadOp({String id = 'upload_1'}) => SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: 'file_uploads',
      entityId: '/cache/img_$id.jpg',
      tenantId: '',
      data: {'filePath': '/cache/img_$id.jpg', 'context': 'message'},
    );

void main() {
  group('SyncService — R4-05 file_uploads replay', () {
    test('drains a file_uploads op via the injected replay, not /sync/record',
        () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([_uploadOp()]);

      final replayed = <SyncOperation>[];
      final service = SyncService(
        api: api,
        queue: queue,
        uploadReplay: (op) async => replayed.add(op),
      );

      final processed = await service.processQueue();

      // The op was handed to the replay, completed, and left the queue.
      expect(processed, 1);
      expect(replayed, hasLength(1));
      expect(replayed.single.table, 'file_uploads');
      expect(replayed.single.data['filePath'], '/cache/img_upload_1.jpg');
      expect(queue.pendingCount, 0);
      // It was NEVER POSTed to the generic sync endpoint (which 400s).
      expect(
        api.calls.any((c) => c.contains('/sync/record/file_uploads')),
        isFalse,
        reason: 'file_uploads must not hit the rejected generic sync endpoint',
      );
    });

    test('a failing replay marks the op for retry — it is NOT lost', () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([_uploadOp()]);

      final service = SyncService(
        api: api,
        queue: queue,
        uploadReplay: (op) async => throw Exception('storage 500'),
      );

      final processed = await service.processQueue();

      // Replay threw → op stays in the queue (pending for retry), not dropped.
      expect(processed, 0);
      expect(queue.pendingCount + queue.failedCount, 1);
    });

    test('non file_uploads ops still use the generic /sync/record path',
        () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([makeOp(id: 'grade-1', table: 'grades')]);

      var replayCalled = false;
      final service = SyncService(
        api: api,
        queue: queue,
        uploadReplay: (op) async => replayCalled = true,
      );

      await service.processQueue();

      expect(replayCalled, isFalse);
      expect(api.calls, contains('POST /sync/record/grades'));
    });
  });
}
