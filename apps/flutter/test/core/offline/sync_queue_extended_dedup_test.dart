// test/core/offline/sync_queue_extended_dedup_test.dart
//
// Tests for SyncQueueManager deduplication behavior.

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

  group('SyncQueueManager deduplication', () {
    test('enqueuing same table+entityId+type updates in place', () async {
      final op1 = makeOp(
        id: 'op-a',
        type: SyncOperationType.update,
        table: 'grades',
        entityId: 'grade-1',
        data: {'score': 70},
      );
      final op2 = makeOp(
        id: 'op-b',
        type: SyncOperationType.update,
        table: 'grades',
        entityId: 'grade-1',
        data: {'score': 85},
      );

      await manager.enqueue(op1);
      await manager.enqueue(op2);

      // Only one pending operation (deduped in-place)
      expect(manager.pendingCount, 1);
      // Data should be from the latest enqueue
      final pending = manager.pending;
      expect(pending.first.data['score'], 85);
    });

    test('preserves a newer base-less grade behind its ambiguous predecessor',
        () async {
      final first = makeOp(
        id: 'grade-create-80',
        type: SyncOperationType.create,
        table: 'grades',
        tenantId: 'tenant-1',
        userId: 'teacher-1',
        entityId: 'assessment-1:student-1',
        data: const {
          '_client_intent': 'create',
          'marks_obtained': 80,
        },
      );
      final successor = makeOp(
        id: 'grade-successor-90',
        type: SyncOperationType.create,
        table: 'grades',
        tenantId: 'tenant-1',
        userId: 'teacher-1',
        entityId: 'assessment-1:student-1',
        data: const {
          '_client_intent': 'create',
          'marks_obtained': 90,
        },
      );

      await manager.enqueue(first);
      await manager.enqueue(successor);

      expect(manager.pending, hasLength(2));
      expect(
        manager.pending.map((operation) => operation.data['marks_obtained']),
        [80, 90],
      );
      expect(
        manager.pending.map((operation) => operation.enqueueSequence),
        [1, 2],
      );
    });

    test('different entityId results in two separate operations', () async {
      await manager.enqueue(
        makeOp(
          id: 'op-1',
          entityId: 'entity-A',
          type: SyncOperationType.update,
        ),
      );
      await manager.enqueue(
        makeOp(
          id: 'op-2',
          entityId: 'entity-B',
          type: SyncOperationType.update,
        ),
      );

      expect(manager.pendingCount, 2);
    });

    test('different operation types are NOT deduplicated', () async {
      await manager.enqueue(
        makeOp(
          id: 'op-1',
          entityId: 'entity-A',
          type: SyncOperationType.create,
        ),
      );
      await manager.enqueue(
        makeOp(
          id: 'op-2',
          entityId: 'entity-A',
          type: SyncOperationType.update,
        ),
      );

      expect(manager.pendingCount, 2);
    });

    test('already-syncing operation is not deduped against new pending op',
        () async {
      await manager.enqueue(
        makeOp(
          id: 'op-1',
          entityId: 'e-1',
          type: SyncOperationType.update,
        ),
      );
      await manager.markSyncing('op-1');

      await manager.enqueue(
        makeOp(
          id: 'op-2',
          entityId: 'e-1',
          type: SyncOperationType.update,
        ),
      );

      // 'op-1' is syncing, 'op-2' is a new pending entry
      expect(manager.pendingCount, 1); // only op-2 is pending
    });
  });
}
