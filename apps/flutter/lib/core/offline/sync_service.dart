import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../api/api_client.dart';
import 'sync_queue.dart';

/// Sync service — processes the offline queue when connectivity is available
/// Follows the sync protocol from API_DESIGN_SPEC.md Section 4
class SyncService {
  final ApiClient _api;
  final SyncQueueManager _queue;
  Timer? _periodicSync;
  bool _isSyncing = false;

  SyncService({required ApiClient api, required SyncQueueManager queue})
      : _api = api,
        _queue = queue;

  /// Start periodic sync (every 30 seconds when online)
  void startPeriodicSync() {
    _periodicSync?.cancel();
    _periodicSync = Timer.periodic(const Duration(seconds: 30), (_) async {
      await processQueue();
    });
  }

  void stopPeriodicSync() {
    _periodicSync?.cancel();
    _periodicSync = null;
  }

  /// Process all pending operations in the queue
  Future<int> processQueue() async {
    if (_isSyncing) return 0;
    _isSyncing = true;
    int processed = 0;

    try {
      final pending = _queue.pending;
      for (final op in pending) {
        try {
          await _queue.markSyncing(op.id);
          await _executeOperation(op);
          await _queue.markCompleted(op.id);
          processed++;
        } catch (e) {
          await _queue.markFailed(op.id, e.toString());
        }
      }
    } finally {
      _isSyncing = false;
    }

    return processed;
  }

  Future<void> _executeOperation(SyncOperation op) async {
    switch (op.type) {
      case SyncOperationType.create:
        await _api.post<void>('/sync/record/${op.table}', data: op.data);
      case SyncOperationType.update:
        final id = op.data['id'];
        await _api.patch<void>('/sync/record/${op.table}/$id', data: op.data);
      case SyncOperationType.delete:
        final id = op.data['id'];
        await _api.delete<void>('/sync/record/${op.table}/$id');
    }
  }

  void dispose() {
    stopPeriodicSync();
  }
}

/// Providers
final syncQueueProvider = Provider<SyncQueueManager>((ref) {
  return SyncQueueManager();
});

final syncServiceProvider = Provider<SyncService>((ref) {
  final api = ref.read(apiClientProvider);
  final queue = ref.watch(syncQueueProvider);
  return SyncService(api: api, queue: queue);
});

/// Sync status for UI
class SyncState {
  final int pendingCount;
  final int failedCount;
  final bool isSyncing;

  const SyncState({this.pendingCount = 0, this.failedCount = 0, this.isSyncing = false});
}

final syncStateProvider = Provider<SyncState>((ref) {
  final queue = ref.watch(syncQueueProvider);
  return SyncState(
    pendingCount: queue.pendingCount,
    failedCount: queue.failedCount,
  );
});
