// test/core/offline/sync_service_process_queue_test.dart
//
// Tests for SyncService.processQueue — the periodic queue processor.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_conflict_ops.dart';
import 'package:brightpath/core/offline/sync_rate_limit_bucket.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import 'sync_service_test_helpers.dart';

void main() {
  group('SyncService.processQueue', () {
    test('returns 0 when queue is empty', () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      final processed = await service.processQueue();
      expect(processed, 0);
    });

    test('processes a create operation and calls POST', () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([
        makeOp(id: 'op-1', type: SyncOperationType.create),
      ]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      final processed = await service.processQueue();

      expect(processed, 1);
      expect(api.calls, contains('POST /sync/record/grades'));
      expect(queue.pendingCount, 0);
    });

    test('processes an update operation and calls PATCH', () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([
        makeOp(id: 'op-2', type: SyncOperationType.update),
      ]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      await service.processQueue();

      expect(
        api.calls.any((c) => c.startsWith('PATCH /sync/record/grades')),
        isTrue,
      );
    });

    test('processes a delete operation and calls DELETE', () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([
        makeOp(id: 'op-3', type: SyncOperationType.delete),
      ]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      await service.processQueue();

      expect(
        api.calls.any((c) => c.startsWith('DELETE /sync/record/grades')),
        isTrue,
      );
    });

    test('marks failed when API throws and increments retries', () async {
      final api = RecordingApiClient()..shouldThrow = true;
      final queue = await makeQueue([makeOp(id: 'op-1')]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      final processed = await service.processQueue();

      expect(processed, 0);
      expect(queue.pendingCount + queue.failedCount, 1);
    });

    test('handles 409 conflict by marking conflicted', () async {
      final api = RecordingApiClient()
        ..shouldThrow = true
        ..conflictStatusCode = 409;
      final queue = await makeQueue([makeOp(id: 'op-1')]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      await service.processQueue();

      expect(queue.conflictedCount, 1);
      expect(queue.pendingCount, 0);
    });

    test('persists an exact server tombstone capability with the conflict',
        () async {
      final token = List.filled(64, 'a').join();
      final api = RecordingApiClient()
        ..shouldThrow = true
        ..conflictStatusCode = 409
        ..conflictResponseData = {
          'error': {
            'code': 'SYNC.CONFLICT',
            'details': {'tombstone_token': token},
          },
        };
      final queue = await makeQueue([makeOp(id: 'grade-revival')]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      await service.processQueue();

      expect(queue.conflicted, hasLength(1));
      expect(queue.conflicted.single.id, 'grade-revival');
      expect(queue.conflicted.single.data['_tombstone_token'], token);
      expect(queue.conflicted.single.data, hasLength(3));
    });

    test('does not persist a malformed tombstone capability', () async {
      final api = RecordingApiClient()
        ..shouldThrow = true
        ..conflictStatusCode = 409
        ..conflictResponseData = {
          'error': {
            'code': 'SYNC.CONFLICT',
            'details': {'tombstone_token': 'attacker-controlled-short-token'},
          },
        };
      final queue = await makeQueue([makeOp(id: 'grade-no-token')]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      await service.processQueue();

      expect(queue.conflicted, hasLength(1));
      expect(
        queue.conflicted.single.data.containsKey('_tombstone_token'),
        isFalse,
      );
      expect(queue.conflicted.single.data, hasLength(2));
    });

    test('keeps an in-progress idempotency reservation retryable', () async {
      final api = RecordingApiClient()
        ..shouldThrow = true
        ..conflictStatusCode = 409
        ..conflictResponseData = {
          'error': {
            'code': 'CONFLICT',
            'message':
                'A request with this idempotency key is already being processed',
          },
        };
      final queue = await makeQueue([makeOp(id: 'op-idempotency')]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      await service.processQueue();

      expect(queue.pendingCount, 1);
      expect(queue.conflictedCount, 0);
      expect(queue.pending.single.retries, 0);
    });

    test('does not process the same queue concurrently (_isSyncing guard)',
        () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([makeOp(id: 'op-1')]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      // Fire two concurrent calls
      final f1 = service.processQueue();
      final f2 = service.processQueue(); // should be a no-op (returns 0)

      final results = await Future.wait([f1, f2]);
      // At least one should have processed; combined total <= 1
      expect(results[0] + results[1], lessThanOrEqualTo(1));
    });

    test('skips operation under backoff when timestamp is recent', () async {
      final api = RecordingApiClient();
      // Op with retries=1 but very recent timestamp → backoff not elapsed
      final nowMs = DateTime.now().millisecondsSinceEpoch;
      final op = makeOp(id: 'op-1', retries: 1, timestamp: nowMs);
      final queue = await makeQueue([op]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      final processed = await service.processQueue();

      // Should be skipped due to backoff (retry delay for retries=1 is 30s)
      expect(processed, 0);
      expect(api.calls, isEmpty);
    });

    test('processes a retry whose last-attempt clock is in the future',
        () async {
      final api = RecordingApiClient();
      final future = DateTime.now().millisecondsSinceEpoch + 86400000;
      final op = makeOp(id: 'clock-skew', retries: 1, timestamp: 0)
          .copyWith(lastAttemptAt: future);
      final queue = await makeQueue([op]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      final processed = await service.processQueue();

      expect(processed, 1);
      expect(api.calls, contains('POST /sync/record/grades'));
    });

    test('force sync bypasses local backoff but not server Retry-After',
        () async {
      final now = DateTime.now().millisecondsSinceEpoch;
      final api = RecordingApiClient();
      final localBackoff = makeOp(
        id: 'local-backoff',
        retries: 1,
        timestamp: now,
      );
      final serverDeferred = makeOp(id: 'server-deferred').copyWith(
        retryNotBeforeAt: now + 60000,
        rateLimitBucket: SyncRateLimitBuckets.syncCreate,
        rateLimitObservedAt: now,
      );
      final queue = await makeQueue([localBackoff, serverDeferred]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      final processed = await service.processQueue(force: true);

      expect(processed, 1);
      expect(queue.all.map((op) => op.id), contains('server-deferred'));
    });

    test('processes op with retries=0 immediately (no backoff)', () async {
      final api = RecordingApiClient();
      // Op with retries=0 → no backoff, should process regardless of timestamp
      final op = makeOp(id: 'op-1', retries: 0, timestamp: 0);
      final queue = await makeQueue([op]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      final processed = await service.processQueue();
      expect(processed, 1);
    });

    test('processes multiple operations in order', () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([
        makeOp(id: 'op-1', table: 'attendance'),
        makeOp(id: 'op-2', table: 'grades'),
        makeOp(id: 'op-3', table: 'timetable'),
      ]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      final processed = await service.processQueue();
      expect(processed, 3);
      expect(queue.pendingCount, 0);
    });
  });
}
