import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../auth/sync_session_fence.dart';
import 'sync_operation.dart' show SyncOperation, SyncStatus;
import 'sync_service.dart' show syncQueueProvider;

/// Sync status for UI (badge/banner). Extracted from sync_service.dart to keep
/// that file under the Flutter file-size budget; re-exported there so existing
/// `import '.../sync_service.dart'` sites keep resolving [SyncState].
class SyncState {
  final int pendingCount;
  final int failedCount;
  final int conflictedCount;
  final bool isSyncing;

  const SyncState({
    this.pendingCount = 0,
    this.failedCount = 0,
    this.conflictedCount = 0,
    this.isSyncing = false,
  });
}

final syncStateProvider = Provider<SyncState>((ref) {
  final queue = ref.watch(syncQueueProvider);
  // FLT-3: rebuild on every queue mutation so badge/banner track it live.
  void onChange() => ref.invalidateSelf();
  queue.addListener(onChange);
  ref.onDispose(() => queue.removeListener(onChange));
  final userId = SyncSessionFence.userId;
  final tenantId = SyncSessionFence.tenantId;
  final visible = !SyncSessionFence.hasKnownSessionScope
      ? queue.all
      : userId != null && tenantId != null
          ? queue.all
              .where((op) => op.userId == userId && op.tenantId == tenantId)
              .toList()
          : const <SyncOperation>[];
  return SyncState(
    pendingCount: visible
        .where(
          (op) =>
              op.status == SyncStatus.pending ||
              op.status == SyncStatus.indeterminate ||
              op.status == SyncStatus.committed,
        )
        .length,
    failedCount: visible.where((op) => op.status == SyncStatus.failed).length,
    conflictedCount:
        visible.where((op) => op.status == SyncStatus.conflicted).length,
    isSyncing: visible.any((op) => op.status == SyncStatus.syncing),
  );
});
