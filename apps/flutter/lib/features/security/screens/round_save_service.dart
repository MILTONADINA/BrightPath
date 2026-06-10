import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_payloads_field_ops.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_service.dart';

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

  /// Default constructor wires the service from a [WidgetRef]. Production call
  /// sites use this; tests use [RoundSaveService.withDeps].
  RoundSaveService(WidgetRef ref)
      : _apiPost = _apiPostFromRef(ref),
        _isOnline = (() => ref.read(isOnlineProvider)),
        _enqueueSync = ((op) => ref.read(syncQueueProvider).enqueue(op)),
        _tenantIdProvider = (() => ref.read(authProvider).tenantId);

  /// Test-only constructor with explicit dependencies.
  @visibleForTesting
  RoundSaveService.withDeps({
    required ApiPost apiPost,
    required IsOnline isOnline,
    required EnqueueSync enqueueSync,
    required TenantIdProvider tenantIdProvider,
  })  : _apiPost = apiPost,
        _isOnline = isOnline,
        _enqueueSync = enqueueSync,
        _tenantIdProvider = tenantIdProvider;

  static ApiPost _apiPostFromRef(WidgetRef ref) {
    final api = ref.read(apiClientProvider);
    return (path, body) async => api.post<dynamic>(path, data: body);
  }

  /// Saves a patrol round.
  ///
  /// Online: POSTs to `/security-ops/rounds` (tenant_id + officer_id are
  /// server-derived — never sent). On failure (or when offline), generates a
  /// client UUID and enqueues ONE `security_rounds` sync op whose `data`
  /// matches SyncPushSecurityRoundDto exactly, so replay round-trips instead of
  /// 400-ing.
  Future<RoundSaveResult> saveRound({
    required String checkpoint,
    String? status,
    String? notes,
  }) async {
    final body = <String, dynamic>{
      'checkpoint': checkpoint,
      if (status != null) 'status': status,
      if (notes != null && notes.isNotEmpty) 'notes': notes,
    };

    try {
      if (_isOnline()) {
        await _apiPost('/security-ops/rounds', body);
        return const RoundSaveResult(success: true);
      }
      await _queueOffline(checkpoint: checkpoint, status: status, notes: notes);
      return const RoundSaveResult(success: true, savedOffline: true);
    } catch (e) {
      // Online save failed -- fall through to the offline queue.
      try {
        await _queueOffline(
          checkpoint: checkpoint,
          status: status,
          notes: notes,
        );
        return const RoundSaveResult(success: true, savedOffline: true);
      } catch (qe) {
        // Queue-full StateError carries the actionable guidance — surface it.
        return RoundSaveResult(
          success: false,
          errorMessage: qe is StateError ? qe.message : e.toString(),
        );
      }
    }
  }

  Future<void> _queueOffline({
    required String checkpoint,
    String? status,
    String? notes,
  }) async {
    final tenantId = _tenantIdProvider() ?? '';
    final op = SyncFieldPayloads.securityRoundOp(
      roundId: _uuid.v4(),
      checkpoint: checkpoint,
      tenantId: tenantId,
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
