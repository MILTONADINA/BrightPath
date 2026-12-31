// test/core/offline/sync_queue_conflict_resolution_test.dart
//
// Conflicted sync ops remain durable until the user explicitly discards or
// requeues them. Capacity pressure must never make that choice on their behalf.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_conflict_ops.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_queue_extended_helpers.dart';
import 'sync_service_test_helpers.dart' show InMemorySyncQueueLock;

void main() {
  late SyncQueueManager manager;

  setUp(() async {
    // A per-test lock: the default OS lock file in the shared system temp
    // directory is contended by every concurrent test process on the host.
    manager = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await manager.init();
  });

  Future<void> fillConflicted(int count, {String userId = ''}) async {
    // Bind this test's manager: a fill must never continue into a later
    // test's manager after setUp reassigns the shared variable.
    final target = manager;
    for (var i = 0; i < count; i++) {
      await target.enqueue(
        makeOp(
          id: 'c-$i',
          entityId: 'entity-$i',
          userId: userId,
          status: SyncStatus.conflicted,
          timestamp: i, // ascending so 'oldest' is deterministic
        ),
      );
    }
  }

  const chosen = '2026-06-12T10:00:00.000Z';

  /// The server refused the row and named [version].
  Future<void> refusedAgainst(String id, String version) =>
      manager.markConflicted(
        id,
        'changed on the server',
        server: ServerVersion(updatedAt: version),
      );

  group('conflict retention at capacity', () {
    test('a full queue preserves every conflict until explicit resolution',
        () async {
      await fillConflicted(SyncQueueManager.maxQueueSize);
      expect(manager.conflictedCount, SyncQueueManager.maxQueueSize);

      expect(
        () => manager.enqueue(
          makeOp(
            id: 'fresh-pending',
            entityId: 'fresh',
            status: SyncStatus.pending,
            timestamp: 999999,
          ),
        ),
        throwsA(isA<StateError>()),
      );

      expect(manager.pendingCount, 0);
      expect(manager.conflictedCount, SyncQueueManager.maxQueueSize);
      expect(manager.all.any((o) => o.id == 'c-0'), isTrue);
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
      await fillConflicted(2, userId: 'user-1');
      // Only a row with a named server version can be chosen.
      expect(await manager.requeueConflicted(userId: 'user-1'), 0);
      await refusedAgainst('c-0', chosen);
      await refusedAgainst('c-1', chosen);

      final requeued = await manager.requeueConflicted(userId: 'user-1');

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
          userId: 'user-1',
          data: {'mark': 88},
          status: SyncStatus.conflicted,
        ),
      );

      await refusedAgainst('c-keep', chosen);
      await manager.requeueConflicted(userId: 'user-1');

      final op = manager.pending.single;
      expect(op.id, 'c-keep');
      expect(op.table, 'grades');
      expect(op.data['mark'], 88);
    });
  });

  group('R13-05 — "Keep my changes" advances past the stale base version', () {
    // A conflicted op still carries the `_base_updated_at` it was first sent
    // with. Replaying that stale base is refused again and again, so keep-mine
    // moves the base to the server version the row was refused against and
    // records the choice against it (FR-020). The base is never dropped: the
    // server refuses the write if the record has moved since.
    const later = '2026-06-12T11:00:00.000Z';

    test(
        'a kept-mine requeue moves the base to the chosen server version and '
        'keeps the user field values; a later change is not overwritten',
        () async {
      await manager.enqueue(
        makeOp(
          id: 'c-loop',
          entityId: 'student-7',
          table: 'grades',
          userId: 'user-1',
          data: {
            'id': 'student-7',
            'mark': 91, // the teacher's offline edit — MUST be kept
            'notes': 'resit',
            '_tombstone_token': List.filled(64, 'b').join(),
            '_base_updated_at': '2026-06-12T08:00:00.000Z', // stale base
            '_version': 3,
          },
          status: SyncStatus.conflicted,
        ),
      );

      await refusedAgainst('c-loop', chosen);
      await manager.requeueConflicted(userId: 'user-1');

      final op = manager.pending.single;
      // The chosen version is the base and positive intent selects the
      // backend's overwrite branch, which still compares that base.
      expect(op.data['_base_updated_at'], chosen);
      expect(op.data.containsKey('_version'), isFalse);
      expect(op.conflict.authorises(chosen), isTrue);
      expect(op.data['_client_intent'], 'overwrite');
      expect(op.data['_tombstone_token'], List.filled(64, 'b').join());
      // The user's field values are preserved verbatim (last-write-wins).
      expect(op.data['id'], 'student-7');
      expect(op.data['mark'], 91);
      expect(op.data['notes'], 'resit');
      // Fresh retry budget so the next drain attempts it immediately.
      expect(op.retries, 0);
      expect(op.status, SyncStatus.pending);

      await refusedAgainst('c-loop', later);
      final held = manager.conflicted.single;
      expect(held.data['_base_updated_at'], chosen);
      expect(held.conflict.authorises(chosen), isFalse);
      expect(held.conflict.authorises(later), isFalse);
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
          table: 'security_rounds',
          userId: 'user-1',
          data: original,
          status: SyncStatus.conflicted,
        ),
      );

      await refusedAgainst('c-immutable', chosen);
      await manager.requeueConflicted(userId: 'user-1');

      // Re-basing operates on a copy — the caller's source map is untouched.
      expect(original['_base_updated_at'], '2026-06-12T09:30:00.000Z');
      expect(manager.pending.single.data['_base_updated_at'], chosen);
      expect(
        manager.pending.single.data.containsKey('_client_intent'),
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

      await refusedAgainst('selected', chosen);
      expect(
        await manager.requeueConflictById(
          'selected',
          userId: 'user-1',
          tenantId: 'tenant-1',
        ),
        isTrue,
      );

      expect(manager.pending.single.id, 'selected');
      expect(manager.pending.single.data['_base_updated_at'], chosen);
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
