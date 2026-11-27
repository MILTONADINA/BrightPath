import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/isolated_sync_queue.dart';

SyncOperation _op(
  String id, {
  String table = 'attendance',
  String entityId = 'e-1',
  Object data = 'v',
}) =>
    SyncOperation(
      id: id,
      type: SyncOperationType.update,
      table: table,
      entityId: entityId,
      data: {'id': entityId, 'value': data},
      tenantId: 'tenant-1',
    );

/// Concurrency-safety regressions for the offline sync queue:
/// (1) a NEWER op must win over an in-flight OLDER op for the same entity;
/// (2) a concurrently-CLAIMED op is applied (drained) exactly once.
void main() {
  test('a newer op supersedes an in-flight older op for the same entity',
      () async {
    final storage = FakeSecureStorage();
    final mgr = isolatedSyncQueue(
      storage: storage,
      lock: isolatedFileSyncQueueLock(),
    );
    await mgr.init();

    // Older op A enqueued and claimed for send (now in-flight = syncing).
    await mgr.enqueue(_op('A', data: 'old'));
    expect(await mgr.claim('A'), isTrue);

    // While A is in-flight, a newer edit for the SAME entity is enqueued.
    await mgr.enqueue(_op('B', data: 'new'));

    // A (stale, in-flight) is flagged superseded; B carries the newer intent.
    final a = mgr.all.firstWhere((o) => o.id == 'A');
    expect(a.superseded, isTrue,
        reason: 'the in-flight older op must be marked superseded',);
    final b = mgr.all.firstWhere((o) => o.id == 'B');
    expect(b.status, SyncStatus.pending);
    expect(b.data['value'], 'new');
    expect(b.superseded, isFalse);
  });

  test('two concurrent drains each claim a pending op only once', () async {
    final storage = FakeSecureStorage();
    // One device lock file, private to this test, shared by both engines.
    final lock = isolatedFileSyncQueueLock();
    // Two managers over the SAME storage = two isolates racing to drain.
    final a = isolatedSyncQueue(storage: storage, lock: lock);
    final b = isolatedSyncQueue(storage: storage, lock: lock);
    await a.init();
    await b.init();

    await a.enqueue(_op('X'));

    // Both isolates try to claim X. claim() is a read-modify-write against
    // durable storage, so the loser re-reads the winner's `syncing` state and
    // backs off — exactly one wins → the op is sent/retried once.
    final resultA = await a.claim('X');
    final resultB = await b.claim('X');

    expect([resultA, resultB].where((r) => r).length, 1,
        reason: 'exactly one drain may claim the op',);

    final reloaded = isolatedSyncQueue(storage: storage, lock: lock);
    await reloaded.init();
    // init re-queues a crash-orphaned syncing op back to pending (idempotent),
    // but it is present exactly once — never duplicated by the double claim.
    expect(reloaded.all.where((o) => o.id == 'X').length, 1);
  });

  test('claim is a no-op once an op is already syncing', () async {
    final mgr = isolatedSyncQueue(
      storage: FakeSecureStorage(),
      lock: isolatedFileSyncQueueLock(),
    );
    await mgr.init();
    await mgr.enqueue(_op('C'));

    expect(await mgr.claim('C'), isTrue);
    expect(await mgr.claim('C'), isFalse, reason: 'already claimed');
    expect(await mgr.claim('missing'), isFalse);
  });
}
