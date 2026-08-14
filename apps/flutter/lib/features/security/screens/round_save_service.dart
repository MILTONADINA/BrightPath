import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_enqueue.dart';
import '../../../core/offline/sync_owner_capture.dart';
import '../../../core/offline/sync_payloads_field_ops.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_retry_policy.dart';

/// Result of a patrol-round save operation.
class RoundSaveResult {
  final bool success;
  final bool savedOffline;
  final String? errorMessage;

  const RoundSaveResult({
    required this.success,
    this.savedOffline = false,
    this.errorMessage,
  });
}

/// Posts an arbitrary JSON body to a path on [ApiClient].
typedef ApiPost = Future<void> Function(String path, Map<String, dynamic> body);

/// Returns true when the device currently has network connectivity.
typedef IsOnline = bool Function();

/// Returns the active tenant id, or null if none.
typedef TenantIdProvider = String? Function();

/// Enqueues a single sync operation for later replay.
typedef EnqueueSync = Future<void> Function(SyncOperation operation);

/// Handles saving a patrol round to the API or the offline sync queue.
///
/// Mirrors [AttendanceSaveService] exactly: collaborators are injected as plain
/// function typedefs so the service is unit-testable without a Riverpod
/// ProviderScope, secure storage, or platform channels. Guards walk areas with
/// no signal, so rounds MUST work offline.
class RoundSaveService {
  static const _uuid = Uuid();

  final ApiPost _apiPost;
  final IsOnline _isOnline;
  final EnqueueSync _enqueueSync;
  final TenantIdProvider _tenantIdProvider;
  final UserIdProvider _userIdProvider;

  /// Default constructor wires the service from a [WidgetRef]. Production call
  /// sites use this; tests use [RoundSaveService.withDeps].
  RoundSaveService(WidgetRef ref)
      : _apiPost = _apiPostFromRef(ref),
        _isOnline = (() => ref.read(isOnlineProvider)),
        _enqueueSync = ref.read(enqueueSyncProvider),
        _tenantIdProvider = (() => ref.read(authProvider).tenantId),
        _userIdProvider = (() => ref.read(authProvider).user?.id);

  /// Test-only constructor with explicit dependencies.
  @visibleForTesting
  RoundSaveService.withDeps({
    required ApiPost apiPost,
    required IsOnline isOnline,
    required EnqueueSync enqueueSync,
    required TenantIdProvider tenantIdProvider,
    UserIdProvider? userIdProvider,
  })  : _apiPost = apiPost,
        _isOnline = isOnline,
        _enqueueSync = enqueueSync,
        _tenantIdProvider = tenantIdProvider,
        _userIdProvider = userIdProvider ?? (() => null);

  static ApiPost _apiPostFromRef(WidgetRef ref) {
    final api = ref.read(apiClientProvider);
    return (path, body) async => api.post<dynamic>(path, data: body);
  }

  /// Saves a patrol round.
  ///
  /// R8-16: a SINGLE client UUID is minted up front and used for BOTH the online
  /// POST `id` and the offline-replay op. The backend keys offline idempotency
  /// on that id (CreateSecurityRoundDto.id → security-rounds upserts on it), so
  /// a write the server COMMITTED but whose response was lost re-queues the SAME
  /// id and dedupes instead of inserting a second round. tenant_id + officer_id
  /// stay server-derived — never sent. The op `data` matches
  /// SyncPushSecurityRoundDto exactly, so replay round-trips instead of 400-ing.
  Future<RoundSaveResult> saveRound({
    required String checkpoint,
    String? status,
    String? notes,
  }) async {
    final roundId = _uuid.v4();
    final body = <String, dynamic>{
      'id': roundId,
      'checkpoint': checkpoint,
      if (status != null) 'status': status,
      if (notes != null && notes.isNotEmpty) 'notes': notes,
    };

    // Captured BEFORE the network attempt — the offline fallback below runs
    // after that await, by which point a shared device may have changed hands.
    final owner = captureSyncOwner(_tenantIdProvider, _userIdProvider);
    if (owner == null) {
      return const RoundSaveResult(
        success: false,
        errorMessage: syncOwnerUnavailableMessage,
      );
    }

    // Re-queues the SAME roundId offline so a committed-but-lost write dedupes.
    Future<RoundSaveResult> queueOffline(Object? cause) async {
      try {
        await _queueOffline(
          roundId: roundId,
          checkpoint: checkpoint,
          status: status,
          notes: notes,
          owner: owner,
        );
        return const RoundSaveResult(success: true, savedOffline: true);
      } catch (qe) {
        // Queue-full StateError carries the actionable guidance — surface it.
        return RoundSaveResult(
          success: false,
          errorMessage:
              qe is StateError ? qe.message : (cause ?? qe).toString(),
        );
      }
    }

    if (!_isOnline()) return queueOffline(null);
    try {
      await _apiPost('/security-ops/rounds', body);
      return const RoundSaveResult(success: true);
    } catch (e) {
      // R9-22: ONLY a genuine connectivity drop falls to the offline queue. A
      // server HTTP response (e.g. a 400 from the validation pipe, or a 409
      // stale-write) means the round was REJECTED, not "saved offline" — queueing
      // it would create a poison op that 400s forever and silently loses the
      // patrol record while the guard thinks it saved. Surface the real error.
      if (e is DioException && SyncRetryPolicy.isConnectivityError(e)) {
        return queueOffline(e);
      }
      return RoundSaveResult(success: false, errorMessage: e.toString());
    }
  }

  Future<void> _queueOffline({
    required String roundId,
    required String checkpoint,
    required SyncOwnerScope owner,
    String? status,
    String? notes,
  }) async {
    final op = SyncFieldPayloads.securityRoundOp(
      roundId: roundId,
      checkpoint: checkpoint,
      tenantId: owner.tenantId,
      userId: owner.userId,
      // The on-device patrol time — replay may happen after reconnect and the
      // round must keep the time it was actually walked, not the sync time.
      roundTime: DateTime.now().toUtc().toIso8601String(),
      status: status,
      notes: (notes != null && notes.isEmpty) ? null : notes,
    );
    await _enqueueSync(op);
  }
}

/// Shows the appropriate [SnackBar] after a patrol-round save operation.
void showRoundSaveSnackBar(
  BuildContext context, {
  required RoundSaveResult result,
}) {
  if (!context.mounted) return;

  if (result.success && !result.savedOffline) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Round saved')),
    );
  } else if (result.success && result.savedOffline) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: const Text('Saved offline — will sync when connected'),
        backgroundColor: Colors.orange.shade700,
      ),
    );
  } else {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Failed to save round: ${result.errorMessage}')),
    );
  }
}
