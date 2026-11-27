// test/core/offline/fr025_sync_status_test.dart
//
// FR-025 (BP-OFFLINE-STATUS-UX-001): sync status derives from authoritative
// reachability and queue state. Wi-Fi with NestJS unreachable never reads as
// synchronized, and one unresolved conflict keeps "all changes synced" false.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_state.dart';
import 'package:brightpath/core/offline/sync_status_derivation.dart';

ProviderContainer _container({required SyncState state, required bool online}) {
  final container = ProviderContainer(
    overrides: [
      syncStateProvider.overrideWithValue(state),
      isOnlineProvider.overrideWithValue(online),
    ],
  );
  addTearDown(container.dispose);
  return container;
}

void main() {
  group('FR-025 sync status derivation', () {
    test('Wi-Fi present but server unreachable never shows synchronized', () {
      final container = _container(state: const SyncState(), online: false);
      final status = container.read(syncDisplayStatusProvider);

      expect(status, SyncDisplayStatus.unreachable);
      expect(status, isNot(SyncDisplayStatus.synchronized));
      expect(syncDisplayStatusLabel(status), isNot(contains('All synced')));
    });

    test('reachable server with an empty queue is synchronized', () {
      final container = _container(state: const SyncState(), online: true);
      expect(
        container.read(syncDisplayStatusProvider),
        SyncDisplayStatus.synchronized,
      );
      expect(
        syncDisplayStatusLabel(SyncDisplayStatus.synchronized),
        'All synced',
      );
    });

    test('one unresolved conflict keeps all changes synced false', () {
      final status = deriveSyncDisplayStatus(
        state: const SyncState(conflictedCount: 1),
        serverReachable: true,
      );
      expect(status, SyncDisplayStatus.attention);
      expect(status, isNot(SyncDisplayStatus.synchronized));
    });

    test('failed work needs attention; waiting work is pending', () {
      expect(
        deriveSyncDisplayStatus(
          state: const SyncState(failedCount: 2),
          serverReachable: true,
        ),
        SyncDisplayStatus.attention,
      );
      expect(
        deriveSyncDisplayStatus(
          state: const SyncState(pendingCount: 3),
          serverReachable: true,
        ),
        SyncDisplayStatus.pending,
      );
      expect(
        deriveSyncDisplayStatus(
          state: const SyncState(isSyncing: true),
          serverReachable: true,
        ),
        SyncDisplayStatus.pending,
      );
    });

    test('unreachable outranks queue attention so the cause stays visible', () {
      expect(
        deriveSyncDisplayStatus(
          state: const SyncState(failedCount: 1, conflictedCount: 1),
          serverReachable: false,
        ),
        SyncDisplayStatus.unreachable,
      );
    });
  });
}
