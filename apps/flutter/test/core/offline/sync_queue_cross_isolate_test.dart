import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/isolated_sync_queue.dart';

SyncOperation _op(String id, {String table = 'attendance'}) => SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: table,
      entityId: 'entity-$id',
      data: {'k': id},
      tenantId: 'tenant-1',
    );

/// Cross-isolate lost-update regression (round-12 finding). The foreground
/// [SyncService] and the WorkManager background isolate each run their own
/// [SyncQueueManager] over the SAME secure-storage key. Mutating a stale
/// in-memory snapshot let one isolate's whole-blob write clobber the other's —
/// silently dropping a queued offline write. The read-modify-write persist must
/// MERGE concurrent changes instead.
void main() {
  test('a completion in one isolate preserves a concurrent enqueue from another',
      () async {
    final storage = FakeSecureStorage();
    // One device lock file, private to this test, shared by both engines.
    final lock = isolatedFileSyncQueueLock();

    // Two managers over the SAME storage = the two isolates.
    final foreground = isolatedSyncQueue(storage: storage, lock: lock);
    final background = isolatedSyncQueue(storage: storage, lock: lock);
    await foreground.init();
    await background.init();

    // Foreground drain is mid-flight over op X (loaded into its in-memory queue).
    await foreground.enqueue(_op('X'));
    await background.init(); // background reloads and now also sees [X]

    // Foreground enqueues a NEW offline write Y (e.g. a class's attendance).
    await foreground.enqueue(_op('Y'));

    // Background completes X (its snapshot still remembers X). With the stale
    // whole-blob overwrite this would persist [] and DROP Y; the reload-merge
    // must re-read [X, Y], remove only X, and persist [Y].
    await background.markCompleted('X');

    // A fresh manager (next app start / next isolate) must still see Y.
    final reloaded = isolatedSyncQueue(storage: storage, lock: lock);
    await reloaded.init();
    final ids = reloaded.all.map((o) => o.id).toList();

    expect(ids, contains('Y'), reason: 'Y must survive the concurrent completion');
    expect(ids, isNot(contains('X')), reason: 'X was completed and removed');
  });

  test('two isolates enqueuing concurrently both persist (no lost add)', () async {
    final storage = FakeSecureStorage();
    final lock = isolatedFileSyncQueueLock();
    final a = isolatedSyncQueue(storage: storage, lock: lock);
    final b = isolatedSyncQueue(storage: storage, lock: lock);
    await a.init();
    await b.init();

    await a.enqueue(_op('A'));
    await b.enqueue(_op('B')); // b reloads [A] first, then adds B → [A, B]

    final reloaded = isolatedSyncQueue(storage: storage, lock: lock);
    await reloaded.init();
    final ids = reloaded.all.map((o) => o.id).toSet();
    expect(ids, containsAll(<String>['A', 'B']));
  });
}
