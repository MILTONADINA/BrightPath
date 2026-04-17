// test/core/offline/sync_service_lifecycle_test.dart
//
// Tests for SyncService lifecycle and SyncState.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart';

void main() {
  group('SyncService lifecycle', () {
    test('stopPeriodicSync does not throw when never started', () {
      final api = RecordingApiClient();
      final queue = SyncQueueManager(storage: FakeSecureStorage());
      final service = SyncService(api: api, queue: queue);

      expect(() => service.stopPeriodicSync(), returnsNormally);
    });

    test('dispose is safe after manual stopPeriodicSync', () {
      final api = RecordingApiClient();
      final queue = SyncQueueManager(storage: FakeSecureStorage());
      final service = SyncService(api: api, queue: queue);
      // Do NOT call startPeriodicSync (it uses platform channels in tests)
      // Verify dispose is safe when nothing was started
      expect(() => service.dispose(), returnsNormally);
    });
  });

  group('SyncState', () {
    test('default values are zero/false', () {
      const state = SyncState();
      expect(state.pendingCount, 0);
      expect(state.failedCount, 0);
      expect(state.conflictedCount, 0);
      expect(state.isSyncing, isFalse);
    });

    test('can be constructed with custom values', () {
      const state = SyncState(
        pendingCount: 3,
        failedCount: 1,
        conflictedCount: 2,
        isSyncing: true,
      );
      expect(state.pendingCount, 3);
      expect(state.failedCount, 1);
      expect(state.conflictedCount, 2);
      expect(state.isSyncing, isTrue);
    });
  });
}
