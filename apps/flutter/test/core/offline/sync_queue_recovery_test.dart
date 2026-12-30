// Regression tests for the audit fixes FLT-1/FLT-2/FLT-3:
//   FLT-1 — ops stuck in `syncing` (app killed mid-sync) are re-queued on init
//   FLT-2 — a corrupt persisted queue resets instead of crash-looping startup
//   FLT-3 — the queue is a ChangeNotifier; every mutation notifies listeners
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_payloads_field_ops.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/isolated_sync_queue.dart';

SyncOperation _op(String entity) => SyncFieldPayloads.securityRoundOp(
      roundId: entity,
      checkpoint: 'Gate A',
      tenantId: 'tenant-1',
    );

void main() {
  group('FLT-1 — stuck-syncing crash recovery', () {
    test('an op left in `syncing` is re-queued as pending on init', () async {
      final storage = FakeSecureStorage();
      final q1 = isolatedSyncQueue(storage: storage);
      await q1.init();
      await q1.enqueue(_op('r1'));
      final id = q1.pending.single.id;
      await q1.markSyncing(id);
      expect(q1.pendingCount, 0); // invisible while syncing — the trap

      // Simulate an app kill + relaunch: fresh manager, same storage.
      final q2 = isolatedSyncQueue(storage: storage);
      await q2.init();
      expect(q2.pendingCount, 1,
          reason: 'stuck syncing op must be recovered, not orphaned',);
      expect(q2.pending.single.id, id);
    });

    test('recovery persists, so a third boot still sees the op', () async {
      final storage = FakeSecureStorage();
      final q1 = isolatedSyncQueue(storage: storage);
      await q1.init();
      await q1.enqueue(_op('r1'));
      await q1.markSyncing(q1.pending.single.id);

      await isolatedSyncQueue(storage: storage).init(); // boot 2 recovers
      final q3 = isolatedSyncQueue(storage: storage);
      await q3.init(); // boot 3 reads the persisted recovery
      expect(q3.pendingCount, 1);
    });
  });

  group('FLT-2 — corrupt persisted queue', () {
    test('garbage JSON resets the queue instead of throwing', () async {
      final storage = FakeSecureStorage();
      await storage.write(key: 'sync_queue', value: '{not valid json[');
      final q = isolatedSyncQueue(storage: storage);
      await expectLater(q.init(), completes);
      expect(q.pendingCount, 0);
      // The bad blob is gone — the next boot starts clean too.
      expect(await storage.read(key: 'sync_queue'), isNull);
    });

    test('valid JSON of the wrong shape also resets safely', () async {
      final storage = FakeSecureStorage();
      await storage.write(key: 'sync_queue', value: '{"not":"a list"}');
      final q = isolatedSyncQueue(storage: storage);
      await expectLater(q.init(), completes);
      expect(q.pendingCount, 0);
    });
  });

  group('FLT-3 — live notifications', () {
    test('enqueue/markSyncing/markCompleted each notify listeners', () async {
      final q = isolatedSyncQueue(storage: FakeSecureStorage());
      await q.init();
      var notifications = 0;
      q.addListener(() => notifications++);

      await q.enqueue(_op('r1'));
      expect(notifications, 1);
      final id = q.pending.single.id;
      await q.markSyncing(id);
      expect(notifications, 2);
      await q.markCompleted(id);
      expect(notifications, 3);
    });

    test('markFailed and clearAll notify too', () async {
      final q = isolatedSyncQueue(storage: FakeSecureStorage());
      await q.init();
      await q.enqueue(_op('r1'));
      var notifications = 0;
      q.addListener(() => notifications++);

      await q.markFailed(q.pending.single.id, 'boom');
      expect(notifications, 1);
      await q.clearAll();
      expect(notifications, 2);
    });
  });
}
