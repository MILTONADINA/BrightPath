// Regression tests for Finding F-008:
//   On a shared device, the sync drain must be fenced to the session user, so:
//   - an op enqueued by user A is NOT drained under user B's session (which
//     would misattribute server-derived fields like clinic.attended_by /
//     round.officer_id to B);
//   - while signed OUT (sessionUser == null) nothing drains, so a post-logout
//     401 can't burn ops to permanently-failed.
//   The op carries the creating userId end-to-end (serialized + restored).
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart';
import '../../helpers/isolated_sync_queue.dart';

SyncOperation _userOp(String id, String userId) => SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: 'grades',
      entityId: 'entity-$id',
      data: {'id': 'entity-$id'},
      tenantId: 'tenant-1',
      userId: userId,
    );

void main() {
  group('F-008 — userId is carried end-to-end', () {
    test('userId round-trips through JSON', () {
      final op = _userOp('op-1', 'user-A');
      final restored = SyncOperation.fromJson(op.toJson());
      expect(restored.userId, 'user-A');
    });

    test('copyWith preserves and can override userId', () {
      final op = _userOp('op-1', 'user-A');
      expect(op.copyWith().userId, 'user-A');
      expect(op.copyWith(userId: 'user-B').userId, 'user-B');
    });

    test('legacy ops (no userId key) decode to empty string', () {
      final json = opLegacyJson();
      final decoded = SyncOperation.fromJson(json);
      expect(decoded.userId, '');
      // Its stored mode name selects no resolution rule (FR-020).
      expect(decoded.status, SyncStatus.pending);
      expect(decoded.toJson()['conflictStrategy'], 'held');
    });
  });

  group('F-008 — per-user drain fencing', () {
    test('user B does NOT drain user A\'s op', () async {
      final api = RecordingApiClient();
      final queue = isolatedSyncQueue(storage: FakeSecureStorage());
      await queue.init();
      await queue.enqueue(_userOp('op-1', 'user-A'));

      // Session is user B.
      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        currentUserId: () => 'user-B',
      );
      final processed = await service.processQueue();

      expect(processed, 0, reason: 'foreign-user op must be skipped');
      expect(api.calls, isEmpty, reason: 'no POST under B\'s JWT');
      expect(queue.pendingCount, 1, reason: 'op preserved for its owner');
    });

    test('user A drains their own op', () async {
      final api = RecordingApiClient();
      final queue = isolatedSyncQueue(storage: FakeSecureStorage());
      await queue.init();
      await queue.enqueue(_userOp('op-1', 'user-A'));

      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        currentUserId: () => 'user-A',
      );
      final processed = await service.processQueue();

      expect(processed, 1);
      expect(api.calls, contains('POST /sync/record/grades'));
      expect(queue.pendingCount, 0);
    });

    test('signed OUT (null user) drains nothing — no post-logout burn',
        () async {
      final api = RecordingApiClient()..shouldThrow = true; // would 401/fail
      final queue = isolatedSyncQueue(storage: FakeSecureStorage());
      await queue.init();
      await queue.enqueue(_userOp('op-1', 'user-A'));

      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        currentUserId: () => null,
      );
      final processed = await service.processQueue();

      expect(processed, 0);
      expect(api.calls, isEmpty, reason: 'no drain attempt while logged out');
      expect(queue.pendingCount, 1, reason: 'op not burned to failed');
      expect(queue.failedCount, 0);
      expect(queue.all.single.retries, 0);
    });

    test('legacy (empty-userId) op drains for any signed-in user', () async {
      final api = RecordingApiClient();
      final queue = isolatedSyncQueue(storage: FakeSecureStorage());
      await queue.init();
      await queue.enqueue(_userOp('op-1', '')); // no creator recorded

      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        currentUserId: () => 'user-B',
      );
      final processed = await service.processQueue();
      expect(processed, 1);
    });

    test('with NO fencing provider (legacy/test) the drain is unfenced',
        () async {
      final api = RecordingApiClient();
      final queue = isolatedSyncQueue(storage: FakeSecureStorage());
      await queue.init();
      await queue.enqueue(_userOp('op-1', 'user-A'));

      // No currentUserId → backward-compatible behaviour (drains everything).
      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
      );
      expect(await service.processQueue(), 1);
    });
  });
}

/// A persisted op JSON WITHOUT the userId/lastAttemptAt keys (pre-F-008).
Map<String, dynamic> opLegacyJson() => {
      'id': 'op-1',
      'type': 'create',
      'table': 'grades',
      'entityId': 'e-1',
      'data': {'id': 'e-1'},
      'timestamp': 123,
      'retries': 0,
      'status': 'pending',
      'conflictStrategy': 'lastWriteWins',
      'tenantId': 'tenant-1',
      'lastError': null,
    };
