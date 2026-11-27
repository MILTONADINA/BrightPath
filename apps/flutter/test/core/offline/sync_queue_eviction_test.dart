// test/core/offline/sync_queue_eviction_test.dart
//
// Capacity is per user+tenant owner. Every retained entry is recoverable work:
// failed writes can be retried and conflicts require an explicit user choice.
// A new write must never silently evict either category.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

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

  Future<void> fill(
    int count, {
    required SyncStatus status,
    int retries = 0,
  }) async {
    // Bind this test's manager: a fill must never continue into a later
    // test's manager after setUp reassigns the shared variable.
    final target = manager;
    for (var i = 0; i < count; i++) {
      await target.enqueue(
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
    test('preserves retry-exhausted failed work when the queue is full',
        () async {
      // 500 terminal (retry-exhausted) failed ops, ascending timestamps.
      await fill(
        SyncQueueManager.maxQueueSize,
        status: SyncStatus.failed,
        retries: SyncQueueManager.maxRetries,
      );
      expect(manager.failedCount, SyncQueueManager.maxQueueSize);

      expect(
        () => manager.enqueue(
          makeOp(
            id: 'new-pending',
            entityId: 'fresh',
            status: SyncStatus.pending,
            timestamp: 999999,
          ),
        ),
        throwsA(isA<StateError>()),
      );

      expect(manager.pendingCount, 0);
      expect(manager.failedCount, SyncQueueManager.maxQueueSize);
      expect(
        manager.failed.any((o) => o.id == 'op-0-failed'),
        isTrue,
        reason: 'retryable user work must remain available for recovery',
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

    test('preserves conflicts for explicit review when the queue is full',
        () async {
      await fill(
        SyncQueueManager.maxQueueSize,
        status: SyncStatus.conflicted,
        retries: 0,
      );

      expect(
        () => manager.enqueue(
          makeOp(
            id: 'overflow',
            entityId: 'overflow',
            timestamp: 999999,
          ),
        ),
        throwsA(isA<StateError>()),
      );

      expect(manager.pendingCount, 0);
      expect(manager.conflictedCount, SyncQueueManager.maxQueueSize);
      expect(
        manager.all.any((o) => o.id == 'op-0-conflicted'),
        isTrue,
        reason: 'a user-reviewable conflict must not disappear silently',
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
      test('full owner queue preserves every ${terminalCase.label} mutation',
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

        expect(
          () => manager.enqueue(
            makeOp(
              id: 'user-b-new',
              entityId: 'user-b-new-entity',
              userId: 'user-b',
              status: SyncStatus.pending,
              timestamp: 999999,
            ),
          ),
          throwsA(isA<StateError>()),
        );

        expect(
          manager.all.any((op) => op.id == 'user-a-terminal'),
          isTrue,
          reason: 'one account must never discard another account\'s work',
        );
        expect(
          manager.all.any((op) => op.id == 'user-b-terminal'),
          isTrue,
          reason: 'this account\'s recoverable work must remain retained',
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
