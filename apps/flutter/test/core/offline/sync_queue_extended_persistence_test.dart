// test/core/offline/sync_queue_extended_persistence_test.dart
//
// Tests for SyncQueueManager persistence, counts, and idempotency guards.

import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_queue_extended_helpers.dart';
import '../../helpers/isolated_sync_queue.dart';

void main() {
  late FakeSecureStorage storage;
  late SyncQueueManager manager;

  setUp(() async {
    storage = FakeSecureStorage();
    manager = isolatedSyncQueue(storage: storage);
    await manager.init();
  });

  group('SyncQueueManager persistence', () {
    test('uses sync_queue as storage key', () async {
      await manager.enqueue(makeOp(id: 'op-1'));

      final raw = storage.rawRead('sync_queue');
      expect(raw, isNotNull);
    });

    test('persisted JSON is a valid list', () async {
      // Use different entityIds to avoid deduplication
      await manager.enqueue(makeOp(id: 'op-1', entityId: 'entity-1'));
      await manager.enqueue(makeOp(id: 'op-2', entityId: 'entity-2'));

      final raw = storage.rawRead('sync_queue');
      final list = jsonDecode(raw!) as List;
      expect(list.length, 2);
    });

    test('new manager instance with same storage restores all statuses', () async {
      // Use different entityIds to avoid deduplication
      await manager.enqueue(makeOp(id: 'op-1', entityId: 'ent-1'));
      // Exhaust retries to get op-1 into failed state
      for (var i = 0; i < SyncQueueManager.maxRetries; i++) {
        await manager.markFailed('op-1', 'timeout');
      }
      await manager.enqueue(makeOp(id: 'op-2', entityId: 'ent-2'));
      await manager.markConflicted('op-2', 'conflict reason');

      final manager2 = isolatedSyncQueue(storage: storage);
      await manager2.init();

      expect(manager2.failedCount, 1);
      expect(manager2.conflictedCount, 1);
    });
  });

  group('conflictedCount', () {
    test('initially zero', () {
      expect(manager.conflictedCount, 0);
    });

    test('increments when operation is conflicted', () async {
      await manager.enqueue(makeOp(id: 'op-1'));
      await manager.markConflicted('op-1', 'server wins');

      expect(manager.conflictedCount, 1);
      expect(manager.pendingCount, 0);
    });

    test('multiple conflicts are counted', () async {
      await manager.enqueue(makeOp(id: 'op-1', entityId: 'ent-a'));
      await manager.enqueue(makeOp(id: 'op-2', entityId: 'ent-b'));
      await manager.markConflicted('op-1', 'reason 1');
      await manager.markConflicted('op-2', 'reason 2');

      expect(manager.conflictedCount, 2);
    });
  });

  group('failed getter', () {
    test('returns empty list initially', () {
      expect(manager.failed, isEmpty);
    });

    test('returns failed operations', () async {
      await manager.enqueue(makeOp(id: 'op-1'));
      // Exhaust retries
      for (var i = 0; i < SyncQueueManager.maxRetries; i++) {
        await manager.markFailed('op-1', 'err');
      }

      expect(manager.failed.length, 1);
      expect(manager.failed.first.id, 'op-1');
    });
  });

  group('markSyncing / markCompleted / markFailed with missing id', () {
    test('markSyncing is a no-op for unknown id', () async {
      await manager.enqueue(makeOp(id: 'op-1'));
      await manager.markSyncing('nonexistent'); // should not throw

      expect(manager.pendingCount, 1); // op-1 still pending
    });

    test('markCompleted is a no-op for unknown id', () async {
      await manager.enqueue(makeOp(id: 'op-1'));
      await manager.markCompleted('nonexistent');

      expect(manager.pendingCount, 1);
    });

    test('markFailed is a no-op for unknown id', () async {
      await manager.markFailed('nonexistent', 'error'); // should not throw
      expect(manager.failedCount, 0);
    });
  });
}
