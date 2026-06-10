import 'dart:async';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../api/api_client.dart';
import 'sync_queue.dart';

/// Sync service — processes the offline queue when connectivity is available.
/// Follows the sync protocol from API_DESIGN_SPEC.md Section 4.
///
/// ## Offline Sync Architecture
///
/// 1. **Queue trigger:** Operations are enqueued by feature code (attendance,
///    grades) when an API call fails or when [isOnlineProvider] is false.
///    The queue is backed by FlutterSecureStorage (JSON serialized).
///
/// 2. **Data structure:** [SyncOperation] with id, type (create/update/delete),
///    table, data (JSON map), timestamp (ms since epoch), retries, status,
///    conflictStrategy, tenantId, lastError. Max queue size: 500 items.
///
/// 3. **Sync trigger:** Timer.periodic every 30 seconds + connectivity listener.
///    On offline→online transition, triggers immediate sync before next timer tick.
///
/// 4. **Retry strategy:** Exponential backoff via [_backoffDelay]
///    (0 / 30s / 2min / 10min / 30min cap). [processQueue] skips an operation
///    until its `timestamp + backoffDelay(retries)` has elapsed, so persistent
///    failures stop hammering the server. After [SyncQueueManager.maxRetries]
///    (5) attempts the operation status is set to [SyncStatus.failed].
///
/// 5. **Permanent failure:** Items with retries >= maxRetries (5) are marked
///    [SyncStatus.failed] and remain in queue. The count is surfaced to the UI
///    via [syncStateProvider] → [SyncState.failedCount] so a sync-status
///    indicator can show how many items need attention.
///
/// 6. **Ordering:** [_queue.pending] returns items in insertion order (List).
///    Insertion order matches creation order via [timestamp] field.
///    Operations sync in the order they were created.
///
/// 7. **Conflict resolution:** [ConflictStrategy] is defined per operation
///    (lastWriteWins, serverWins, clientWins, manual). When the server responds
///    409 the operation is marked [SyncStatus.conflicted] (server value kept)
///    rather than retried, and the count is surfaced via
///    [SyncState.conflictedCount]. For non-conflict responses the server's
///    upsert logic still handles duplicate creates idempotently.
class SyncService {
  final ApiClient _api;
  final SyncQueueManager _queue;
  Timer? _periodicSync;
  StreamSubscription<List<ConnectivityResult>>? _connectivitySub;
  bool _isSyncing = false;
  bool _wasOffline = false;

  SyncService({required ApiClient api, required SyncQueueManager queue})
      : _api = api,
        _queue = queue;

  /// Start periodic sync (every 30 seconds) + connectivity listener.
  /// When device transitions from offline → online, triggers immediate sync.
  void startPeriodicSync() {
    _periodicSync?.cancel();
    _periodicSync = Timer.periodic(const Duration(seconds: 30), (_) async {
      await processQueue();
    });

    // Listen for connectivity changes — trigger immediate sync on reconnect
    _connectivitySub?.cancel();
    _connectivitySub =
        Connectivity().onConnectivityChanged.listen((results) async {
      final isOnline = !results.contains(ConnectivityResult.none);
      if (isOnline && _wasOffline) {
        debugPrint(
            '[SyncService] Connectivity restored — triggering immediate sync');
        await processQueue();
      }
      _wasOffline = !isOnline;
    });
  }

  void stopPeriodicSync() {
    _periodicSync?.cancel();
    _periodicSync = null;
    _connectivitySub?.cancel();
    _connectivitySub = null;
  }

  /// Process all pending operations in the queue.
  ///
  /// Implements exponential backoff: operations are skipped if their next
  /// retry time hasn't been reached yet (based on retry count).
  Future<int> processQueue() async {
    if (_isSyncing) return 0;
    _isSyncing = true;
    int processed = 0;

    try {
      final pending = _queue.pending;
      final now = DateTime.now().millisecondsSinceEpoch;

      for (final op in pending) {
        // Exponential backoff: skip if too early to retry
        final backoffMs = _backoffDelay(op.retries);
        final earliestRetry = op.timestamp + backoffMs;
        if (op.retries > 0 && now < earliestRetry) continue;

        try {
          await _queue.markSyncing(op.id);
          await _executeOperation(op);
          await _queue.markCompleted(op.id);
          processed++;
        } on DioException catch (e) {
          if (e.response?.statusCode == 409) {
            // Conflict detected — server value wins, mark as resolved
            debugPrint(
                '[SyncService] Conflict on ${op.table}/${op.data['id']} — server version kept');
            await _queue.markConflicted(
                op.id, 'Server value newer — conflict auto-resolved');
          } else {
            await _queue.markFailed(op.id, e.toString());
          }
        } catch (e) {
          await _queue.markFailed(op.id, e.toString());
        }
      }
    } finally {
      _isSyncing = false;
    }

    return processed;
  }

  /// Exponential backoff delay in milliseconds.
  /// Attempt 0: immediate, 1: 30s, 2: 2min, 3: 10min, 4+: 30min cap.
  static int _backoffDelay(int retries) {
    const delays = [0, 30000, 120000, 600000, 1800000];
    return retries < delays.length ? delays[retries] : delays.last;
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
    stopPeriodicSync(); // Cancels both timer and connectivity listener
  }
}

/// Providers
///
/// The [syncQueueProvider] is overridden in [ProviderScope] at app startup
/// (see main.dart) with an initialized [SyncQueueManager] instance.
/// This default is a fallback that should never be used in practice.
final syncQueueProvider = Provider<SyncQueueManager>((ref) {
  throw UnimplementedError(
    'syncQueueProvider must be overridden with an initialized SyncQueueManager. '
    'Check that main.dart includes it in ProviderScope overrides.',
  );
});

final syncServiceProvider = Provider<SyncService>((ref) {
  final api = ref.read(apiClientProvider);
  final queue = ref.watch(syncQueueProvider);
  final service = SyncService(api: api, queue: queue);
  ref.onDispose(() => service.dispose());
  return service;
});

/// Sync status for UI
class SyncState {
  final int pendingCount;
  final int failedCount;
  final int conflictedCount;
  final bool isSyncing;

  const SyncState(
      {this.pendingCount = 0,
      this.failedCount = 0,
      this.conflictedCount = 0,
      this.isSyncing = false});
}

final syncStateProvider = Provider<SyncState>((ref) {
  final queue = ref.watch(syncQueueProvider);
  // FLT-3: the queue is a ChangeNotifier — rebuild this provider on every
  // mutation so the AppBar badge and the failure banner track the queue LIVE
  // (previously they showed a one-time snapshot, invalidated only at logout).
  void onChange() => ref.invalidateSelf();
  queue.addListener(onChange);
  ref.onDispose(() => queue.removeListener(onChange));
  return SyncState(
    pendingCount: queue.pendingCount,
    failedCount: queue.failedCount,
    conflictedCount: queue.conflictedCount,
  );
});
