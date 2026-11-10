import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'connectivity_monitor.dart' show isOnlineProvider;
import 'sync_state.dart';

/// User-facing sync status derived from authoritative reachability and queue
/// state (FR-025, BP-OFFLINE-STATUS-UX-001). Wi-Fi presence is not reachability:
/// [serverReachable] is true only after a NestJS health probe succeeds.
enum SyncDisplayStatus { synchronized, pending, attention, unreachable }

SyncDisplayStatus deriveSyncDisplayStatus({
  required SyncState state,
  required bool serverReachable,
}) {
  if (!serverReachable) return SyncDisplayStatus.unreachable;
  if (state.failedCount > 0 || state.conflictedCount > 0) {
    return SyncDisplayStatus.attention;
  }
  if (state.pendingCount > 0 || state.isSyncing) {
    return SyncDisplayStatus.pending;
  }
  return SyncDisplayStatus.synchronized;
}

String syncDisplayStatusLabel(SyncDisplayStatus status) => switch (status) {
      SyncDisplayStatus.synchronized => 'All synced',
      SyncDisplayStatus.pending => 'Waiting',
      SyncDisplayStatus.attention => 'Attention',
      SyncDisplayStatus.unreachable => 'Unreachable',
    };

final syncDisplayStatusProvider = Provider<SyncDisplayStatus>((ref) {
  return deriveSyncDisplayStatus(
    state: ref.watch(syncStateProvider),
    serverReachable: ref.watch(isOnlineProvider),
  );
});
