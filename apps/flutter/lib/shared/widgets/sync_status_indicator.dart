import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../l10n/l10n_context.dart';
import '../../core/auth/sync_session_fence.dart';
import '../../core/offline/connectivity_monitor.dart';
import '../../core/offline/sync_queue_conflict_ops.dart';
import '../../core/offline/sync_service.dart';
import 'sync_accept_server_refresh.dart';
import 'sync_conflict_sheet.dart';

/// Compact sync status indicator for the app bar
/// Per UX_SPEC.md: small icon, non-intrusive, shows pending count
///
/// R7-14: when the server returns HTTP 409 the offline op is parked as
/// `conflicted` (server-wins, the local edit is NOT replayed). Before this fix
/// the indicator still showed the green `cloud_done` "All synced" state, so a
/// teacher/nurse's dropped offline edit was completely invisible. Now a
/// conflict shows a distinct amber `sync_problem` badge that opens a resolution
/// sheet — the user can keep their change (re-apply on top of the server value)
/// or discard it (accept the server value). Conflicts are surfaced ABOVE the
/// green synced state so they are never masked.
class SyncStatusIndicator extends ConsumerWidget {
  const SyncStatusIndicator({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isOnline = ref.watch(isOnlineProvider);
    final syncState = ref.watch(syncStateProvider);

    // Conflicts require a user decision and remain actionable even when the
    // device is offline or unrelated mutations are still pending.
    if (syncState.conflictedCount > 0) {
      return Tooltip(
        message: context.l10n.changesNeedReview(syncState.conflictedCount),
        child: InkWell(
          onTap: () => _showConflictSheet(context, ref),
          child: Badge(
            label: Text('${syncState.conflictedCount}'),
            backgroundColor: Colors.amber.shade800,
            child: const Icon(Icons.merge_type, size: 20, color: Colors.amber),
          ),
        ),
      );
    }

    if (!isOnline) {
      return Tooltip(
        message: context.l10n.offlineChangesSync,
        child: const Icon(Icons.cloud_off, size: 20, color: Colors.orange),
      );
    }

    if (syncState.pendingCount > 0) {
      return Tooltip(
        message: context.l10n.changesSyncing(syncState.pendingCount),
        child: Badge(
          label: Text('${syncState.pendingCount}'),
          child: const Icon(Icons.sync, size: 20),
        ),
      );
    }

    if (syncState.failedCount > 0) {
      return Tooltip(
        message: context.l10n.syncFailures(syncState.failedCount),
        child: Badge(
          label: Text('${syncState.failedCount}'),
          backgroundColor: Colors.red,
          child: const Icon(Icons.sync_problem, size: 20, color: Colors.red),
        ),
      );
    }

    return Tooltip(
      message: context.l10n.allSynced,
      child: const Icon(Icons.cloud_done, size: 20, color: Colors.green),
    );
  }

  void _showConflictSheet(BuildContext context, WidgetRef ref) {
    final userId = SyncSessionFence.userId;
    final tenantId = SyncSessionFence.tenantId;
    if (!SyncSessionFence.hasKnownSessionScope ||
        userId == null ||
        userId.isEmpty ||
        tenantId == null ||
        tenantId.isEmpty) {
      return;
    }
    final queue = ref.read(syncQueueProvider);
    final conflicts = queue.conflictedFor(userId, tenantId);
    if (conflicts.isEmpty) return;
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (sheetContext) => SyncConflictSheet(
        conflicts: conflicts,
        onKeepMine: (operation) async {
          if (!_sameSessionScope(userId, tenantId)) {
            return SyncConflictResolution.sessionChanged;
          }
          final resolved = await queue.requeueConflictById(
            operation.id,
            userId: userId,
            tenantId: tenantId,
          );
          if (!resolved) {
            return queue
                    .conflictedFor(userId, tenantId)
                    .any((op) => op.id == operation.id)
                ? SyncConflictResolution.failed
                : SyncConflictResolution.stale;
          }
          // Drain immediately so the re-applied change syncs now (best-effort;
          // the periodic timer also picks it up). Resolution is already durable,
          // so a slow 3G request must not lock every other row in this sheet.
          unawaited(_drainQueueBestEffort(ref));
          return SyncConflictResolution.resolved;
        },
        onAcceptServer: (operation) async {
          if (!_sameSessionScope(userId, tenantId)) {
            return SyncConflictResolution.sessionChanged;
          }
          try {
            await refreshBeforeAcceptingServer(ref, operation);
          } catch (_) {
            // Do not discard the only durable conflict until mounted editors
            // have stopped carrying the rejected local value.
            return SyncConflictResolution.failed;
          }
          if (!_sameSessionScope(userId, tenantId)) {
            return SyncConflictResolution.sessionChanged;
          }
          final resolved = await queue.discardConflictById(
            operation.id,
            userId: userId,
            tenantId: tenantId,
          );
          if (resolved) return SyncConflictResolution.resolved;
          return queue
                  .conflictedFor(userId, tenantId)
                  .any((op) => op.id == operation.id)
              ? SyncConflictResolution.failed
              : SyncConflictResolution.stale;
        },
      ),
    );
  }

  bool _sameSessionScope(String userId, String tenantId) =>
      SyncSessionFence.hasKnownSessionScope &&
      SyncSessionFence.userId == userId &&
      SyncSessionFence.tenantId == tenantId;
}

Future<void> _drainQueueBestEffort(WidgetRef ref) async {
  try {
    await ref.read(syncServiceProvider).processQueue();
  } catch (_) {
    // API client may be unavailable; periodic sync replays it later.
  }
}
