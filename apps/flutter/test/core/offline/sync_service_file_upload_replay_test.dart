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
import 'package:brightpath/core/services/file_upload_service.dart';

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
        enabledLegacyOperations: kTestEnabledLegacyReplays,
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

    test('a TRANSIENT replay failure keeps the op queued for retry — not lost',
        () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([_uploadOp()]);

      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        uploadReplay: (op) async => throw Exception('storage 500'),
      );

      final processed = await service.processQueue();

      // Generic (retryable) error → op stays in the queue, NOT dropped.
      expect(processed, 0);
      expect(queue.pendingCount + queue.failedCount, 1);
      // First transient failure burns one retry but is still pending (< 5).
      expect(queue.pending.single.retries, 1);
      expect(queue.failedCount, 0);
    });

    test(
        'a NON-retryable replay (source file gone) DEAD-LETTERS the op — '
        'it is NOT silently removed (R4-44)', () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([_uploadOp()]);

      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        uploadReplay: (op) async => throw const FileUploadNonRetryableException(
          'Queued upload source file is gone — cannot replay.',
        ),
      );

      final processed = await service.processQueue();

      // The op did NOT complete (nothing uploaded) and was NOT silently dropped.
      expect(processed, 0);
      // It landed in the dead-letter (`failed`) state on the FIRST attempt —
      // not after exhausting 5 retries, and not removed from the queue.
      expect(queue.failedCount, 1);
      expect(queue.pendingCount, 0);
      expect(queue.all, hasLength(1), reason: 'op must survive as dead-letter');
      final dead = queue.failed.single;
      expect(dead.table, 'file_uploads');
      expect(dead.status, SyncStatus.failed);
      expect(dead.lastError, contains('source file is gone'));
      // The failed count is exactly what SyncState surfaces to the banner, so
      // the user sees "1 change couldn't sync" instead of losing the attachment.
    });

    test(
        'a dead-lettered upload is recoverable via requeueFailed (banner retry)',
        () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([_uploadOp()]);
      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        uploadReplay: (op) async => throw const FileUploadNonRetryableException(
          'source file is gone',
        ),
      );

      await service.processQueue();
      expect(queue.failedCount, 1);

      // The "Tap to retry" banner action resurrects failed ops to pending.
      final requeued = await queue.requeueFailed();
      expect(requeued, 1);
      expect(queue.failedCount, 0);
      expect(queue.pendingCount, 1);
    });

    test(
        'R74: a replay whose RECONCILE fails non-retryably (entity unreachable) '
        'DEAD-LETTERS the op — the server URL is not silently dropped',
        () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([_uploadOp()]);

      // The upload itself SUCCEEDED but the reconcile target (conversation /
      // message) could not be located → FileUploadReconcileException, which is a
      // FileUploadNonRetryableException → the drain dead-letters it (R4-44).
      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        uploadReplay: (op) async => throw const FileUploadReconcileException(
          'chat_image upload has no conversationId/clientMessageId to reconcile.',
        ),
      );

      final processed = await service.processQueue();

      expect(processed, 0);
      expect(queue.failedCount, 1);
      expect(queue.pendingCount, 0);
      expect(queue.failed.single.status, SyncStatus.failed);
      expect(queue.failed.single.lastError, contains('reconcile'));
    });

    test(
        'R74: a replay whose RECONCILE fails transiently keeps the op queued for '
        'retry — the attachment write-back is not lost', () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([_uploadOp()]);

      // Upload OK, but the /messages POST hit a transient 500 → ordinary error →
      // op stays queued so the write-back is retried (not double-applied: the
      // backend dedupes the resend on clientMessageId).
      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        uploadReplay: (op) async => throw Exception('reconcile 500'),
      );

      final processed = await service.processQueue();

      expect(processed, 0);
      expect(queue.pendingCount, 1);
      expect(queue.pending.single.retries, 1);
      expect(queue.failedCount, 0);
    });

    test('non file_uploads ops still use the generic /sync/record path',
        () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([makeOp(id: 'grade-1', table: 'grades')]);

      var replayCalled = false;
      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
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
