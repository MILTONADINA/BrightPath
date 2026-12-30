import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/isolated_sync_queue.dart';

SyncOperation _makeOp({
  String id = 'op-1',
  SyncOperationType type = SyncOperationType.create,
  String table = 'grades',
  String tenantId = 'tenant-1',
  SyncStatus status = SyncStatus.pending,
  int retries = 0,
}) {
  final op = SyncOperation(
    id: id,
    type: type,
    table: table,
    entityId: 'entity-$id',
    data: {'key': 'value'},
    tenantId: tenantId,
    retries: retries,
    status: status,
  );
  return op;
}

void main() {
  late FakeSecureStorage fakeStorage;
  late SyncQueueManager manager;

  setUp(() async {
    fakeStorage = FakeSecureStorage();
    manager = isolatedSyncQueue(storage: fakeStorage);
    await manager.init();
  });

  group('SyncQueueManager', () {
    test('enqueue adds operation to queue', () async {
      expect(manager.pendingCount, 0);

      await manager.enqueue(_makeOp());

      expect(manager.pendingCount, 1);
      expect(manager.pending.first.id, 'op-1');
      expect(manager.pending.first.table, 'grades');
    });

    test('enqueue persists to storage', () async {
      await manager.enqueue(_makeOp());

      final raw = fakeStorage.rawRead('sync_queue');
      expect(raw, isNotNull);

      final decoded = jsonDecode(raw!) as List;
      expect(decoded.length, 1);
      expect((decoded[0] as Map)['id'], 'op-1');
    });

    test('pending returns only pending operations', () async {
      await manager.enqueue(_makeOp(id: 'op-1'));
      await manager.enqueue(_makeOp(id: 'op-2'));
      await manager.enqueue(_makeOp(id: 'op-3'));

      // Mark one as syncing
      await manager.markSyncing('op-2');

      final pending = manager.pending;
      expect(pending.length, 2);
      expect(pending.map((o) => o.id).toList(), ['op-1', 'op-3']);
    });

    test('max queue size constant is 500', () {
      expect(SyncQueueManager.maxQueueSize, 500);
    });

    test('enqueue retains exhausted-retry operations when at capacity',
        () async {
      // Failed entries remain user-visible and recoverable; hitting capacity
      // must reject the new write instead of silently deleting evidence.
      for (var i = 0; i < SyncQueueManager.maxQueueSize; i++) {
        final op = _makeOp(id: 'old-$i');
        op.status = SyncStatus.failed;
        op.retries = SyncQueueManager.maxRetries;
        await manager.enqueue(op);
      }
      expect(manager.all, hasLength(SyncQueueManager.maxQueueSize));

      await expectLater(
        manager.enqueue(_makeOp(id: 'new-op')),
        throwsStateError,
      );

      expect(manager.all, hasLength(SyncQueueManager.maxQueueSize));
      expect(manager.all.any((op) => op.id == 'new-op'), isFalse);
      expect(manager.all.any((op) => op.id == 'old-0'), isTrue);
      expect(manager.all.any((op) => op.id == 'old-499'), isTrue);
    });

    test('max retries constant is 5', () {
      expect(SyncQueueManager.maxRetries, 5);
    });

    test('markFailed increments retries and keeps pending until max', () async {
      await manager.enqueue(_makeOp(id: 'op-1'));

      // Fail it once -- should stay pending
      await manager.markFailed('op-1', 'network error');
      final ops = manager.pending;
      expect(ops.length, 1);
      expect(ops.first.retries, 1);
      expect(ops.first.lastError, 'network error');

      // Fail it up to max retries
      for (var i = 2; i <= SyncQueueManager.maxRetries; i++) {
        await manager.markFailed('op-1', 'error $i');
      }

      // Should now be failed, not pending
      expect(manager.pendingCount, 0);
      expect(manager.failedCount, 1);
    });

    test('markCompleted removes operation from queue', () async {
      await manager.enqueue(_makeOp(id: 'op-1'));
      await manager.enqueue(_makeOp(id: 'op-2'));

      await manager.markCompleted('op-1');

      expect(manager.pendingCount, 1);
      expect(manager.pending.first.id, 'op-2');
    });

    test('markConflicted sets status and reason', () async {
      await manager.enqueue(_makeOp(id: 'op-1'));

      await manager.markConflicted('op-1', 'version mismatch');

      expect(manager.conflictedCount, 1);
      expect(manager.pendingCount, 0);
    });

    test('clearAll empties the queue', () async {
      await manager.enqueue(_makeOp(id: 'op-1'));
      await manager.enqueue(_makeOp(id: 'op-2'));

      await manager.clearAll();

      expect(manager.pendingCount, 0);
      expect(manager.failedCount, 0);
    });

    test('init restores queue from storage', () async {
      // Enqueue an operation and persist it
      await manager.enqueue(_makeOp(id: 'persisted-op'));

      // Create a new manager from the same storage
      final manager2 = isolatedSyncQueue(storage: fakeStorage);
      await manager2.init();

      expect(manager2.pendingCount, 1);
      expect(manager2.pending.first.id, 'persisted-op');
    });
  });

  group('SyncOperation', () {
    test('toJson and fromJson roundtrip', () {
      final op = _makeOp(id: 'rt-1', table: 'attendance', tenantId: 't-99');
      final json = op.toJson();
      final restored = SyncOperation.fromJson(json);

      expect(restored.id, 'rt-1');
      expect(restored.table, 'attendance');
      expect(restored.tenantId, 't-99');
      expect(restored.type, SyncOperationType.create);
      expect(restored.status, SyncStatus.pending);
      expect(restored.toJson()['conflictStrategy'], 'held');
    });

    test('a new operation is held for review', () {
      final op = _makeOp();
      expect(op.conflict.server, isNull);
      expect(op.conflict.resolution, isNull);
      expect(op.toJson()['conflictStrategy'], 'held');
    });
  });
}
