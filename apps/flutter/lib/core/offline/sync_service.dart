import 'dart:async';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../api/api_client.dart';
import '../auth/sync_session_fence.dart';
import '../../features/messaging/data/message_replay.dart'
    show MessageReplay, messageReplayProvider;
import '../services/file_upload_service.dart'
    show
        FileUploadReplay,
        FileUploadNonRetryableException,
        fileUploadServiceProvider;
import 'sync_queue.dart';
import 'sync_replay_scope.dart';
import 'sync_retry_policy.dart';
import 'sync_ordering.dart'
    show blockedByEarlierMessage, blockedBySyncingSameOwnerEntity;

// SyncState/syncStateProvider live in sync_state.dart; re-exported so existing
// `import '.../sync_service.dart'` sites keep working.
export 'sync_state.dart' show SyncState, syncStateProvider;
part 'sync_service_providers.dart';

/// Sync service — drains the offline queue (API_DESIGN_SPEC.md §4) on a 30s
/// timer + connectivity listener. Backoff anchored to the LAST ATTEMPT (F-007).
/// After maxRetries (5) → `failed`; 409 → `conflicted`; non-retryable upload
/// replay → dead-lettered `failed` (R4-44). Fenced to signed-in user + tenant
/// (F-008). R4-05: `file_uploads`/`messages` replay via [_uploadReplay]/
/// [_messageReplay] (the backend's generic `/sync/record` rejects both).
class SyncService {
  final ApiClient _api;
  final SyncQueueManager _queue;

  /// A null resolver disables that identity dimension for legacy/test callers;
  /// production supplies both so signed-out/foreign-scope work never drains.
  final CurrentUserIdProvider? _currentUserId;
  final CurrentTenantIdProvider? _currentTenantId;
  final bool _allowLegacyUnownedOperations;
  final FileUploadReplay? _uploadReplay; // R4-05: replays queued file uploads
  final MessageReplay? _messageReplay; // replays queued offline chat messages
  Timer? _periodicSync;
  StreamSubscription<List<ConnectivityResult>>? _connectivitySub;
  bool _isSyncing = false;
  bool _wasOffline = false;

  SyncService({
    required ApiClient api,
    required SyncQueueManager queue,
    CurrentUserIdProvider? currentUserId,
    CurrentTenantIdProvider? currentTenantId,
    bool allowLegacyUnownedOperations = true,
    FileUploadReplay? uploadReplay,
    MessageReplay? messageReplay,
  })  : _api = api,
        _queue = queue,
        _currentUserId = currentUserId,
        _currentTenantId = currentTenantId,
        _allowLegacyUnownedOperations = allowLegacyUnownedOperations,
        _uploadReplay = uploadReplay,
        _messageReplay = messageReplay;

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
        debugPrint('[SyncService] Connectivity restored — immediate sync');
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
      final pending = await _queue.recoverStaleClaimsAndGetPending();
      final now = DateTime.now().millisecondsSinceEpoch;

      // F-008: when fencing is wired, drain only the signed-in user's ops.
      // Signed out (sessionUser == null) → drain nothing (post-logout safety).
      final fencing = _currentUserId != null;
      final tenantFencing = _currentTenantId != null;
      final sessionUser = _currentUserId?.call();
      final sessionTenant = _currentTenantId?.call();
      if (fencing && sessionUser == null) return processed; // logged out
      if (tenantFencing && sessionTenant == null) return processed;

      for (final op in pending) {
        if (fencing &&
            ((op.userId.isEmpty && !_allowLegacyUnownedOperations) ||
                (op.userId.isNotEmpty && op.userId != sessionUser))) {
          continue;
        }
        if (tenantFencing &&
            ((op.tenantId.isEmpty && !_allowLegacyUnownedOperations) ||
                (op.tenantId.isNotEmpty && op.tenantId != sessionTenant))) {
          continue;
        }
        // F-007: backoff anchored to the LAST ATTEMPT, not creation time, so a
        // long-offline op isn't deemed "due" the instant it's created.
        final backoffMs = SyncRetryPolicy.backoffDelay(op.retries);
        final anchor = op.lastAttemptAt ?? op.timestamp;
        if (op.retries > 0 && now < anchor + backoffMs) continue;

        // Serialize by entity — skip while a same-entity op is in-flight.
        final blocked = blockedBySyncingSameOwnerEntity(op, _queue.all);
        if (blocked) continue;
        // R68: preserve per-conversation chat order (hold behind earlier msg).
        if (blockedByEarlierMessage(op, _queue.all)) continue;
        // Atomically CLAIM (pending→syncing); a losing concurrent drain skips.
        if (!await _queue.claim(op.id)) continue;
        // Superseded by a newer same-entity op → drop the stale payload (LWW).
        if (_queue.all.any((o) => o.id == op.id && o.superseded)) {
          await _queue.markCompleted(op.id);
          continue;
        }
        try {
          await runInSyncReplayScope(op, () => _executeOperation(op));
          await _queue.markCompleted(op.id);
          processed++;
        } on DioException catch (e) {
          if (e.response?.statusCode == 401) {
            // AuthInterceptor has exhausted refresh and cleared the durable
            // session fence. Preserve this edit's retry budget and stop NOW;
            // continuing would charge every sibling op for the same logout.
            await _queue.touchAttempt(op.id, 'authentication required');
            break;
          } else if (e.response?.statusCode == 409) {
            await _queue.markConflicted(
              op.id,
              'Server value newer — conflict auto-resolved',
            );
          } else if (SyncRetryPolicy.isConnectivityError(e)) {
            // F-007: offline → re-anchor backoff; a superseded op is dropped by
            // the pre-execute guard on the next drain (no re-clobber).
            await _queue.touchAttempt(op.id, 'offline: ${e.type.name}');
          } else {
            await _queue.markFailed(op.id, e.toString());
          }
        } on FileUploadNonRetryableException catch (e) {
          // R4-44: source file gone — dead-letter (banner shows it), not drop.
          await _queue.markFailed(op.id, e.message, permanent: true);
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
    if (op.table == 'file_uploads') return _uploadReplay!(op); // R4-05
    if (op.table == 'messages') return _messageReplay!(op); // offline chat send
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
