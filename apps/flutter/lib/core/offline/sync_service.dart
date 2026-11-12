import 'dart:async';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../api/api_client.dart';
import '../auth/sync_session_fence.dart';
import '../domain_persistence/reconnect_authority_gate.dart';
import '../../features/messaging/data/message_replay.dart'
    show MessageReplay, messageReplayProvider;
import '../../features/security/data/observation_replay.dart'
    show SecurityObservationReplay, securityObservationReplayProvider;
import '../services/file_upload_service.dart'
    show
        FileUploadReplay,
        FileUploadNonRetryableException,
        fileUploadServiceProvider;
import '../../offline/legacy_replay_gate.dart';
import '../../offline/typed_outbox_drain.dart';
import 'sync_dio_failure_helper.dart';
import 'sync_create_preflight.dart';
import 'sync_queue.dart';
import 'sync_replay_scope.dart';
import 'sync_read_model_handoff.dart';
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
  // Feature 39 FR-003: generic table writes run only if the admitted profile
  // enables them (none does); typed records drain through POST /sync/operations.
  final Set<String> _enabledLegacy;
  final TypedOutboxDrain? _typedDrain;
  final ReconnectAuthorityGate? _reconnectGate; // FR-002 cached authority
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
    Set<String> enabledLegacyOperations = const <String>{},
    TypedOutboxDrain? typedDrain,
    ReconnectAuthorityGate? reconnectGate,
    SecurityObservationReplay? observationReplay,
  })  : _api = api,
        _queue = queue,
        _currentUserId = currentUserId,
        _currentTenantId = currentTenantId,
        _allowLegacyUnownedOperations = allowLegacyUnownedOperations,
        _uploadReplay = uploadReplay,
        _messageReplay = messageReplay,
        _enabledLegacy = enabledLegacyOperations,
        _typedDrain = typedDrain,
        _reconnectGate = reconnectGate,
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
      if (isOnline && _wasOffline) await _onConnectivityRestored();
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
    if (_reconnectGate?.replayHeld ?? false) return 0; // FR-002 fail closed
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
            ensureLegacyReplayAllowed(op, _enabledLegacy); // before any request
            if (await createReplayAlreadyCommitted(_api, op)) return;
            await executeLegacyOperation(_api, op,
                enabledLegacy: _enabledLegacy,
                uploadReplay: _uploadReplay,
                messageReplay: _messageReplay,
                observationReplay: _observationReplay);
          });
          if (requiresReadModelHandoff(op)) {
            await _queue.markCommitted(op.id);
          } else {
            await _queue.markCompleted(op.id);
          }
          processed++;
        } on DioException catch (e) {
          if (await handleSyncDioFailure(_queue, op, e)) break;
        } on LegacyGenericReplayLocked catch (e) {
          // Locked with recovery (copy/ask admin); kept, never silently dropped.
          await _queue.markFailed(op.id, e.reason, permanent: true);
        } on CreateReplayConflict catch (e) {
          await _queue.markConflicted(op.id, e.message);
        } on FileUploadNonRetryableException catch (e) {
          // R4-44: source file gone — dead-letter (banner shows it), not drop.
          await _queue.markFailed(op.id, e.message, permanent: true);
        } catch (e) {
          await _queue.markFailed(op.id, e.toString());
        }
      }
      processed += await _typedDrain?.drain() ?? 0;
    } finally {
      _isSyncing = false;
    }

    return processed;
  }

  void dispose() => stopPeriodicSync();
}
