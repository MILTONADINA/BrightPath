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
      await manager.enqueue(
        makeOp(
          id: 'c-$i',
          entityId: 'entity-$i',
          status: SyncStatus.conflicted,
          timestamp: i, // ascending so 'oldest' is deterministic
        ),
      );
    }
  }

  group('R4-24 — conflicted ops are evictable (no cap starvation)', () {
    test('a full queue of conflicted ops admits a NEW pending write', () async {
      // Before R4-24 this threw StateError and blocked the new write.
      await fillConflicted(SyncQueueManager.maxQueueSize);
      expect(manager.conflictedCount, SyncQueueManager.maxQueueSize);

      await manager.enqueue(
        makeOp(
          id: 'fresh-pending',
          entityId: 'fresh',
          status: SyncStatus.pending,
          timestamp: 999999,
        ),
      );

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
      await manager.enqueue(
        makeOp(
          id: 'c-keep',
          entityId: 'keep',
          table: 'grades',
          data: {'mark': 88},
          status: SyncStatus.conflicted,
        ),
      );

      await manager.requeueConflicted();

      final op = manager.pending.single;
      expect(op.id, 'c-keep');
      expect(op.table, 'grades');
      expect(op.data['mark'], 88);
    });
  });

  group('R13-05 — "Keep my changes" advances past the stale base version', () {
    // A conflicted op ALWAYS carries the original `_base_updated_at` it was
    // first sent with (set by the sync_payloads builders; markConflicted never
    // touches data). If the keep-mine requeue replays that stale base, the
    // backend (assertNoConflict) re-compares it against the still-newer server
    // `updated_at` and returns ANOTHER 409 — an infinite conflict loop where
    // the user's edit is never persisted. The fix strips the optimistic-
    // concurrency sentinels so the replay is an unconditional client-wins write
    // (assertNoConflict short-circuits when no base is supplied) while keeping
    // every user field.
    test(
        'a kept-mine requeue drops _base_updated_at/_version so a replay would '
        'NOT re-conflict, but keeps the user field values', () async {
      await manager.enqueue(
        makeOp(
          id: 'c-loop',
          entityId: 'student-7',
          table: 'grades',
          data: {
            'id': 'student-7',
            'mark': 91, // the teacher's offline edit — MUST be kept
            'notes': 'resit',
            '_base_updated_at': '2026-06-12T08:00:00.000Z', // stale base
            '_version': 3,
          },
          status: SyncStatus.conflicted,
        ),
      );

      await manager.requeueConflicted();

      final op = manager.pending.single;
      // Base version sentinels are gone -> backend assertNoConflict returns
      // early (client write wins) -> the replay SYNCS instead of re-conflicting.
      expect(op.data.containsKey('_base_updated_at'), isFalse);
      expect(op.data.containsKey('_version'), isFalse);
      // The user's field values are preserved verbatim (last-write-wins).
      expect(op.data['id'], 'student-7');
      expect(op.data['mark'], 91);
      expect(op.data['notes'], 'resit');
      // Fresh retry budget so the next drain attempts it immediately.
      expect(op.retries, 0);
      expect(op.status, SyncStatus.pending);
    });

    test('the original conflicted op data map is not mutated in place',
        () async {
      final original = <String, dynamic>{
        'id': 'visit-2',
        'temperature': 38,
        '_base_updated_at': '2026-06-12T09:30:00.000Z',
      };
      await manager.enqueue(
        makeOp(
          id: 'c-immutable',
          entityId: 'visit-2',
          table: 'clinic_visits',
          data: original,
          status: SyncStatus.conflicted,
        ),
      );

      await manager.requeueConflicted();

      // Stripping operates on a copy — the caller's source map is untouched.
      expect(original.containsKey('_base_updated_at'), isTrue);
      expect(
        manager.pending.single.data.containsKey('_base_updated_at'),
        isFalse,
      );
    });
  });

  group('operation-scoped conflict resolution', () {
    test('keep-mine requeues only the selected owned conflict', () async {
      await manager.enqueue(
        makeOp(
          id: 'selected',
          entityId: 'grade-1',
          table: 'grades',
          tenantId: 'tenant-1',
          userId: 'user-1',
          data: {'mark': 88, '_base_updated_at': 'stale', '_version': 2},
          status: SyncStatus.conflicted,
        ),
      );
      await manager.enqueue(
        makeOp(
          id: 'sibling',
          entityId: 'attendance-1',
          table: 'attendance_records',
          tenantId: 'tenant-1',
          userId: 'user-1',
          status: SyncStatus.conflicted,
        ),
      );

      expect(
        await manager.requeueConflictById(
          'selected',
          userId: 'user-1',
          tenantId: 'tenant-1',
        ),
        isTrue,
      );

      expect(manager.pending.single.id, 'selected');
      expect(
          manager.pending.single.data.containsKey('_base_updated_at'), false);
      expect(manager.pending.single.data.containsKey('_version'), false);
      expect(manager.conflicted.single.id, 'sibling');
    });

    test('accept-server discards only the selected owned conflict', () async {
      await manager.enqueue(
        makeOp(
          id: 'selected',
          entityId: 'grade-1',
          tenantId: 'tenant-1',
          userId: 'user-1',
          status: SyncStatus.conflicted,
        ),
      );
      await manager.enqueue(
        makeOp(
          id: 'sibling',
          entityId: 'grade-2',
          tenantId: 'tenant-1',
          userId: 'user-1',
          status: SyncStatus.conflicted,
        ),
      );

      expect(
        await manager.discardConflictById(
          'selected',
          userId: 'user-1',
          tenantId: 'tenant-1',
        ),
        isTrue,
      );

      expect(manager.all.single.id, 'sibling');
      expect(manager.all.single.status, SyncStatus.conflicted);
    });

    test('foreign scope and non-conflicted ids are fail-closed', () async {
      await manager.enqueue(
        makeOp(
          id: 'conflict',
          entityId: 'grade-1',
          tenantId: 'tenant-1',
          userId: 'user-1',
          status: SyncStatus.conflicted,
        ),
      );
      await manager.enqueue(
        makeOp(
          id: 'pending',
          entityId: 'grade-2',
          tenantId: 'tenant-1',
          userId: 'user-1',
        ),
      );

      expect(
        await manager.requeueConflictById(
          'conflict',
          userId: 'user-2',
          tenantId: 'tenant-1',
        ),
        isFalse,
      );
      expect(
        await manager.discardConflictById(
          'conflict',
          userId: 'user-1',
          tenantId: 'tenant-2',
        ),
        isFalse,
      );
      expect(
        await manager.discardConflictById(
          'pending',
          userId: 'user-1',
          tenantId: 'tenant-1',
        ),
        isFalse,
      );
      expect(manager.all, hasLength(2));
      expect(manager.conflicted.single.id, 'conflict');
      expect(manager.pending.single.id, 'pending');
    });
  });
}
