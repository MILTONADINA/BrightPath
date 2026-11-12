import 'dart:async';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../api/api_client.dart';
import '../auth/sync_session_fence.dart';
import '../../features/messaging/data/message_replay.dart'
    show MessageReplay, messageReplayProvider;
import '../../features/security/data/observation_operation.dart'
    show SecurityObservationOperation;
import '../../features/security/data/observation_replay.dart'
    show SecurityObservationReplay, securityObservationReplayProvider;
import '../services/file_upload_service.dart'
    show
        FileUploadReplay,
        FileUploadNonRetryableException,
        fileUploadServiceProvider;
import 'sync_dio_failure_helper.dart';
import 'sync_create_preflight.dart';
import 'sync_queue.dart';
import 'sync_replay_scope.dart';
import 'sync_read_model_handoff.dart';
import 'sync_record_dispatch.dart';
import 'sync_retry_policy.dart';
import 'sync_ordering.dart'
    show
        blockedByEarlierEntityIntent,
        blockedByEarlierMessage,
        blockedBySyncingSameOwnerEntity;

export 'sync_state.dart' show SyncState, syncStateProvider;
part 'sync_service_providers.dart';

/// Sync service — drains the offline queue (API_DESIGN_SPEC.md §4) on a 30s
/// timer + connectivity listener. Backoff anchored to the LAST ATTEMPT (F-007).
/// Fenced to signed-in user + tenant; file/message replay uses its typed path.
class SyncService {
  final ApiClient _api;
  final SyncQueueManager _queue;

  /// Production supplies both resolvers so foreign/signed-out work never drains.
  final CurrentUserIdProvider? _currentUserId;
  final CurrentTenantIdProvider? _currentTenantId;
  final bool _allowLegacyUnownedOperations;
  final FileUploadReplay? _uploadReplay; // R4-05: replays queued file uploads
  final MessageReplay? _messageReplay; // replays queued offline chat messages
  final SecurityObservationReplay? _observationReplay; // FR-012 typed replay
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
    SecurityObservationReplay? observationReplay,
  })  : _api = api,
        _queue = queue,
        _currentUserId = currentUserId,
        _currentTenantId = currentTenantId,
        _allowLegacyUnownedOperations = allowLegacyUnownedOperations,
        _uploadReplay = uploadReplay,
        _messageReplay = messageReplay,
        _observationReplay = observationReplay;

  void startPeriodicSync() {
    _periodicSync?.cancel();
    _periodicSync = Timer.periodic(const Duration(seconds: 30), (_) async {
      await processQueue();
    });

    _connectivitySub?.cancel();
    _connectivitySub =
        Connectivity().onConnectivityChanged.listen((results) async {
      final isOnline = !results.contains(ConnectivityResult.none);
      if (isOnline && _wasOffline) {
        debugPrint('[SyncService] Connectivity restored — immediate sync');
        await processQueue(connectivityRestored: true);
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

  Future<int> processQueue({
    bool force = false,
    bool connectivityRestored = false,
  }) async {
    if (_isSyncing) return 0;
    _isSyncing = true;
    int processed = 0;

    try {
      final pending = await _queue.recoverStaleClaimsAndGetPending();
      final now = DateTime.now().millisecondsSinceEpoch;

      // When fencing is wired, drain only the signed-in user's operations.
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
        // F-007: anchor backoff to the last attempt, not creation time.
        final backoffMs = SyncRetryPolicy.backoffDelay(op.retries);
        final recordedAnchor = op.lastAttemptAt ?? op.timestamp;
        // A corrected device clock must not wedge the mutation until a bogus
        // future wall-clock value catches up. Treat future anchors as due now.
        final anchor = recordedAnchor > now ? now - backoffMs : recordedAnchor;
        if ((op.retryNotBeforeAt ?? 0) > now) continue;
        if (!force &&
            !connectivityRestored &&
            SyncRetryPolicy.connectivityBackoffActive(op, now)) {
          break;
        }
        if (!force && op.retries > 0 && now < anchor + backoffMs) continue;

        // Serialize by entity — skip while a same-entity op is in-flight.
        final blocked = blockedBySyncingSameOwnerEntity(op, _queue.all);
        if (blocked) continue;
        // R68: preserve per-conversation chat order (hold behind earlier msg).
        if (blockedByEarlierMessage(op, _queue.all)) continue;
        if (blockedByEarlierEntityIntent(op, _queue.all)) continue;
        // Atomically CLAIM (pending→syncing); a losing concurrent drain skips.
        if (!await _queue.claim(op.id)) continue;
        // Superseded by a newer same-entity op → drop the stale payload (LWW).
        if (_queue.all.any((o) => o.id == op.id && o.superseded)) {
          await _queue.markCompleted(op.id);
          continue;
        }
        try {
          await runInSyncReplayScope(op, () async {
            if (await createReplayAlreadyCommitted(_api, op)) return;
            await _executeOperation(op);
          });
          if (requiresReadModelHandoff(op)) {
            await _queue.markCommitted(op.id);
          } else {
            await _queue.markCompleted(op.id);
          }
          processed++;
        } on DioException catch (e) {
          if (await handleSyncDioFailure(_queue, op, e)) break;
        } on CreateReplayConflict catch (e) {
          await _queue.markConflicted(op.id, e.message);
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
    if (op.table == SecurityObservationOperation.table) {
      return _observationReplay!(op); // FR-012: never via /sync/record
    }
    if (op.table == 'clinic_visits' &&
        op.type == SyncOperationType.create &&
        !op.data.containsKey('_base_updated_at')) {
      await _api.post<void>('/clinic-visits', data: op.data);
      return;
    }
    await dispatchSyncRecord(_api, op);
  }

  void dispose() => stopPeriodicSync();
}
