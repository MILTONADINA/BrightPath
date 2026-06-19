import 'package:flutter_riverpod/flutter_riverpod.dart';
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
  return SyncState(
    pendingCount: queue.pendingCount,
    failedCount: queue.failedCount,
    conflictedCount: queue.conflictedCount,
  );
});
