// test/core/offline/sync_service_message_replay_test.dart
//
// DATA-LOSS regression: an offline chat-send queued as a `messages`
// SyncOperation MUST be drained via the injected MessageReplay, NOT POSTed
// verbatim to /sync/record/messages — the backend's ALLOWED_SYNC_TABLES
// intentionally EXCLUDES `messages`, so the generic path would 400 and burn the
// op to `failed`, silently losing the user's typed text.

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import 'sync_service_test_helpers.dart';

SyncOperation _messageOp({String id = 'message_c1'}) => SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: 'messages',
      entityId: 'c1',
      tenantId: '',
      userId: 'user-1',
      data: const {
        'conversationId': 'conv-1',
        'content': 'queued offline',
        'clientMessageId': 'c1',
        'contentType': 'text',
        'attachmentUrl': 'https://cdn/a.png',
        'replyToId': 'parent-1',
      },
    );

void main() {
  group('SyncService — messages replay dispatch', () {
    test('drains a messages op via the injected replay, not /sync/record',
        () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([_messageOp()]);

      final replayed = <SyncOperation>[];
      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        messageReplay: (op) async => replayed.add(op),
        // upload replay still wired so the dispatch doesn't accidentally hit it.
        uploadReplay: (op) async => fail('uploadReplay must not be called'),
      );

      final processed = await service.processQueue();

      expect(processed, 1);
      expect(replayed, hasLength(1));
      expect(replayed.single.table, 'messages');
      expect(replayed.single.data['content'], 'queued offline');
      expect(replayed.single.data['clientMessageId'], 'c1');
      expect(queue.pendingCount, 0);
      // It was NEVER POSTed to the generic sync endpoint (which 400s).
      expect(
        api.calls.any((c) => c.contains('/sync/record/messages')),
        isFalse,
        reason: 'messages must not hit the rejected generic sync endpoint',
      );
    });

    test('a TRANSIENT replay failure keeps the message op queued — not lost',
        () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([_messageOp()]);

      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        messageReplay: (op) async => throw Exception('messages 500'),
      );

      final processed = await service.processQueue();

      expect(processed, 0);
      // Retryable error → still in the queue (burned one retry, < 5).
      expect(queue.pendingCount, 1);
      expect(queue.pending.single.retries, 1);
      expect(queue.failedCount, 0);
    });

    test('a CONNECTIVITY replay failure does NOT burn a retry (F-007)',
        () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([_messageOp()]);

      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        messageReplay: (op) async => throw DioException(
          requestOptions: RequestOptions(path: '/messages'),
          type: DioExceptionType.connectionError,
        ),
      );

      final processed = await service.processQueue();

      expect(processed, 0);
      expect(queue.pendingCount, 1);
      // Never reached the server → retry budget untouched.
      expect(queue.pending.single.retries, 0);
    });

    test('non-messages ops still use the generic /sync/record path', () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([makeOp(id: 'grade-1', table: 'grades')]);

      var replayCalled = false;
      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        messageReplay: (op) async => replayCalled = true,
      );

      await service.processQueue();

      expect(replayCalled, isFalse);
      expect(api.calls, contains('POST /sync/record/grades'));
    });
  });
}
