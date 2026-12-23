import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/api/api_client.dart';
import '../../core/auth/auth_service.dart';
import '../../core/auth/sync_session_fence.dart';
import '../../core/offline/conflict_resolution_keep_mine.dart'
    show keepMineRefusal;
import '../../core/offline/conflict_resolution_retry.dart' show mayTryAgain;
import '../../core/offline/configured_commit_replay.dart'
    show ApiConfiguredCommitPort;
import '../../core/offline/native_side_states.dart';
import '../../core/offline/sync_attendance_commit.dart' show isConfiguredCommit;
import '../../core/offline/sync_attention_state.dart';
import '../../core/offline/sync_queue.dart';
import '../../core/offline/sync_queue_conflict_ops.dart';
import '../../core/offline/sync_service.dart';
import 'attention_export.dart';
import 'configured_commit_status.dart';
import 'conflict_review_sheet.dart';
import 'intent_status_resolver.dart';
import 'offline_attention_routes_paths.dart';

/// Runs the one safe typed next action of an attention card. No branch
/// deletes an intent; "retry" reuses the op's own durable request key.
class OfflineAttentionActions {
  OfflineAttentionActions(this.context, this.ref);

  final BuildContext context;
  final WidgetRef ref;

  Future<void> run(SyncAttentionItem item) async {
    switch (item.nextAction) {
      case AttentionNextAction.retryNow:
        return _retryNow();
      case AttentionNextAction.reviewConflict:
        return _reviewConflict(item);
      case AttentionNextAction.signInAgain:
        context.push(sideStatePath(NativeSideState.unauthorized));
        return;
      case AttentionNextAction.updateApp:
        context.push(sideStatePath(NativeSideState.unsupportedAppVersion));
        return;
      case AttentionNextAction.waitForReconciliation:
        return _checkStatus(item);
      case AttentionNextAction.retryLater:
        _drain(force: false);
        _say('Trying to send now. It is also sent automatically later.');
        return;
      case AttentionNextAction.contactSupport:
        return copyAttentionDetails(
          context,
          ref,
          onlyOperationIds: {item.operationId},
        );
      case AttentionNextAction.contactAdministrator:
        // The school revoked this session's scope: reuse the shipped
        // "Access removed" side state, whose one action hands the kept work to
        // the administrator. Nothing is retried or deleted.
        context.push(sideStatePath(NativeSideState.revoked));
        return;
    }
  }

  /// Signed-in owner scope; null when the session cannot own the queue.
  ({String userId, String tenantId})? _scope() {
    final auth = ref.read(authProvider);
    // A known fence is canonical; signed-out or half-hydrated scope fails
    // closed instead of falling back to another identity source.
    final known = SyncSessionFence.hasKnownSessionScope;
    final userId = known ? SyncSessionFence.userId : auth.user?.id;
    final tenantId = known ? SyncSessionFence.tenantId : auth.tenantId;
    if (userId == null || tenantId == null) return null;
    return (userId: userId, tenantId: tenantId);
  }

  Future<void> _retryNow() async {
    final scope = _scope();
    if (scope == null) return _say(_noScope);
    // Indeterminate holds are skipped by requeue: they wait for the status
    // read and are never resent by a generic retry.
    await ref
        .read(syncQueueProvider)
        .requeueFailed(userId: scope.userId, tenantId: scope.tenantId);
    _drain(force: true);
    _say('Sending again with the same record. Nothing is duplicated.');
  }

  Future<void> _reviewConflict(SyncAttentionItem item) async {
    final choice = await showConflictReviewSheet(
      context,
      item,
      blockedReason: _blockedReason(item.operationId),
      tryAgainReason: _refusedAddOnly(item.operationId)?.lastError,
    );
    if (!context.mounted || choice == null) return;
    if (choice == ConflictReviewChoice.copyDetails) {
      return copyAttentionDetails(
        context,
        ref,
        onlyOperationIds: {item.operationId},
      );
    }
    final scope = _scope();
    if (scope == null) return _say(_noScope);
    final queue = ref.read(syncQueueProvider);
    final requeued = choice == ConflictReviewChoice.tryAgain
        ? await queue.tryAgainById(
            item.operationId,
            userId: scope.userId,
            tenantId: scope.tenantId,
          )
        : await queue.requeueConflictById(
            item.operationId,
            userId: scope.userId,
            tenantId: scope.tenantId,
          );
    if (requeued) _drain(force: true);
    _say(
      requeued
          ? 'Your change will be sent again.'
          : _blockedReason(item.operationId) ??
              'This change was already updated. Nothing was deleted.',
    );
  }

  /// The refused add-only row with this id, which may be tried again.
  SyncOperation? _refusedAddOnly(String operationId) => ref
      .read(syncQueueProvider)
      .all
      .where(
        (op) =>
            op.id == operationId &&
            op.status == SyncStatus.conflicted &&
            mayTryAgain(op),
      )
      .firstOrNull;

  /// Why sending this row again cannot apply; null when it can be tried.
  String? _blockedReason(String operationId) => ref
      .read(syncQueueProvider)
      .all
      .where((op) => op.id == operationId && op.status == SyncStatus.conflicted)
      .map(keepMineRefusal)
      .nonNulls
      .firstOrNull;

  Future<void> _checkStatus(SyncAttentionItem item) async {
    final queue = ref.read(syncQueueProvider);
    final matches = queue.all.where((op) => op.id == item.operationId);
    if (matches.isEmpty) return;
    final api = ref.read(apiClientProvider);
    if (isConfiguredCommit(matches.first)) {
      final result = await resolveConfiguredCommitStatus(
        port: ApiConfiguredCommitPort(api),
        queue: queue,
        op: matches.first,
      );
      return _say(intentStatusMessage(result));
    }
    final result = await resolveIntentByStatusRead(
      get: (path, query) async =>
          (await api.get<dynamic>(path, queryParameters: query)).data,
      queue: queue,
      op: matches.first,
      organizationId: ref.read(authProvider).organizationId,
    );
    _say(intentStatusMessage(result));
  }

  void _drain({required bool force}) {
    try {
      ref.read(syncServiceProvider).processQueue(force: force);
    } catch (_) {
      // The API client may not be ready; the periodic drain picks it up.
    }
  }

  void _say(String message) {
    if (!context.mounted) return;
    ScaffoldMessenger.maybeOf(context)
        ?.showSnackBar(SnackBar(content: Text(message)));
  }

  static const String _noScope =
      'Sign in as the person who recorded this to continue. Nothing was '
      'deleted.';
}
