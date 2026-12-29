// test/core/offline/sync_foreground_recovery_test.dart
//
// FR-015 (BP-OFFLINE-FOREGROUND-RECOVERY-001): with background work disabled
// and the process killed, the foreground resume must still reconcile the
// queue. Background execution is not a correctness dependency.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/background_sync.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart';
import '../../helpers/isolated_sync_queue.dart';

void main() {
  group('FR-015 foreground recovery without background execution', () {
    test(
      'FR-015 a killed process leaves the queue; a fresh foreground resume drains it with no background task',
      () async {
        final storage = FakeSecureStorage();

        // Process 1 authors the work and is killed before any sync runs.
        final authoring = isolatedSyncQueue(storage: storage);
        await authoring.init();
        await authoring.enqueue(makeOp(id: 'fg-1'));
        await authoring.enqueue(makeOp(id: 'fg-2', tenantId: 'tenant-1'));
        expect(authoring.pendingCount, 2);

        // Process 2 is a foreground resume: no WorkManager, no isolate.
        final resumed = isolatedSyncQueue(storage: storage);
        await resumed.init();
        expect(resumed.pendingCount, 2, reason: 'queue survives process death');

        final api = RecordingApiClient();
        final processed = await SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: resumed,
        ).processQueue();

        expect(processed, 2);
        expect(resumed.pendingCount, 0);
        expect(
          api.calls.where((c) => c == 'POST /sync/record/grades'),
          hasLength(2),
        );
      },
    );

    test(
      'FR-015 the foreground path and the background flush converge on the same queue result',
      () async {
        final storage = FakeSecureStorage();
        final seed = isolatedSyncQueue(storage: storage);
        await seed.init();
        await seed.enqueue(makeOp(id: 'fg-3', table: 'messages'));

        // Background flush (the shared runQueueFlush wiring) on this queue.
        final bgApi = RecordingApiClient();
        final bgQueue = isolatedSyncQueue(storage: storage);
        final bgProcessed = await runQueueFlush(
          api: bgApi,
          queue: bgQueue,
          messageReplay: (op) async => bgApi.post<void>('/messages'),
        );
        // A typed-path op: the background wiring never enables a legacy
        // generic replay (FR-003), so convergence is proved on a typed replay.
        expect(bgProcessed, 1);
        expect(bgQueue.pendingCount, 0);

        // Foreground on an identical, freshly persisted queue: same outcome.
        final fgStorage = FakeSecureStorage();
        final fgSeed = isolatedSyncQueue(storage: fgStorage);
        await fgSeed.init();
        await fgSeed.enqueue(makeOp(id: 'fg-3', table: 'messages'));
        final fgApi = RecordingApiClient();
        final fgQueue = isolatedSyncQueue(storage: fgStorage);
        await fgQueue.init();
        final fgProcessed = await SyncService(
          api: fgApi,
          queue: fgQueue,
          messageReplay: (op) async => fgApi.post<void>('/messages'),
        ).processQueue();

        expect(fgProcessed, bgProcessed);
        expect(fgQueue.pendingCount, bgQueue.pendingCount);
        expect(fgApi.calls, bgApi.calls);
      },
    );
  });
}
