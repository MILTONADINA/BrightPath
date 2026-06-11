import 'dart:async';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../api/api_client.dart';
import '../auth/auth_service.dart';
import 'sync_queue.dart';
import 'sync_retry_policy.dart';

/// Resolves the id of the currently signed-in user, or null when signed out.
/// F-008: the drain fences on this so a second user on a shared device never
/// replays the previous user's ops under their own JWT.
typedef CurrentUserIdProvider = String? Function();

/// Sync service — processes the offline queue when connectivity is available.
/// Follows the sync protocol from API_DESIGN_SPEC.md Section 4.
///
/// Trigger: Timer.periodic (30s) + connectivity listener (immediate drain on
/// offline→online). Backoff is exponential (0/30s/2m/10m/30m cap), anchored to
/// the LAST ATTEMPT time so persistent failures stop hammering the server.
/// Pure connectivity failures do NOT consume the retry budget (F-007). After
/// [SyncQueueManager.maxRetries] (5) real failures an op → [SyncStatus.failed]
/// (surfaced via [SyncState.failedCount]; recoverable via requeueFailed). A 409
/// marks the op [SyncStatus.conflicted] (server value kept). The drain is fenced
/// to the current user (F-008).
class SyncService {
  final ApiClient _api;
  final SyncQueueManager _queue;

  /// When null, per-user fencing is disabled (legacy/test/desktop-tray
  /// instances that do not wire auth) and the drain behaves as before. When
  /// supplied, the drain pauses while signed out and skips foreign-user ops.
  final CurrentUserIdProvider? _currentUserId;
  Timer? _periodicSync;
  StreamSubscription<List<ConnectivityResult>>? _connectivitySub;
  bool _isSyncing = false;
  bool _wasOffline = false;

  SyncService({
    required ApiClient api,
    required SyncQueueManager queue,
    CurrentUserIdProvider? currentUserId,
  })  : _api = api,
        _queue = queue,
        _currentUserId = currentUserId;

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
            '[SyncService] Connectivity restored — triggering immediate sync',);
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

  /// Process all due pending operations (subject to backoff + user fencing).
  Future<int> processQueue() async {
    if (_isSyncing) return 0;
    _isSyncing = true;
    int processed = 0;

    try {
      final pending = _queue.pending;
      final now = DateTime.now().millisecondsSinceEpoch;

      // F-008: when fencing is wired, drain only the signed-in user's ops.
      // Signed out (sessionUser == null) → drain nothing (a post-logout 401
      // would burn ops to failed; a second user must not replay them).
      final fencing = _currentUserId != null;
      final sessionUser = _currentUserId?.call();
      if (fencing && sessionUser == null) return processed; // logged out

      for (final op in pending) {
        if (fencing && op.userId.isNotEmpty && op.userId != sessionUser) {
          continue;
        }
        // F-007: backoff anchored to the LAST ATTEMPT, not the creation
        // timestamp, so a long-offline op isn't deemed "due" the instant it's
        // created.
        final backoffMs = SyncRetryPolicy.backoffDelay(op.retries);
        final anchor = op.lastAttemptAt ?? op.timestamp;
        if (op.retries > 0 && now < anchor + backoffMs) continue;

        try {
          await _queue.markSyncing(op.id);
          await _executeOperation(op);
          await _queue.markCompleted(op.id);
          processed++;
        } on DioException catch (e) {
          if (e.response?.statusCode == 409) {
            await _queue.markConflicted(
                op.id, 'Server value newer — conflict auto-resolved',);
          } else if (SyncRetryPolicy.isConnectivityError(e)) {
            // F-007: never reached the server — do NOT burn a retry.
            await _queue.touchAttempt(op.id, 'offline: ${e.type.name}');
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

/// [syncQueueProvider] is overridden in [ProviderScope] at startup (main.dart)
/// with an initialized [SyncQueueManager]; this default must never be used.
final syncQueueProvider = Provider<SyncQueueManager>((ref) {
  throw UnimplementedError(
    'syncQueueProvider must be overridden with an initialized SyncQueueManager. '
    'Check that main.dart includes it in ProviderScope overrides.',
  );
});

final syncServiceProvider = Provider<SyncService>((ref) {
  final api = ref.read(apiClientProvider);
  final queue = ref.watch(syncQueueProvider);
  final service = SyncService(
    api: api,
    queue: queue,
    // F-008: fence the drain to the signed-in user so a shared device never
    // replays the previous user's ops under the new user's JWT.
    currentUserId: () => ref.read(authProvider).user?.id,
  );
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
      this.isSyncing = false,});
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
