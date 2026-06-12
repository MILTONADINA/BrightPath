// test/core/offline/sync_queue_conflict_resolution_test.dart
//
// R4-24 regression: conflicted sync ops must NOT accumulate forever against the
// 500-op cap with no clear path. Two guarantees:
//   1. The capacity guard now treats conflicted ops as terminal/evictable, so
//      dead conflicts can never starve the cap and block NEW offline writes.
//   2. An explicit UI-reachable resolution path exists (conflicted / discard /
//      requeue) so the user is never stuck with un-purgeable dead slots.
//
// Before the fix: a queue full of conflicted ops made enqueue() throw
// StateError and there was no non-debug way to clear them.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_conflict_ops.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_queue_extended_helpers.dart';

void main() {
  late SyncQueueManager manager;

  setUp(() async {
    manager = SyncQueueManager(storage: FakeSecureStorage());
    await manager.init();
  });

  Future<void> fillConflicted(int count) async {
    for (var i = 0; i < count; i++) {
      await manager.enqueue(makeOp(
        id: 'c-$i',
        entityId: 'entity-$i',
        status: SyncStatus.conflicted,
        timestamp: i, // ascending so 'oldest' is deterministic
      ),);
    }
  }

  group('R4-24 — conflicted ops are evictable (no cap starvation)', () {
    test('a full queue of conflicted ops admits a NEW pending write', () async {
      // Before R4-24 this threw StateError and blocked the new write.
      await fillConflicted(SyncQueueManager.maxQueueSize);
      expect(manager.conflictedCount, SyncQueueManager.maxQueueSize);

      await manager.enqueue(makeOp(
        id: 'fresh-pending',
        entityId: 'fresh',
        status: SyncStatus.pending,
        timestamp: 999999,
      ),);

      expect(manager.pendingCount, 1);
      expect(manager.pending.single.id, 'fresh-pending');
      // The OLDEST conflicted op was evicted to make room.
      expect(
        manager.conflictedCount,
        SyncQueueManager.maxQueueSize - 1,
      );
      expect(manager.all.any((o) => o.id == 'c-0'), isFalse);
    });
  });

  group('R4-24 — explicit conflict resolution path', () {
    test('conflicted getter surfaces conflicted ops for the UI', () async {
      await fillConflicted(3);
      await manager.enqueue(makeOp(id: 'p-1', entityId: 'p-1'));

      final conflicts = manager.conflicted;
      expect(conflicts, hasLength(3));
      expect(conflicts.every((o) => o.status == SyncStatus.conflicted), isTrue);
    });

    test('discardConflicted removes them and frees the slots', () async {
      await fillConflicted(3);
      await manager.enqueue(makeOp(id: 'p-1', entityId: 'p-1'));

      final removed = await manager.discardConflicted();

      expect(removed, 3);
      expect(manager.conflictedCount, 0);
      // The unrelated pending op is untouched.
      expect(manager.pendingCount, 1);
    });

    test('requeueConflicted resurrects them as pending for re-apply', () async {
      await fillConflicted(2);

      final requeued = await manager.requeueConflicted();

      expect(requeued, 2);
      expect(manager.conflictedCount, 0);
      expect(manager.pendingCount, 2);
      // Fresh retry budget so the next drain attempts them immediately.
      expect(manager.pending.every((o) => o.retries == 0), isTrue);
    });

    test('requeueConflicted preserves identity + payload', () async {
      await manager.enqueue(makeOp(
        id: 'c-keep',
        entityId: 'keep',
        table: 'grades',
        data: {'mark': 88},
        status: SyncStatus.conflicted,
      ),);

      await manager.requeueConflicted();

      final op = manager.pending.single;
      expect(op.id, 'c-keep');
      expect(op.table, 'grades');
      expect(op.data['mark'], 88);
    });
  });
}
