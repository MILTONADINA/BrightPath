// test/core/offline/sync_queue_eviction_test.dart
//
// Tests for Finding #23: capacity is per user+tenant owner. A new write may
// evict only that same owner's terminal (retry-exhausted failed/conflicted)
// op, oldest-first; it must never block on or delete another account's retained
// work. A same-owner queue full of unresolved ops surfaces an error.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_queue_extended_helpers.dart';

void main() {
  late SyncQueueManager manager;

  setUp(() async {
    manager = SyncQueueManager(storage: FakeSecureStorage());
    await manager.init();
  });

  Future<void> fill(
    int count, {
    required SyncStatus status,
    int retries = 0,
  }) async {
    for (var i = 0; i < count; i++) {
      await manager.enqueue(
        makeOp(
          id: 'op-$i-${status.name}',
          entityId: 'entity-$i-${status.name}',
          status: status,
          retries: retries,
          timestamp: i, // ascending so 'oldest' is deterministic
        ),
      );
    }
  }

  group('SyncQueueManager capacity guard (Finding #23)', () {
    test('evicts the OLDEST terminal failed op to admit a new write', () async {
      // 500 terminal (retry-exhausted) failed ops, ascending timestamps.
      await fill(
        SyncQueueManager.maxQueueSize,
        status: SyncStatus.failed,
        retries: SyncQueueManager.maxRetries,
      );
      expect(manager.failedCount, SyncQueueManager.maxQueueSize);

      await manager.enqueue(
        makeOp(
          id: 'new-pending',
          entityId: 'fresh',
          status: SyncStatus.pending,
          timestamp: 999999,
        ),
      );

      // New op admitted; queue still capped; oldest terminal (op-0) evicted.
      expect(manager.pendingCount, 1);
      final ids = manager.pending.map((o) => o.id).toList();
      expect(ids, contains('new-pending'));
      expect(
        manager.failed.any((o) => o.id == 'op-0-failed'),
        isFalse,
        reason: 'oldest terminal op should have been evicted first',
      );
    });

    test('NEVER drops a pending op — throws when full of unresolved ops',
        () async {
      // 500 PENDING ops (unresolved) → nothing is terminal/evictable.
      await fill(SyncQueueManager.maxQueueSize, status: SyncStatus.pending);

      expect(
        () => manager.enqueue(makeOp(id: 'overflow', entityId: 'overflow')),
        throwsA(isA<StateError>()),
      );
      // The new op was NOT added, and no pending op was discarded.
      expect(manager.pendingCount, SyncQueueManager.maxQueueSize);
    });

    test('R4-24: evicts the OLDEST conflicted op to admit a new write',
        () async {
      // A conflicted op is server-wins-resolved (the server already holds the
      // newer value), so it is terminal and evictable — it must NOT starve the
      // cap and block a NEW legitimate offline write.
      await fill(
        SyncQueueManager.maxQueueSize,
        status: SyncStatus.conflicted,
        retries: 0,
      );

      await manager.enqueue(
        makeOp(
          id: 'overflow',
          entityId: 'overflow',
          timestamp: 999999,
        ),
      );

      // New op admitted, queue still capped, oldest conflicted (op-0) evicted.
      expect(manager.pendingCount, 1);
      expect(manager.pending.single.id, 'overflow');
      expect(manager.conflictedCount, SyncQueueManager.maxQueueSize - 1);
      expect(
        manager.all.any((o) => o.id == 'op-0-conflicted'),
        isFalse,
        reason: 'oldest conflicted op should have been evicted first',
      );
    });

    test('in-place dedup update is allowed even when the queue is full',
        () async {
      await fill(SyncQueueManager.maxQueueSize, status: SyncStatus.pending);

      // Re-enqueue an EXISTING pending op (same table+entityId+type) → updates
      // in place, never grows the queue, must not trip the capacity guard.
      await manager.enqueue(
        makeOp(
          id: 'dup',
          entityId: 'entity-0-pending',
          data: {'updated': true},
        ),
      );

      expect(manager.pendingCount, SyncQueueManager.maxQueueSize);
      final updated =
          manager.pending.firstWhere((o) => o.entityId == 'entity-0-pending');
      expect(updated.data['updated'], true);
    });

    test('another owner\'s full queue does not block a new offline write',
        () async {
      for (var i = 0; i < SyncQueueManager.maxQueueSize; i++) {
        await manager.enqueue(
          makeOp(
            id: 'user-a-$i',
            entityId: 'user-a-entity-$i',
            userId: 'user-a',
            status: SyncStatus.pending,
            timestamp: i,
          ),
        );
      }

      await manager.enqueue(
        makeOp(
          id: 'user-b-new',
          entityId: 'user-b-new-entity',
          userId: 'user-b',
          status: SyncStatus.pending,
          timestamp: 999999,
        ),
      );

      expect(manager.all, hasLength(SyncQueueManager.maxQueueSize + 1));
      expect(
        manager.all.where((op) => op.userId == 'user-a'),
        hasLength(SyncQueueManager.maxQueueSize),
      );
      expect(
        manager.all.any((op) => op.id == 'user-b-new'),
        isTrue,
      );
    });

    for (final terminalCase in <({
      String label,
      SyncStatus status,
      int retries,
    })>[
      (
        label: 'retry-exhausted failed',
        status: SyncStatus.failed,
        retries: SyncQueueManager.maxRetries,
      ),
      (
        label: 'conflicted',
        status: SyncStatus.conflicted,
        retries: 0,
      ),
    ]) {
      test('never evicts another owner\'s ${terminalCase.label} mutation',
          () async {
        await manager.enqueue(
          makeOp(
            id: 'user-a-terminal',
            entityId: 'user-a-terminal-entity',
            userId: 'user-a',
            status: terminalCase.status,
            retries: terminalCase.retries,
            timestamp: 0,
          ),
        );
        await manager.enqueue(
          makeOp(
            id: 'user-b-terminal',
            entityId: 'user-b-terminal-entity',
            userId: 'user-b',
            status: terminalCase.status,
            retries: terminalCase.retries,
            timestamp: 1,
          ),
        );
        for (var i = 0; i < SyncQueueManager.maxQueueSize - 1; i++) {
          await manager.enqueue(
            makeOp(
              id: 'user-b-$i',
              entityId: 'user-b-entity-$i',
              userId: 'user-b',
              status: SyncStatus.pending,
              timestamp: i + 2,
            ),
          );
        }

        await manager.enqueue(
          makeOp(
            id: 'user-b-new',
            entityId: 'user-b-new-entity',
            userId: 'user-b',
            status: SyncStatus.pending,
            timestamp: 999999,
          ),
        );

        expect(
          manager.all.any((op) => op.id == 'user-a-terminal'),
          isTrue,
          reason: 'one account must never discard another account\'s work',
        );
        expect(
          manager.all.any((op) => op.id == 'user-b-terminal'),
          isFalse,
          reason: 'only this account\'s own terminal work may make room',
        );
        expect(
          manager.all.where((op) => op.userId == 'user-b'),
          hasLength(SyncQueueManager.maxQueueSize),
        );
        expect(manager.all, hasLength(SyncQueueManager.maxQueueSize + 1));
      });
    }
  });
}
